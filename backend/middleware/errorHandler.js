export const errorHandler = (err, req, res, _next) => {
  console.error(err)

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message)
    return res.status(400).json({ message: messages.join(', ') })
  }

  /* Duplicate key: no driver detail leaks to the client, but it is a 400
     (or 409 where a handler maps it) rather than a generic 500. */
  if (err.code === '23505' || err.code === 11000) {
    return res.status(400).json({ message: 'Duplicate field value' })
  }

  if (['23514', '23503', '22P02', '22007', '22003'].includes(err.code)) {
    return res.status(400).json({ message: 'Invalid input' })
  }

  res.status(err.statusCode || 500).json({
    message:
      process.env.NODE_ENV === 'production' && !err.statusCode
        ? 'Server error'
        : err.message || 'Server error',
  })
}
