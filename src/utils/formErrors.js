const FIELD_NAMES = {
  official_poster: 'poster',
  program_days: 'program',
}

export function applyApiValidationErrors(error, setError, overrides = {}) {
  if (!error?.errors || typeof error.errors !== 'object') return false

  for (const [apiField, messages] of Object.entries(error.errors)) {
    const field = apiField.split('.').map((part) => {
      if (FIELD_NAMES[part]) return FIELD_NAMES[part]
      return part.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
    }).join('.')
    const name = overrides[apiField] || field
    const message = Array.isArray(messages) ? messages[0] : messages
    if (typeof message === 'string') setError(name, { type: 'server', message })
  }
  return true
}
