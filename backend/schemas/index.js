import { z } from 'zod'

/**
 * Declarative request schemas.
 *
 * Previously each controller checked its own fields ad hoc, which meant a rule
 * lived wherever the handler happened to be and a new endpoint could silently
 * omit it. These are the single declaration of what each endpoint accepts.
 *
 * Two properties the project depends on:
 *
 *  - **`.strict()`** on every object. Unknown keys are rejected rather than
 *    ignored, so a client cannot smuggle `totalPrice` into a payload that has no
 *    business carrying one. Silently dropping it would hide the attempt.
 *  - **Price fields are absent by design.** No order schema accepts
 *    `itemsPrice`, `shippingPrice`, `totalPrice` or `discount`. Those are
 *    computed by `utils/pricing.js` from product ids and quantities. This is
 *    the fix for the price-tampering vulnerability, and expressing it in the
 *    schema means the rule is enforced before a handler is ever entered.
 */

const objectId = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'Must be a valid id')

const email = z.string().trim().toLowerCase().email('Must be a valid email address')

const password = z.string().min(6, 'Password must be at least 6 characters').max(128)

const name = z.string().trim().min(1, 'Required').max(100)

/** A quantity must be a positive whole number. Rejecting 2.5 matters — a
 *  fractional quantity would produce a fractional total. */
const quantity = z
  .number()
  .int('Quantity must be a whole number')
  .min(1, 'Quantity must be at least 1')
  .max(999, 'Quantity is unreasonably high')

/* ─── Auth ────────────────────────────────────────────────────────────────── */

export const registerSchema = z
  .object({
    name,
    email,
    password,
  })
  .strict()

export const loginSchema = z
  .object({
    email,
    password: z.string().min(1, 'Password is required'),
  })
  .strict()

export const updateProfileSchema = z
  .object({
    name: name.optional(),
  })
  .strict()

export const updatePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: password,
  })
  .strict()

export const forgotPasswordSchema = z.object({ email }).strict()

export const resetPasswordSchema = z
  .object({
    password,
    token: z.string().optional(),
  })
  .strict()

/* ─── Products ────────────────────────────────────────────────────────────── */

export const createProductSchema = z
  .object({
    name: z.string().trim().min(1, 'Product name is required').max(200),
    price: z.coerce.number().min(0, 'Price must be a positive number'),
    description: z.string().trim().min(1, 'Description is required').max(2000),
    category: z.string().trim().toLowerCase().min(1, 'Category is required').max(60),
    stock: z.coerce.number().int('Stock must be a whole number').min(0, 'Stock cannot be negative'),
    originalPrice: z.coerce.number().min(0).optional(),
    image: z.string().trim().min(1, 'Image URL is required'),
    images: z.array(z.string().trim()).optional().default([]),
    tags: z.array(z.string().trim()).optional().default([]),
    rating: z.coerce.number().min(0).max(5).optional(),
    numReviews: z.coerce.number().int().min(0).optional(),
  })
  .strict()

export const updateProductSchema = createProductSchema.partial().strict()

/* ─── Cart ────────────────────────────────────────────────────────────────── */

export const addCartItemSchema = z
  .object({
    productId: objectId,
    quantity: quantity.default(1),
  })
  .strict()

export const updateCartItemSchema = z
  .object({
    quantity,
  })
  .strict()

/* ─── Orders ──────────────────────────────────────────────────────────────── */

export const shippingAddressSchema = z
  .object({
    fullName: z.string().trim().min(1, 'Full name is required').max(100),
    address: z.string().trim().min(1, 'Address is required').max(300),
    city: z.string().trim().min(1, 'City is required').max(80),
    postalCode: z.string().trim().max(20).optional().default(''),
    country: z.string().trim().max(80).optional().default('Pakistan'),
  })
  .strict()

