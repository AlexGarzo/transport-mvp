/** Extrae un mensaje legible desde errores de Supabase, JS o red. */
export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message
  }
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = String((err as { message?: unknown }).message ?? '').trim()
    if (msg) return msg
  }
  return fallback
}

export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  const message = getErrorMessage(err, '')
  return /failed to fetch|networkerror|load failed|network request failed/i.test(message)
}
