import { useCallback, useMemo, useState } from 'react'
import { Box } from '@mui/material'
import { AppDataGrid } from '@/components/molecules/AppDataGrid'

import { useProducts } from '@/hooks/products/useProducts'
import { useProductFilters } from '@/hooks/products/useProductFilters'
import { useProductFilterOptions } from '@/hooks/products/useProductFilterOptions'
import { useProductTableActions } from '@/hooks/products/useProductTableActions'
import { useProductExportColumns } from '@/hooks/products/useProductExportColumns'
import { useProductExport, type ProductExportScope } from '@/hooks/products/useProductExport'
import type { ProductExportFormat } from '@/lib/products/productExport'

import { DeleteProductModal } from './DeleteProductModal'
import { ToggleProductModal } from './ToggleProductModal'
import { ProductExportDialog } from './ProductExportDialog'
import { ProductFiltersPanel } from './ProductFiltersPanel'
import { ProductTableToolbar } from './ProductTableToolbar'
import { buildProductGridColumns } from './productGridColumns'

/**
 * Product list screen: toolbar, filters, grid, and the export + confirmation
 * dialogs. All state and side effects live in the hooks below — this component
 * only wires them to structure.
 */
export function ProductTable() {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const { filters, setFilter, reset, queryFilters, activeCount, isDirty } = useProductFilters()
  const filterOptions = useProductFilterOptions()
  const { data: products = [], isLoading } = useProducts(queryFilters)

  const actions = useProductTableActions()
  const exportColumns = useProductExportColumns()
  const { isExporting, run } = useProductExport({
    filteredProducts: products,
    filters,
    describeFilters: filterOptions.describe,
  })

  const gridColumns = useMemo(
    () =>
      buildProductGridColumns({
        onViewDetails:  actions.viewDetails,
        onEdit:         actions.edit,
        onToggleActive: actions.requestToggle,
        onDelete:       actions.requestDelete,
      }),
    [actions.viewDetails, actions.edit, actions.requestToggle, actions.requestDelete],
  )

  const handleExport = useCallback(
    async (format: ProductExportFormat, scope: ProductExportScope) => {
      const succeeded = await run({ format, scope, columns: exportColumns.selectedColumns })
      // Leave the dialog open on failure so the selection isn't lost.
      if (succeeded) setExportOpen(false)
    },
    [run, exportColumns.selectedColumns],
  )

  return (
    <Box>
      <ProductTableToolbar
        search={filters.search}
        onSearchChange={(value) => setFilter('search', value)}
        filtersOpen={filtersOpen}
        onToggleFilters={() => setFiltersOpen((open) => !open)}
        activeFilterCount={activeCount}
        onExport={() => setExportOpen(true)}
        onAdd={actions.createNew}
      />

      <ProductFiltersPanel
        open={filtersOpen}
        filters={filters}
        setFilter={setFilter}
        onReset={reset}
        isDirty={isDirty}
        options={filterOptions}
      />

      <AppDataGrid
        rows={products}
        columns={gridColumns}
        loading={isLoading}
        onRowClick={({ row }) => actions.viewDetails(row)}
      />

      {/* Dialogs are rendered at the root so they sit above the grid without
          any z-index juggling. */}
      <ProductExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        filteredCount={products.length}
        isFiltered={isDirty}
        isExporting={isExporting}
        columns={exportColumns}
        onExport={handleExport}
      />

      <DeleteProductModal
        open={actions.modal.kind === 'delete'}
        product={actions.modal.kind === 'delete' ? actions.modal.product : null}
        isPending={actions.isDeleting}
        onConfirm={actions.confirmDelete}
        onClose={actions.closeModal}
      />

      <ToggleProductModal
        open={actions.modal.kind === 'toggle'}
        product={actions.modal.kind === 'toggle' ? actions.modal.product : null}
        isPending={actions.isToggling}
        onConfirm={actions.confirmToggle}
        onClose={actions.closeModal}
      />
    </Box>
  )
}