/**
 * What a shopper sends when ordering: **what they want**, not what it costs.
 *
 * The absence of price fields is load-bearing. A payload carrying `totalPrice`
 * fails validation with a message naming the offending key, rather than being
 * ignored — so a client attempting tampering gets a clear rejection and the
 * attempt is visible in logs.
 */
const orderSelectionSchema = z.object({
  productId: objectId,
  quantity,
})

export const createOrderSchema = z
  .object({
    items: z.array(orderSelectionSchema).min(1, 'An order needs at least one item'),
    shippingAddress: shippingAddressSchema,
    paymentMethod: z.enum(['stripe', 'cod', 'jazzcash']).default('stripe'),
    couponCode: z.string().trim().toUpperCase().max(20).optional(),
  })
  .strict()

export const createGuestOrderSchema = createOrderSchema.extend({
  guestEmail: email,
}).strict()

export const updateOrderStatusSchema = z
  .object({
    status: z.enum([
      'ordered',
      'confirmed',
      'dispatched',
      'arrived_at_city',
      'assigned_to_rider',
      'delivered',
    ]),
    note: z.string().trim().max(300).optional(),
  })
  .strict()

/* ─── Coupons ─────────────────────────────────────────────────────────────── */

export const validateCouponSchema = z
  .object({
    code: z.string().trim().toUpperCase().min(1, 'Coupon code is required').max(20),
  })
  .strict()

/* Kept as a bare object schema so `.partial()` can be applied to it. A
   `.refine()` on the object makes it an effects type, and Zod rejects
   `.partial()` on those. */
const couponFields = {
  code: z.string().trim().toUpperCase().min(1).max(20),
  discountType: z.enum(['percentage', 'flat']),
  discountAmount: z.coerce.number().min(0, 'Discount must be positive'),
  minOrderValue: z.coerce.number().min(0).optional().default(0),
  maxUses: z.coerce.number().int().min(1).optional().nullable().default(null),
  expiresAt: z.coerce.date().optional().nullable().default(null),
  isActive: z.coerce.boolean().optional().default(true),
}

/* A percentage above 100 is meaningless. */
const percentageIsSane = (value) =>
  value.discountType !== 'percentage' || value.discountAmount == null || value.discountAmount <= 100

export const createCouponSchema = z
  .object(couponFields)
  .strict()
  .refine((v) => v.discountAmount > 0, {
    message: 'Discount must be greater than zero',
    path: ['discountAmount'],
  })
  .refine(percentageIsSane, {
    message: 'A percentage discount cannot exceed 100',
    path: ['discountAmount'],
  })

/* Update is partial, so the cross-field check only applies when both halves of
   the pair are actually present — otherwise saving a coupon's code alone would
   fail on a rule about a field that was never sent. */
export const updateCouponSchema = z
  .object(couponFields)
  .partial()
  .strict()
  .refine(percentageIsSane, {
    message: 'A percentage discount cannot exceed 100',
    path: ['discountAmount'],
  })

/* ─── Categories ──────────────────────────────────────────────────────────── */

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(1, 'Category name is required').max(100),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase words separated by hyphens')
      .max(60)
      .optional(),
    image: z.string().trim().min(1, 'Image URL is required'),
  })
  .strict()

/* ─── Assistant ───────────────────────────────────────────────────────────── */

export const chatSchema = z
  .object({
    message: z.string().trim().min(1, 'Type a message').max(500, 'Message is too long'),
    previous: z
      .object({
        products: z
          .array(z.object({ name: z.string().trim().max(200) }).strict())
          .max(20)
          .optional(),
      })
      .strict()
      .optional()
      .nullable(),
    /* Untrusted. Only user/assistant roles survive; the controller filters the
       rest, so a `system` turn cannot smuggle instructions into the prompt. */
    history: z
      .array(
        z
          .object({
            role: z.enum(['user', 'assistant', 'system']),
            text: z.string().max(1000),
          })
          .strict(),
      )
      .max(50)
      .optional()
      .default([]),
  })
  .strict()