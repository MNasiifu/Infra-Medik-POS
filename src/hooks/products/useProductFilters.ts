/**
 * useProductFilters
 *
 * Owns the product list's filter state and translates it into the shape
 * `productService.getAll` expects. Kept separate from the table component so
 * the toolbar, the grid and the export flow can all read the same filters.
 */
import { useCallback, useMemo, useState } from 'react'
import type { ProductFilters } from '@/services/productService'

export interface ProductFilterState {
  search:         string
  categoryId:     string
  manufacturerId: string
  supplierId:     string
  dosageForm:     string
  /** When false the service restricts the query to `is_active = true`. */
  showInactive:   boolean
}

export const EMPTY_PRODUCT_FILTERS: ProductFilterState = {
  search:         '',
  categoryId:     '',
  manufacturerId: '',
  supplierId:     '',
  dosageForm:     '',
  showInactive:   false,
}

/** Filters that narrow the list — search and the status toggle are counted separately. */
const NARROWING_KEYS = ['categoryId', 'manufacturerId', 'supplierId', 'dosageForm'] as const

export interface UseProductFiltersResult {
  filters: ProductFilterState
  setFilter: <K extends keyof ProductFilterState>(key: K, value: ProductFilterState[K]) => void
  reset: () => void
  /** Ready to hand to `useProducts`. */
  queryFilters: ProductFilters
  /** Number of dropdown filters currently applied — drives the toolbar badge. */
  activeCount: number
  isDirty: boolean
}

export function useProductFilters(
  initial: ProductFilterState = EMPTY_PRODUCT_FILTERS,
): UseProductFiltersResult {
  const [filters, setFilters] = useState<ProductFilterState>(initial)

  const setFilter = useCallback(
    <K extends keyof ProductFilterState>(key: K, value: ProductFilterState[K]) =>
      setFilters((prev) => ({ ...prev, [key]: value })),
    [],
  )

  const reset = useCallback(() => setFilters(EMPTY_PRODUCT_FILTERS), [])

  const queryFilters = useMemo<ProductFilters>(
    () => ({
      search:         filters.search || undefined,
      categoryId:     filters.categoryId || undefined,
      manufacturerId: filters.manufacturerId || undefined,
      supplierId:     filters.supplierId || undefined,
      dosageForm:     filters.dosageForm || undefined,
      // Always sent as a boolean: the service only hides inactive products when
      // it receives an explicit `false`, so `undefined` would leak them in.
      showInactive:   filters.showInactive,
    }),
    [filters],
  )

  const activeCount = useMemo(
    () => NARROWING_KEYS.filter((k) => filters[k] !== '').length,
    [filters],
  )

  const isDirty = useMemo(
    () =>
      activeCount > 0 ||
      filters.search !== '' ||
      filters.showInactive !== EMPTY_PRODUCT_FILTERS.showInactive,
    [activeCount, filters.search, filters.showInactive],
  )

  return { filters, setFilter, reset, queryFilters, activeCount, isDirty }
}
