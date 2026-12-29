import { Router } from 'express'
import { unlink } from 'node:fs/promises'
import { upload } from '../config/upload.js'
import { protect, adminOnly } from '../middleware/auth.js'
import {
  isObjectStorageConfigured,
  uploadFileToObjectStorage,
} from '../config/objectStorage.js'

const router = Router()

router.post('/', protect, adminOnly, (req, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err) {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'File too large — max 5MB'
          : err.message || 'Upload failed'
      return res.status(400).json({ message })
    }
    if (!req.file) {
      return res.status(400).json({ message: 'No file provided' })
    }

    /* When Neon Object Storage is configured, upload directly to the
       branch-scoped public_read bucket so images persist on serverless. */
    if (isObjectStorageConfigured()) {
      try {
        const publicUrl = await uploadFileToObjectStorage(
          req.file.path,
          req.file.originalname,
          req.file.mimetype,
        )
        await unlink(req.file.path).catch(() => {})
        return res.json({ url: publicUrl, storage: 'neon' })
      } catch (uploadErr) {
        console.error('[upload] Neon Object Storage failed:', uploadErr.message)
        return res.status(500).json({ message: 'Cloud image upload failed' })
      }
    }

    const url = `/uploads/${req.file.filename}`
    res.json({ url, storage: 'local' })
  })
})

export default router
