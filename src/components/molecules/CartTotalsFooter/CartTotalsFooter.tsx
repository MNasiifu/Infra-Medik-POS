import { Box, Divider, Stack, Typography } from '@mui/material'

import { formatUGX } from '@/lib/formatters'

interface CartTotalsFooterProps {
  itemCount: number
  subtotalBeforeVat: number
  totalVat: number
  grandTotal: number
  /** Value given away through till price adjustments; 0 hides the row. */
  overrideDiscount: number
  overriddenLineCount: number
}

interface TotalsRowProps {
  label: string
  value: string
  color?: string
}

function TotalsRow({ label, value, color }: TotalsRowProps) {
  return (
    <Box display="flex" justifyContent="space-between" gap={1.5}>
      <Typography variant="body2" color={color ?? 'text.secondary'}>
        {label}
      </Typography>
      <Typography variant="body2" fontFamily="monospace" color={color} whiteSpace="nowrap">
        {value}
      </Typography>
    </Box>
  )
}

/**
 * Running totals under the cart. The price-adjustment row only appears once
 * something has been adjusted, so an ordinary sale keeps the familiar
 * three-line footer.
 */
export function CartTotalsFooter({
  itemCount,
  subtotalBeforeVat,
  totalVat,
  grandTotal,
  overrideDiscount,
  overriddenLineCount,
}: CartTotalsFooterProps) {
  return (
    <Box>
      <Divider />
      <Box px={{ xs: 1.5, sm: 2 }} pt={1.5} pb={1}>
        <Stack spacing={0.5}>
          <TotalsRow
            label={`Subtotal (${itemCount} items, excl. VAT)`}
            value={formatUGX(subtotalBeforeVat)}
          />
          <TotalsRow label="VAT (18%)" value={formatUGX(totalVat)} />

          {overrideDiscount > 0 && (
            <TotalsRow
              label={`Price adjustments (${overriddenLineCount} ${overriddenLineCount === 1 ? 'line' : 'lines'})`}
              value={`− ${formatUGX(overrideDiscount)}`}
              color="warning.main"
            />
          )}

          <Box display="flex" justifyContent="space-between" mt={0.5} gap={1.5}>
            <Typography variant="subtitle1" fontWeight={700}>Total</Typography>
            <Typography
              variant="subtitle1"
              fontWeight={700}
              fontFamily="monospace"
              color="primary.main"
              whiteSpace="nowrap"
            >
              {formatUGX(grandTotal)}
            </Typography>
          </Box>
        </Stack>
      </Box>
    </Box>
  )
}
