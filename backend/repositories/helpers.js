import crypto from 'node:crypto'

/** 24-char hex id, same shape as a Mongo ObjectId. */
export const newId = () => crypto.randomBytes(12).toString('hex')

export const num = (value) => (value == null ? null : Number(value))

export const parseJson = (value, fallback) => {
  if (value == null) return fallback
  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return fallback
    }
  }
  return value
}

export const asArray = (value) => {
  const parsed = parseJson(value, [])
  return Array.isArray(parsed) ? parsed : []
}

/** Build `SET col = $n, ...` pairs with bound parameters. */
export const buildSet = (updates, params) => {
  const clauses = []
  for (const [column, value] of Object.entries(updates)) {
    if (value === undefined) continue
    params.push(value)
    clauses.push(`${column} = $${params.length}`)
  }
  return clauses
}
