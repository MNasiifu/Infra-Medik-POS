import { Box, Divider, Stack, Typography } from '@mui/material'

import { formatUGX } from '@/lib/formatters'

export interface PriceOverrideImpactFigures {
  quantity: number
  unitName: string
  catalogLineTotal: number
  newLineTotal: number
  discountTotal: number
  discountPct: number
  newLineVat: number
  isVatExempt: boolean
}

interface PriceOverrideImpactProps {
  figures: PriceOverrideImpactFigures
}

interface RowProps {
  label: string
  value: string
  strong?: boolean
  color?: string
}

function ImpactRow({ label, value, strong = false, color }: RowProps) {
  return (
    <Box display="flex" justifyContent="space-between" alignItems="baseline" gap={2}>
      <Typography variant="caption" color="text.secondary" sx={{ minWidth: 0 }}>
        {label}
      </Typography>
      <Typography
        variant={strong ? 'body2' : 'caption'}
        fontWeight={strong ? 700 : 500}
        fontFamily="monospace"
        color={color}
        whiteSpace="nowrap"
      >
        {value}
      </Typography>
    </Box>
  )
}

/**
 * Live arithmetic for the adjustment being typed: what the line was worth, what
 * it will be worth, and the VAT that follows the price down.
 *
 * Prices are VAT-inclusive under URA rules, so a reduction also reduces the VAT
 * remitted. Showing that here stops it being a surprise on the Z-report.
 */
export function PriceOverrideImpact({ figures }: PriceOverrideImpactProps) {
  const {
    quantity, unitName, catalogLineTotal, newLineTotal,
    discountTotal, discountPct, newLineVat, isVatExempt,
  } = figures

  return (
    <Box
      sx={{
        bgcolor: 'action.hover',
        borderRadius: 1.5,
        border: '1px solid',
        borderColor: 'divider',
        p: 1.5,
      }}
    >
      <Stack spacing={0.75}>
        <ImpactRow
          label={`Catalogue total (${quantity} × ${unitName})`}
          value={formatUGX(catalogLineTotal)}
        />
        <ImpactRow
          label={isVatExempt ? 'VAT' : 'VAT at adjusted price'}
          value={isVatExempt ? 'Exempt' : formatUGX(newLineVat)}
        />

        <Divider sx={{ my: 0.5 }} />

        <ImpactRow
          label="Price adjustment"
          value={discountTotal > 0 ? `− ${formatUGX(discountTotal)} (${discountPct.toFixed(1)}%)` : '—'}
          color={discountTotal > 0 ? 'warning.main' : undefined}
        />
        <ImpactRow
          label="New line total"
          value={formatUGX(newLineTotal)}
          strong
          color="primary.main"
        />
      </Stack>
    </Box>
  )
}
