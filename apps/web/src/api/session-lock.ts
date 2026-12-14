let queue: Promise<void> = Promise.resolve()

export function withSessionLock<T>(
  operation: () => Promise<T>,
): Promise<T> {
  if (navigator.locks) {
    return navigator.locks.request(
      'mikossocial-auth-session',
      operation,
    )
  }

  const result = queue.then(operation, operation)

  queue = result.then(
    () => undefined,
    () => undefined,
  )

  return result
}

export function announceSessionChange(): void {
  try {
    localStorage.setItem(
      'mikossocial-session-event',
      `${Date.now()}-${Math.random()}`,
    )
  } catch {
    // Browser storage may be unavailable.
  }
}
