import { useEffect, useState } from 'react'

/**
 * Delays propagating rapid input changes (e.g. search fields on mobile keyboards)
 * to avoid firing redundant API requests on every keystroke.
 */
export function useDebouncedValue(value, delay = 250) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
