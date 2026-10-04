import { Box, Typography } from '@mui/material'

import { AdjustedPriceLabel } from '@/components/molecules/AdjustedPriceLabel/AdjustedPriceLabel'
import { formatUGX }          from '@/lib/formatters'
import type { ReceiptData }   from '@/lib/receipt'

interface ReceiptLineItemsProps {
  lines: ReceiptData['lines']
}

/**
 * The sold-items block. Each entry carries a second line with the quantity,
 * unit and unit price so a customer can audit the maths on the slip. Where the
 * price was adjusted at the till, the catalogue price is struck through beside
 * it and the reason is named underneath.
 */
export function ReceiptLineItems({ lines }: ReceiptLineItemsProps) {
  return (
    <>
      {lines.map((line, i) => (
        <Box key={i} display="flex" justifyContent="space-between" mb={0.25}>
          <Box minWidth={0}>
            <Typography fontSize="inherit" fontWeight={600} lineHeight={1.3}>
              {line.name}
            </Typography>

            <Typography component="div" fontSize="10px" color="text.primary">
              {line.qty} × {line.unitName} @{' '}
              <AdjustedPriceLabel
                catalogPrice={line.catalogUnitPrice}
                chargedPrice={line.unitPrice}
                isAdjusted={line.isPriceOverridden}
                isVatExempt={line.isVatExempt}
                fontSize="10px"
              />
            </Typography>

            {line.overrideReasonLabel && (
              <Typography
                fontSize="9px"
                fontStyle="italic"
                color="warning.main"
                display="block"
              >
                Price adj: {line.overrideReasonLabel}
              </Typography>
            )}
          </Box>

          <Typography fontSize="inherit" fontWeight={600} ml={1} whiteSpace="nowrap">
            {formatUGX(line.lineTotal)}
          </Typography>
        </Box>
      ))}
    </>
  )
}
