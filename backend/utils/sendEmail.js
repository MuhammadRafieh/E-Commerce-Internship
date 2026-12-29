import nodemailer from 'nodemailer'

/**
 * Builds a transporter from SMTP_* env vars. When they are absent — the
 * common local/dev case — it falls back to nodemailer's stream transport so
 * `forgotPassword` still works end to end and the reset link is printed to
 * the server log instead of being emailed.
 */
const buildTransporter = () => {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return {
      transporter: nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      }),
      real: true,
    }
  }

  return { transporter: nodemailer.createTransport({ jsonTransport: true }), real: false }
}

/**
 * Sends a password-reset email. Never throws — a mail outage must not surface
 * as a 500 to the user, and the caller always reports the same generic
 * success message regardless of whether the address existed.
 */
export const sendPasswordResetEmail = async ({ to, resetUrl }) => {
  const { transporter, real } = buildTransporter()
  const from = process.env.MAIL_FROM || 'no-reply@example.com'

  if (!real) {
    console.warn('\n[SMTP not configured — reset link logged instead of emailed]')
    console.warn(`  to:   ${to}`)
    console.warn(`  link: ${resetUrl}\n`)
    return { delivered: false, logged: true }
  }

  try {
    await transporter.sendMail({
      from,
      to,
      subject: 'Reset your password',
      text: [
        'We received a request to reset your password.',
        '',
        'Open the link below to choose a new one. It expires in 1 hour.',
        '',
        resetUrl,
        '',
        'If you did not request this, you can safely ignore this email.',
      ].join('\n'),
      html: `
        <p>We received a request to reset your password.</p>
        <p>
          <a href="${resetUrl}"
             style="display:inline-block;padding:12px 20px;border-radius:8px;
                    background:#16a34a;color:#fff;text-decoration:none;font-weight:600">
            Choose a new password
          </a>
        </p>
        <p style="color:#666;font-size:13px">This link expires in 1 hour.</p>
        <p style="color:#666;font-size:13px">
          If the button does not work, paste this link into your browser:<br />
          <span style="word-break:break-all">${resetUrl}</span>
        </p>
        <p style="color:#666;font-size:13px">If you did not request this, you can safely ignore this email.</p>
      `,
    })
    return { delivered: true }
  } catch (err) {
    console.error('[sendPasswordResetEmail] delivery failed:', err.message)
    return { delivered: false }
  }
}

/**
 * Sends a 6-digit OTP email for verifying a new member's email before
 * creating the account. Never throws; logs the OTP when SMTP is unset.
 */
export const sendOtpEmail = async ({ to, name, otp }) => {
  const { transporter, real } = buildTransporter()
  const from = process.env.MAIL_FROM || 'no-reply@example.com'

  if (!real) {
    console.warn('\n[SMTP not configured — registration OTP logged instead of emailed]')
    console.warn(`  to:  ${to}`)
    console.warn(`  otp: ${otp}\n`)
    return { delivered: false, logged: true }
  }

  try {
    await transporter.sendMail({
      from,
      to,
      subject: 'Your verification code (OTP)',
      text: [
        `Hi ${name || 'there'},`,
        '',
        `Your verification code is: ${otp}`,
        '',
        'Enter this 6-digit code to finish creating your account. It expires in 10 minutes.',
        '',
        'If you did not try to register, you can safely ignore this email.',
      ].join('\n'),
      html: `
        <p>Hi ${name || 'there'},</p>
        <p>Your verification code is:</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:6px;color:#16a34a;margin:16px 0">
          ${otp}
        </p>
        <p style="color:#666;font-size:13px">
          Enter this 6-digit code to finish creating your account. It expires in 10 minutes.
        </p>
        <p style="color:#666;font-size:13px">If you did not try to register, you can safely ignore this email.</p>
      `,
    })
    return { delivered: true }
  } catch (err) {
    console.error('[sendOtpEmail] delivery failed:', err.message)
    return { delivered: false }
  }
}

/**
 * Notifies the primary admin (`rafieh123456@gmail.com`) when a new admin
 * request is submitted and awaits approval. Never throws.
 */
