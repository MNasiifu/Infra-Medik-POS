import { useEffect, useState } from 'react'

/**
 * Returns `value` only after it has stopped changing for `delay` ms.
 *
 * The POS search bar pushes a new query on every keystroke, and
 * useProductSearch runs with staleTime 0, so without this each character
 * typed cost one RPC round trip. Debouncing matters more now that
 * search_products matches substrings across name, generic name, dosage form
 * and barcodes rather than just a name prefix.
 */
export function useDebouncedValue<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
