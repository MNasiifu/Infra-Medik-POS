import { Box } from '@mui/material'

import { ReceiptDivider }      from '@/components/atoms/ReceiptDivider/ReceiptDivider'
import { ReceiptRow } from '@/components/atoms/ReceiptRow/ReceiptRow'
import { ReceiptHeader }       from '@/components/molecules/ReceiptHeader/ReceiptHeader'
import { ReceiptLineItems }    from '@/components/molecules/ReceiptLineItems/ReceiptLineItems'
import { ReceiptTotals }       from '@/components/molecules/ReceiptTotals/ReceiptTotals'
import { ReceiptPayments }     from '@/components/molecules/ReceiptPayments/ReceiptPayments'
import { ReceiptCashSummary }  from '@/components/molecules/ReceiptCashSummary/ReceiptCashSummary'
import type { ReceiptData }    from '@/lib/receipt'
import type { Branch }         from '@/types/database.types'

const FALLBACK_NAME = 'INFRA MEDIK'

interface ReceiptPreviewProps {
  receipt: ReceiptData
  branch: Branch | null
}

/**
 * On-screen rendering of the slip, assembled from the receipt section
 * molecules. Purely presentational — printing is driven by useReceiptPrinting,
 * which spools the HTML built by receiptToHtml rather than this markup.
 */
export function ReceiptPreview({ receipt, branch }: ReceiptPreviewProps) {
  const shopName = branch?.name ?? FALLBACK_NAME

  return (
    <Box
      sx={{
        fontSize: '11px',
        bgcolor: '#fff',
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 1,
        p: 1.5,
        mt: 1,
      }}
    >
      <ReceiptHeader branch={branch} />

      <ReceiptDivider />

      {receipt.customerName && (
        <ReceiptRow label="Customer" value={receipt.customerName} />
      )}
      <ReceiptRow label="Teller" value={receipt.tellerName} />

      <ReceiptDivider />

      <ReceiptLineItems lines={receipt.lines} />

      <ReceiptDivider />

      <ReceiptTotals
        subtotalBeforeVat={receipt.subtotalBeforeVat}
        totalVat={receipt.totalVat}
        grandTotal={receipt.grandTotal}
      />

      <ReceiptDivider />

      <ReceiptPayments payments={receipt.payments} />

      <ReceiptCashSummary
        amountTendered={receipt.amountTendered}
        change={receipt.change}
      />

      <ReceiptDivider />

      <Box
        component="p"
        sx={{
          textAlign: 'center',
          fontSize: '10px',
          color: 'text.primary',
          m: 0,
        }}
      >
        Thank you for shopping at {shopName}!
      </Box>
    </Box>
  )
}
