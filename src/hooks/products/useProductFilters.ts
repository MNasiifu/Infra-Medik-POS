/**
 * useProductFilters
 *
 * Owns the product list's filter state and translates it into the shape
 * `productService.getAll` expects. Kept separate from the table component so
 * the toolbar, the grid and the export flow can all read the same filters.
 *
 * Category, manufacturer, supplier and dosage form are multi-select: values
 * inside a facet are OR-ed, and the facets are AND-ed together.
 */
import { useCallback, useMemo, useState } from 'react'
import type { ProductFilters } from '@/services/productService'

export interface ProductFilterState {
  search:          string
  categoryIds:     string[]
  manufacturerIds: string[]
  supplierIds:     string[]
  dosageForms:     string[]
  /** When false the RPC restricts results to `is_active = true`. */
  showInactive:    boolean
}

export const EMPTY_PRODUCT_FILTERS: ProductFilterState = {
  search:          '',
  categoryIds:     [],
  manufacturerIds: [],
  supplierIds:     [],
  dosageForms:     [],
  showInactive:    false,
}

/** Multi-select facets — search and the status toggle are counted separately. */
export const PRODUCT_FACET_KEYS = [
  'categoryIds',
  'manufacturerIds',
  'supplierIds',
  'dosageForms',
] as const

export type ProductFacetKey = (typeof PRODUCT_FACET_KEYS)[number]

export interface UseProductFiltersResult {
  filters: ProductFilterState
  setFilter: <K extends keyof ProductFilterState>(key: K, value: ProductFilterState[K]) => void
  reset: () => void
  /** Ready to hand to `useProducts`. */
  queryFilters: ProductFilters
  /**
   * Total number of selected facet values — four categories and two suppliers
   * counts as six, so the badge reflects how narrow the view actually is.
   */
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
      search:          filters.search || undefined,
      categoryIds:     filters.categoryIds,
      manufacturerIds: filters.manufacturerIds,
      supplierIds:     filters.supplierIds,
      dosageForms:     filters.dosageForms,
      // Always sent as a boolean: an omitted flag means "no status filter", so
      // `undefined` here would silently let inactive products back in.
      showInactive:    filters.showInactive,
    }),
    [filters],
  )

  const activeCount = useMemo(
    () => PRODUCT_FACET_KEYS.reduce((total, key) => total + filters[key].length, 0),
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
