import crypto from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const BUCKET = process.env.NEON_STORAGE_BUCKET || 'product-images'

export const isObjectStorageConfigured = () =>
  Boolean(
    process.env.AWS_ENDPOINT_URL_S3 &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY,
  )

const sha256Hex = (data) => crypto.createHash('sha256').update(data).digest('hex')
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest()

const getSignatureKey = (secretKey, dateStamp, region, service) => {
  const kDate = hmac(`AWS4${secretKey}`, dateStamp)
  const kRegion = hmac(kDate, region)
  const kService = hmac(kRegion, service)
  return hmac(kService, 'aws4_request')
}

/**
 * Upload a buffer to Neon Object Storage (`product-images` public_read bucket)
 * using S3 SigV4 path-style addressing with zero external SDK dependencies.
 */
export const uploadBufferToObjectStorage = async ({
  buffer,
  filename,
  contentType = 'application/octet-stream',
}) => {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3.replace(/\/+$/, '')
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY
  const region = process.env.AWS_REGION || 'us-east-2'

  const ext = path.extname(filename || '').toLowerCase() || '.jpg'
  const key = `products/${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`
  const objectUrl = new URL(`${endpoint}/${BUCKET}/${key}`)

  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = amzDate.slice(0, 8)
  const payloadHash = sha256Hex(buffer)
  const cacheControl = 'public, max-age=31536000, immutable'

  const canonicalHeaders = [
    `cache-control:${cacheControl}`,
    `content-type:${contentType}`,
    `host:${objectUrl.host}`,
    `x-amz-content-sha256:${payloadHash}`,
    `x-amz-date:${amzDate}`,
  ].join('\n')
  const signedHeaders = 'cache-control;content-type;host;x-amz-content-sha256;x-amz-date'

  const canonicalRequest = [
    'PUT',
    objectUrl.pathname,
    '',
    canonicalHeaders + '\n',
    signedHeaders,
    payloadHash,
  ].join('\n')

  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n')

  const signingKey = getSignatureKey(secretAccessKey, dateStamp, region, 's3')
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign).digest('hex')

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`

  const res = await fetch(objectUrl.toString(), {
    method: 'PUT',
    headers: {
      'Cache-Control': cacheControl,
      'Content-Type': contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authorization,
    },
    body: buffer,
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => '')
    throw new Error(`Object storage upload failed (${res.status}): ${errText.slice(0, 200)}`)
  }

  return objectUrl.toString()
}

export const uploadFileToObjectStorage = async (filePath, originalName, contentType) => {
  const buffer = await readFile(filePath)
  return uploadBufferToObjectStorage({ buffer, filename: originalName, contentType })
}
