import { useMemo } from 'react'
import { Box, Chip, Stack, Tooltip, Typography } from '@mui/material'
import type { GridColDef, GridRenderCellParams } from '@mui/x-data-grid'

import { StrikethroughPrice } from '@/components/atoms/StrikethroughPrice/StrikethroughPrice'
import { formatOverrideReason } from '@/constants/priceOverride'
import { formatDateTime, formatUGX } from '@/lib/formatters'
import type { PriceOverrideReportRow } from '@/services/reportService'

type Row = PriceOverrideReportRow

/**
 * Column definitions for the Price Override grid.
 *
 * Kept out of the page component because the renderers carry most of the
 * report's weight: the money columns pair catalogue against charged so the
 * variance can be read without arithmetic, and the reason column surfaces the
 * free-text note through a tooltip rather than a wide column.
 */
export function usePriceOverrideColumns(): GridColDef<Row>[] {
  return useMemo(
    () => [
      {
        field: 'sale_number',
        headerName: 'Sale #',
        width: 140,
        renderCell: ({ value, row }: GridRenderCellParams<Row>) => (
          <Box py={0.5}>
            <Typography variant="body2" fontWeight={700} fontFamily="monospace">
              {value as string}
            </Typography>
            {row.is_voided && (
              <Chip
                label="Voided"
                size="small"
                color="error"
                sx={{ fontSize: '0.6rem', height: 16 }}
              />
            )}
          </Box>
        ),
      },
      {
        field: 'sale_date',
        headerName: 'Date',
        width: 160,
        valueFormatter: (v: string) => formatDateTime(v),
      },
      {
        field: 'product_name',
        headerName: 'Product',
        flex: 1,
        minWidth: 180,
        renderCell: ({ value, row }: GridRenderCellParams<Row>) => (
          <Box py={0.5} minWidth={0}>
            <Typography variant="body2" fontWeight={600} lineHeight={1.3} noWrap>
              {value as string}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap display="block">
              {row.quantity} × {row.unit_name ?? 'unit'}
              {row.generic_name ? ` · ${row.generic_name}` : ''}
            </Typography>
          </Box>
        ),
      },
      {
        field: 'charged_unit_price',
        headerName: 'Unit price',
        width: 170,
        align: 'right',
        headerAlign: 'right',
        renderCell: ({ value, row }: GridRenderCellParams<Row>) => (
          <Stack py={0.5} alignItems="flex-end" spacing={0}>
            <Typography variant="body2" fontWeight={700} fontFamily="monospace" color="warning.main">
              {formatUGX(value as number)}
            </Typography>
            <StrikethroughPrice amount={row.catalog_unit_price} fontSize="0.7rem" />
          </Stack>
        ),
      },
      {
        field: 'variance_total',
        headerName: 'Given away',
        width: 140,
        align: 'right',
        headerAlign: 'right',
        renderCell: ({ value, row }: GridRenderCellParams<Row>) => (
          <Box py={0.5} textAlign="right">
            <Typography variant="body2" fontWeight={700} fontFamily="monospace" color="warning.main">
              − {formatUGX(value as number)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {row.variance_pct.toFixed(1)}% off
            </Typography>
          </Box>
        ),
      },
      {
        field: 'reason',
        headerName: 'Reason',
        width: 180,
        renderCell: ({ value, row }: GridRenderCellParams<Row>) => {
          const label = formatOverrideReason(value as string | null)
          return (
            <Tooltip title={row.note ?? 'No note recorded'} arrow>
              <Box py={0.5} minWidth={0}>
                <Chip
                  label={label}
                  size="small"
                  variant="outlined"
                  color="warning"
                  sx={{ borderRadius: '6px', fontSize: '0.7rem' }}
                />
                {row.note && (
                  <Typography variant="caption" color="text.secondary" noWrap display="block">
                    {row.note}
                  </Typography>
                )}
              </Box>
            </Tooltip>
          )
        },
      },
      {
        field: 'teller_name',
        headerName: 'Teller',
        flex: 1,
        minWidth: 130,
        renderCell: ({ value }: GridRenderCellParams<Row>) => (
          <Typography variant="body2" color={value ? 'text.primary' : 'text.disabled'} noWrap>
            {(value as string | null) ?? '—'}
          </Typography>
        ),
      },
      {
        field: 'approved_by_name',
        headerName: 'Authorised by',
        flex: 1,
        minWidth: 140,
        renderCell: ({ value }: GridRenderCellParams<Row>) => (
          <Typography variant="body2" color={value ? 'text.primary' : 'text.disabled'} noWrap>
            {(value as string | null) ?? '—'}
          </Typography>
        ),
      },
    ],
    [],
  )
}
