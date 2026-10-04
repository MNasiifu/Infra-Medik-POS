import { ReceiptRow } from '@/components/atoms/ReceiptRow/ReceiptRow'
import { formatUGX }  from '@/lib/formatters'

interface ReceiptTotalsProps {
  subtotalBeforeVat: number
  totalVat: number
  grandTotal: number
  /** Total knocked off at the till; 0 hides the row. */
  overrideDiscount?: number
}

/** VAT breakdown and the grand total the customer actually owes. */
export function ReceiptTotals({
  subtotalBeforeVat,
  totalVat,
  grandTotal,
  overrideDiscount = 0,
}: ReceiptTotalsProps) {
  return (
    <>
      <ReceiptRow mutedLabel label="Excl. VAT" value={formatUGX(subtotalBeforeVat)} />
      <ReceiptRow mutedLabel label="VAT (18%)" value={formatUGX(totalVat)} />

      {overrideDiscount > 0 && (
        <ReceiptRow
          label="Price adjustment"
          value={`− ${formatUGX(overrideDiscount)}`}
          valueColor="warning.main"
        />
      )}

      <ReceiptRow
        strong
        mt={0.5}
        fontSize="13px"
        label="TOTAL"
        value={formatUGX(grandTotal)}
        valueColor="primary.main"
      />
    </>
  )
}
