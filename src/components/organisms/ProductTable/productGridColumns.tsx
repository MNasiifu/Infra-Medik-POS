import { Box, Typography } from '@mui/material'
import type { GridColDef, GridRenderCellParams } from '@mui/x-data-grid'
import { DosageFormChip } from '@/components/atoms/DosageFormChip/DosageFormChip'
import { StatusChip } from '@/components/atoms/StatusChip/StatusChip'
import { formatUGX } from '@/lib/formatters'
import type { ProductWithDetails } from '@/services/productService'
import { RowActionsMenu, type ProductRowActions } from './RowActionsMenu'

const EM_DASH = '—'

function Muted({ children }: { children: React.ReactNode }) {
  return (
    <Typography variant="caption" color="text.disabled">
      {children}
    </Typography>
  )
}

/** Grid column definitions for the product list. Pure — memoise at the call site. */
export function buildProductGridColumns(
  actions: ProductRowActions,
): GridColDef<ProductWithDetails>[] {
  return [
    {
      field: 'name',
      headerName: 'Product',
      flex: 1.8,
      minWidth: 200,
      renderCell: ({ row }: GridRenderCellParams<ProductWithDetails>) => (
        <Box py={0.5}>
          <Typography variant="body2" fontWeight={600} lineHeight={1.3}>
            {row.name}
          </Typography>
          {row.generic_name && (
            <Typography variant="caption" color="text.secondary" lineHeight={1.2} display="block">
              {row.generic_name}
            </Typography>
          )}
        </Box>
      ),
    },
    {
      field: 'category',
      headerName: 'Category',
      flex: 1,
      minWidth: 130,
      valueGetter: (_: unknown, row: ProductWithDetails) => row.categories?.name ?? EM_DASH,
      renderCell: ({ value }: GridRenderCellParams) =>
        value === EM_DASH ? <Muted>{EM_DASH}</Muted> : <StatusChip label={value as string} />,
    },
    {
      field: 'manufacturer',
      headerName: 'Manufacturer',
      flex: 1,
      minWidth: 140,
      valueGetter: (_: unknown, row: ProductWithDetails) => row.manufacturers?.name ?? EM_DASH,
      renderCell: ({ value }: GridRenderCellParams) => (
        <Typography variant="body2" color={value === EM_DASH ? 'text.disabled' : 'text.primary'} noWrap>
          {value as string}
        </Typography>
      ),
    },
    {
      field: 'supplier',
      headerName: 'Supplier',
      flex: 1,
      minWidth: 140,
      valueGetter: (_: unknown, row: ProductWithDetails) => row.suppliers?.name ?? EM_DASH,
      renderCell: ({ value }: GridRenderCellParams) => (
        <Typography variant="body2" color={value === EM_DASH ? 'text.disabled' : 'text.primary'} noWrap>
          {value as string}
        </Typography>
      ),
    },
    {
      field: 'dosage_form',
      headerName: 'Form',
      width: 130,
      renderCell: ({ row }: GridRenderCellParams<ProductWithDetails>) => (
        <DosageFormChip form={row.dosage_form} />
      ),
    },
    {
      field: 'strength',
      headerName: 'Capacity',
      width: 110,
      renderCell: ({ value }: GridRenderCellParams) => (
        <Typography variant="body2" color={value ? 'text.primary' : 'text.disabled'}>
          {(value as string) ?? EM_DASH}
        </Typography>
      ),
    },
    {
      field: 'selling_price',
      headerName: 'Price (UGX)',
      width: 130,
      align: 'right',
      headerAlign: 'right',
      valueGetter: (_: unknown, row: ProductWithDetails) =>
        row.product_units?.find((u) => u.is_default)?.selling_price ?? 0,
      renderCell: ({ value }: GridRenderCellParams) => (
        <Typography variant="body2" fontWeight={600} fontFamily="monospace">
          {formatUGX(value as number)}
        </Typography>
      ),
    },
    {
      field: 'is_vat_exempt',
      headerName: 'VAT',
      width: 90,
      renderCell: ({ row }: GridRenderCellParams<ProductWithDetails>) =>
        row.is_vat_exempt ? (
          <StatusChip label="Exempt" color="warning" />
        ) : (
          <StatusChip label="18%" />
        ),
    },
    {
      field: 'is_active',
      headerName: 'Status',
      width: 90,
      renderCell: ({ row }: GridRenderCellParams<ProductWithDetails>) => (
        <StatusChip
          label={row.is_active ? 'Active' : 'Inactive'}
          color={row.is_active ? 'success' : 'default'}
          variant={row.is_active ? 'filled' : 'outlined'}
        />
      ),
    },
    {
      field: 'actions',
      headerName: '',
      width: 56,
      sortable: false,
      filterable: false,
      align: 'center',
      renderCell: ({ row }: GridRenderCellParams<ProductWithDetails>) => (
        <RowActionsMenu row={row} {...actions} />
      ),
    },
  ]
}