export const sendAdminApprovalEmail = async ({
  to,
  requesterEmail,
  targetName,
  targetEmail,
  requestType,
  approvalUrl,
}) => {
  const { transporter, real } = buildTransporter()
  const from = process.env.MAIL_FROM || 'no-reply@example.com'
  const actionLabel =
    requestType === 'promote_user'
      ? `Promote existing user (${targetEmail})`
      : `Create new admin account (${targetEmail})`

  if (!real) {
    console.warn('\n[SMTP not configured — admin approval email logged instead of emailed]')
    console.warn(`  to:        ${to}`)
    console.warn(`  action:    ${actionLabel}`)
    console.warn(`  requested: ${requesterEmail}`)
    console.warn(`  review:    ${approvalUrl}\n`)
    return { delivered: false, logged: true }
  }

  try {
    await transporter.sendMail({
      from,
      to,
      subject: `Admin approval required: ${targetEmail}`,
      text: [
        'A new admin access request requires your approval.',
        '',
        `Action: ${actionLabel}`,
        `Name: ${targetName}`,
        `Requested by: ${requesterEmail}`,
        '',
        `Review and approve/reject in your dashboard: ${approvalUrl}`,
      ].join('\n'),
      html: `
        <p>A new admin access request requires your approval.</p>
        <ul>
          <li><strong>Action:</strong> ${actionLabel}</li>
          <li><strong>Name:</strong> ${targetName}</li>
          <li><strong>Requested by:</strong> ${requesterEmail}</li>
        </ul>
        <p>
          <a href="${approvalUrl}"
             style="display:inline-block;padding:12px 20px;border-radius:8px;
                    background:#16a34a;color:#fff;text-decoration:none;font-weight:600">
            Review in Manage Admins
          </a>
        </p>
      `,
    })
    return { delivered: true }
  } catch (err) {
    console.error('[sendAdminApprovalEmail] delivery failed:', err.message)
    return { delivered: false }
  }
}

/**
 * Sends an order confirmation receipt after checkout. Never throws.
 */
export const sendOrderConfirmationEmail = async ({ to, order }) => {
  if (!to || !order) return { delivered: false }
  const { transporter, real } = buildTransporter()
  const from = process.env.MAIL_FROM || 'no-reply@example.com'
  const orderId = order.id || order._id

  if (!real) {
    console.warn(`[SMTP not configured — order confirmation logged for ${to} (${orderId})]`)
    return { delivered: false, logged: true }
  }

  const itemLines = (order.items || [])
    .map((it) => `• ${it.name} × ${it.quantity} — Rs ${Number(it.price).toFixed(2)}`)
    .join('\n')
  const itemRows = (order.items || [])
    .map(
      (it) =>
        `<tr><td style="padding:6px 0">${it.name} × ${it.quantity}</td><td style="padding:6px 0;text-align:right">Rs ${(Number(it.price) * Number(it.quantity)).toFixed(2)}</td></tr>`,
    )
    .join('')

  try {
    await transporter.sendMail({
      from,
      to,
      subject: `Order confirmed — #${String(orderId).slice(-6).toUpperCase()}`,
      text: [
        `Thank you for your order!`,
        '',
        `Order ID: ${orderId}`,
        '',
        itemLines,
        '',
        `Total: Rs ${Number(order.totalPrice).toFixed(2)}`,
        '',
        'We will email you again as soon as your order status updates.',
      ].join('\n'),
      html: `
        <h2 style="color:#16a34a;margin-bottom:8px">Thank you for your order!</h2>
        <p style="color:#444">Order ID: <strong>${orderId}</strong></p>
        <table style="width:100%;max-width:480px;border-collapse:collapse;margin:16px 0;border-top:1px solid #eee;border-bottom:1px solid #eee">
          ${itemRows}
        </table>
        <p style="font-size:16px"><strong>Total: Rs ${Number(order.totalPrice).toFixed(2)}</strong></p>
        <p style="color:#666;font-size:13px">We will email you whenever your order status updates.</p>
      `,
    })
    return { delivered: true }
  } catch (err) {
    console.error('[sendOrderConfirmationEmail] delivery failed:', err.message)
    return { delivered: false }
  }
}

/**
 * Notifies a customer when an admin updates their order status. Never throws.
 */
export const sendOrderStatusEmail = async ({ to, orderId, status, note }) => {
  if (!to || !orderId || !status) return { delivered: false }
  const { transporter, real } = buildTransporter()
  const from = process.env.MAIL_FROM || 'no-reply@example.com'
  const label = String(status).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

  if (!real) {
    console.warn(`[SMTP not configured — order status logged for ${to} (${orderId} -> ${status})]`)
    return { delivered: false, logged: true }
  }

  try {
    await transporter.sendMail({
      from,
      to,
      subject: `Order update: ${label} — #${String(orderId).slice(-6).toUpperCase()}`,
      text: [
        `Your order status has been updated to: ${label}.`,
        `Order ID: ${orderId}`,
        note ? `Note: ${note}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      html: `
        <h2 style="color:#16a34a;margin-bottom:8px">Order Status Update</h2>
        <p>Order <strong>${orderId}</strong> is now: <strong>${label}</strong>.</p>
        ${note ? `<p style="color:#555">Note: ${note}</p>` : ''}
      `,
    })
    return { delivered: true }
  } catch (err) {
    console.error('[sendOrderStatusEmail] delivery failed:', err.message)
    return { delivered: false }
  }
}
