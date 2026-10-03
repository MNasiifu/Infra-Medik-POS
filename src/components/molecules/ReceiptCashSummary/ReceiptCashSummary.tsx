import { Box } from '@mui/material'

import { ReceiptRow } from '@/components/atoms/ReceiptRow/ReceiptRow'
import { formatUGX }                from '@/lib/formatters'

const CASH_GREEN = '#2E7D32'

interface ReceiptCashSummaryProps {
  amountTendered: number
  change: number
}

/**
 * Highlighted tender/change block. Deliberately the loudest thing on the slip —
 * it is what the teller reads back while counting money into the customer's hand.
 */
export function ReceiptCashSummary({
  amountTendered,
  change,
}: ReceiptCashSummaryProps) {
  return (
    <Box
      sx={{
        bgcolor: 'rgba(46, 125, 50, 0.08)',
        border: '1px solid rgba(46, 125, 50, 0.3)',
        borderRadius: 0.5,
        p: 1,
        my: 1,
      }}
    >
      <ReceiptRow
        mb={0.5}
        label="Amount Received"
        value={formatUGX(amountTendered)}
        strong
        valueColor={CASH_GREEN}
      />
      {change > 0 && (
        <ReceiptRow
          label="Change"
          value={formatUGX(change)}
          strong
          valueColor={CASH_GREEN}
        />
      )}
    </Box>
  )
}
