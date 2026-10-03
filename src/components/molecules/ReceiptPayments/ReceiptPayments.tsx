import { ReceiptRow }       from '@/components/atoms/ReceiptRow/ReceiptRow'
import { formatUGX }        from '@/lib/formatters'
import type { ReceiptData } from '@/lib/receipt'

interface ReceiptPaymentsProps {
  payments: ReceiptData['payments']
}

/** One row per tender — a split sale lists cash and mobile money separately. */
export function ReceiptPayments({ payments }: ReceiptPaymentsProps) {
  return (
    <>
      {payments.map((payment, i) => (
        <ReceiptRow key={i} label={payment.label} value={formatUGX(payment.amount)} />
      ))}
    </>
  )
}
