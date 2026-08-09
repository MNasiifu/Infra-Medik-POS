/**
 * useProductFilterOptions
 *
 * Supplies the dropdown options for the product filter panel and turns the
 * current filter state into human-readable label → value pairs. Exports embed
 * that description in their header so a printed catalogue explains its own
 * scope rather than looking like the complete list.
 */
import { useCallback, useMemo } from 'react'
import {
  useCategories,
  useManufacturers,
  useSuppliers,
} from '@/hooks/shared/useReferenceData'
import { dosageLabel } from '@/constants/dosageForms'
import type { DosageForm } from '@/types/database.types'
import type { ProductFilterState } from './useProductFilters'

export interface FilterOption {
  id:   string
  name: string
}

export interface UseProductFilterOptionsResult {
  categories:    FilterOption[]
  manufacturers: FilterOption[]
  suppliers:     FilterOption[]
  isLoading:     boolean
  describe:      (filters: ProductFilterState) => Record<string, string>
}

export function useProductFilterOptions(): UseProductFilterOptionsResult {
  const { data: categories = [],    isLoading: loadingCategories }    = useCategories()
  const { data: manufacturers = [], isLoading: loadingManufacturers } = useManufacturers()
  const { data: suppliers = [],     isLoading: loadingSuppliers }     = useSuppliers()

  const nameOf = useCallback(
    (list: readonly FilterOption[], id: string) =>
      list.find((item) => item.id === id)?.name ?? id,
    [],
  )

  const describe = useCallback(
    (filters: ProductFilterState): Record<string, string> => {
      const summary: Record<string, string> = {}

      if (filters.search)         summary['Search']       = filters.search
      if (filters.categoryId)     summary['Category']     = nameOf(categories, filters.categoryId)
      if (filters.manufacturerId) summary['Manufacturer'] = nameOf(manufacturers, filters.manufacturerId)
      if (filters.supplierId)     summary['Supplier']     = nameOf(suppliers, filters.supplierId)
      if (filters.dosageForm)     summary['Dosage form']  = dosageLabel(filters.dosageForm as DosageForm)

      summary['Status'] = filters.showInactive ? 'Active and inactive' : 'Active only'
      return summary
    },
    [categories, manufacturers, suppliers, nameOf],
  )

  return useMemo(
    () => ({
      categories,
      manufacturers,
      suppliers,
      isLoading: loadingCategories || loadingManufacturers || loadingSuppliers,
      describe,
    }),
    [
      categories, manufacturers, suppliers,
      loadingCategories, loadingManufacturers, loadingSuppliers,
      describe,
    ],
  )
}
