import { Router } from 'express'
import { getCart, addToCart, removeFromCart, clearCart } from '../controllers/cartController.js'
import { protect } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { addCartItemSchema } from '../schemas/index.js'

const router = Router()

router.use(protect)
router.get('/', getCart)

/* `addCartItemSchema` is `.strict()`, so a payload carrying `price` is
   rejected. The price is derived from the product row, not accepted from the
   client. */
router.post('/', validate(addCartItemSchema), addToCart)
router.delete('/clear', clearCart)
router.delete('/:productId', removeFromCart)

export default router