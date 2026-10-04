import { Typography, type TypographyProps } from '@mui/material'

import { formatUGX } from '@/lib/formatters'

interface StrikethroughPriceProps {
  amount: number
  fontSize?: TypographyProps['fontSize']
}

/**
 * The superseded catalogue price. Struck through and de-emphasised so the
 * charged price next to it is unmistakably the one that was paid.
 */
export function StrikethroughPrice({ amount, fontSize = 'inherit' }: StrikethroughPriceProps) {
  return (
    <Typography
      component="span"
      fontSize={fontSize}
      color="text.disabled"
      sx={{ textDecoration: 'line-through' }}
    >
      {formatUGX(amount)}
    </Typography>
  )
}
