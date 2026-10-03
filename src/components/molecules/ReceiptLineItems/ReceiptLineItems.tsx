import { Box, Typography } from '@mui/material'

import { formatUGX }        from '@/lib/formatters'
import type { ReceiptData } from '@/lib/receipt'

interface ReceiptLineItemsProps {
  lines: ReceiptData['lines']
}

/**
 * The sold-items block. Each entry carries a second line with the quantity,
 * unit and unit price so a customer can audit the maths on the slip.
 */
export function ReceiptLineItems({ lines }: ReceiptLineItemsProps) {
  return (
    <>
      {lines.map((line, i) => (
        <Box key={i} display="flex" justifyContent="space-between" mb={0.25}>
          <Box>
            <Typography
              fontSize="inherit"
              fontWeight={600}
              lineHeight={1.3}
            >
              {line.name}
            </Typography>
            <Typography
              fontSize="10px"
              color="text.primary"
            >
              {line.qty} × {line.unitName} @ {formatUGX(line.unitPrice)}
            </Typography>
          </Box>
          <Typography
            fontSize="inherit"
            fontWeight={600}
            ml={1}
            whiteSpace="nowrap"
          >
            {formatUGX(line.lineTotal)}
          </Typography>
        </Box>
      ))}
    </>
  )
}
