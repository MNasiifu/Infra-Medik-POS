import { Box, Typography } from '@mui/material'

import { StrikethroughPrice } from '@/components/atoms/StrikethroughPrice/StrikethroughPrice'
import { formatUGX }          from '@/lib/formatters'

interface AdjustedPriceLabelProps {
  catalogPrice: number
  chargedPrice: number
  /** False renders the charged price on its own — no strike-through. */
  isAdjusted: boolean
  unitName?: string
  isVatExempt?: boolean
  fontSize?: string
}

/**
 * The per-unit price as it should be read: catalogue price struck through
 * followed by what was actually charged, or just the price when nothing was
 * adjusted. Shared by the cart row and the on-screen receipt so the two can
 * never disagree.
 */
export function AdjustedPriceLabel({
  catalogPrice,
  chargedPrice,
  isAdjusted,
  unitName,
  isVatExempt = false,
  fontSize = '0.75rem',
}: AdjustedPriceLabelProps) {
  const suffix = isVatExempt ? ' (VAT exempt)' : ' incl. VAT'

  return (
    <Box
      component="span"
      display="inline-flex"
      alignItems="baseline"
      flexWrap="wrap"
      columnGap={0.5}
      fontSize={fontSize}
    >
      {unitName && (
        <Typography component="span" fontSize="inherit" color="text.secondary">
          {unitName} ·
        </Typography>
      )}

      {isAdjusted && <StrikethroughPrice amount={catalogPrice} fontSize="inherit" />}

      <Typography
        component="span"
        fontSize="inherit"
        fontWeight={isAdjusted ? 700 : 400}
        color={isAdjusted ? 'warning.main' : 'text.secondary'}
      >
        {formatUGX(chargedPrice)}
      </Typography>

      <Typography component="span" fontSize="inherit" color="text.secondary">
        {suffix}
      </Typography>
    </Box>
  )
}
