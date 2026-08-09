/**
 * useProductExport
 *
 * Runs a product export end to end: resolves the requested scope to a row set,
 * hands it to the Excel or PDF writer, and reports the outcome. All the async
 * and error handling lives here so the dialog stays presentational.
 */
import { useCallback, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { productsQueryOptions } from './useProducts'
import { useAuthStore } from '@/store/authStore'
import { notify } from '@/store/notificationStore'
import { exportProducts, type ProductExportFormat } from '@/lib/products/productExport'
import type { ProductExportColumn } from '@/lib/products/productExportColumns'
import type { ProductWithDetails } from '@/services/productService'
import type { ProductFilterState } from './useProductFilters'

export type ProductExportScope = 'filtered' | 'all'

export const SCOPE_LABELS: Record<ProductExportScope, string> = {
  filtered: 'Filtered results',
  all:      'All products',
}

export interface UseProductExportArgs {
  /** Rows currently shown in the grid — used verbatim for the `filtered` scope. */
  filteredProducts: readonly ProductWithDetails[]
  filters: ProductFilterState
  /** From `useProductFilterOptions` — turns filter state into readable labels. */
  describeFilters: (filters: ProductFilterState) => Record<string, string>
}

export interface RunExportArgs {
  format:  ProductExportFormat
  scope:   ProductExportScope
  columns: readonly ProductExportColumn[]
}

export interface UseProductExportResult {
  isExporting: boolean
  run: (args: RunExportArgs) => Promise<boolean>
}

export function useProductExport({
  filteredProducts,
  filters,
  describeFilters,
}: UseProductExportArgs): UseProductExportResult {
  const queryClient = useQueryClient()
  const generatedBy = useAuthStore((s) => s.profile?.full_name ?? null)
  const [isExporting, setIsExporting] = useState(false)

  const run = useCallback(
    async ({ format, scope, columns }: RunExportArgs): Promise<boolean> => {
      if (columns.length === 0) {
        notify.warning('Select at least one column to export.')
        return false
      }

      setIsExporting(true)
      try {
        // "All products" deliberately includes inactive items — it is meant to
        // be the complete catalogue, not the catalogue minus discontinued lines.
        const products =
          scope === 'all'
            ? await queryClient.fetchQuery(productsQueryOptions({ showInactive: true }))
            : filteredProducts

        if (products.length === 0) {
          notify.warning('There are no products matching this selection.')
          return false
        }

        await exportProducts(format, {
          products,
          columns,
          scopeLabel:    SCOPE_LABELS[scope],
          filterSummary: scope === 'filtered' ? describeFilters(filters) : {},
          generatedAt:   new Date(),
          generatedBy:   generatedBy ?? undefined,
        })

        notify.success(
          format === 'excel'
            ? `Exported ${products.length} products to Excel.`
            : `Prepared ${products.length} products for printing.`,
        )
        return true
      } catch (error) {
        notify.error(
          error instanceof Error ? error.message : 'Export failed. Please try again.',
        )
        return false
      } finally {
        setIsExporting(false)
      }
    },
    [queryClient, filteredProducts, filters, describeFilters, generatedBy],
  )

  return { isExporting, run }
}
