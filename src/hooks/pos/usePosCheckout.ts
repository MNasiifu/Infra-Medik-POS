import { useCallback, useState } from 'react'

import { useAuth }               from '@/hooks/auth/useAuth'
import { useCompleteSale }       from '@/hooks/pos/useCompleteSale'
import { useSubmitEfrisInvoice } from '@/hooks/efris/useEfris'
import { buildReceipt }          from '@/lib/receipt'
import { useAuthStore }          from '@/store/authStore'
import { useCartStore }          from '@/store/cartStore'
import { notify }                from '@/store/notificationStore'
import type { PaymentEntry }     from '@/hooks/pos/useCompleteSale'
import type { ReceiptData }      from '@/lib/receipt'
import type { Customer }         from '@/types/database.types'

export type PosStep = 'cart' | 'payment'

/**
 * Checkout state machine for the till: which step is showing, the cart figures
 * the panels render, and what happens when a payment is confirmed.
 *
 * Keeps POSPage free of business logic — the page only wires these values into
 * layout. The receipt is built here and handed to the dialog, which owns
 * printing itself.
 */
export function usePosCheckout() {
  const [step,         setStep]         = useState<PosStep>('cart')
  const [receipt,      setReceipt]      = useState<ReceiptData | null>(null)
  const [receiptOpen,  setReceiptOpen]  = useState(false)
  const [clearConfirm, setClearConfirm] = useState(false)

  const lines        = useCartStore((s) => s.lines)
  const grandTotal   = useCartStore((s) => s.grandTotal())
  const clearCart    = useCartStore((s) => s.clearCart)
  const customerId   = useCartStore((s) => s.customerId)
  const customerName = useCartStore((s) => s.customerName)
  const setCustomer  = useCartStore((s) => s.setCustomer)
  const itemCount    = useCartStore((s) => s.itemCount())
  const overrideDiscount    = useCartStore((s) => s.totalOverrideDiscount())
  const overriddenLineCount = useCartStore((s) => s.overriddenLineCount())

  const { profile }       = useAuthStore((s) => s)
  const { branchDetails } = useAuth()
  const tellerName = profile?.full_name ?? 'Teller'

  const completeSale = useCompleteSale()
  const submitEfris  = useSubmitEfrisInvoice()

  const handleCustomerChange = useCallback((c: Customer | null) => {
    setCustomer(c?.id ?? null, c?.full_name ?? null)
  }, [setCustomer])

  const handlePaymentConfirm = useCallback(async (
    payments: PaymentEntry[],
    amountTendered: number,
  ) => {
    try {
      const result = await completeSale.mutateAsync({
        customerId:  customerId,
        saleType:    customerId ? 'account' : 'walk_in',
        payments,
        notes:       null,
      })

      // Submit to URA EFRIS — failure must not block the sale
      let efrisVerificationCode: string | null = null
      let efrisQrData: string | null = null
      // try {
      //   const efris = await submitEfris.mutateAsync(result.sale_id)
      //   if (efris.success) {
      //     efrisVerificationCode = efris.verification_code
      //     efrisQrData           = efris.qr_data
      //   } else {
      //     // notify.warning('EFRIS submission failed — receipt will show pending status')
      //     console.warn('EFRIS submission failed', efris.error)
      //   }
      // } catch (error) {
      //   // notify.warning('EFRIS submission failed — receipt will show pending status')
      //   console.error('EFRIS submission failed', error)
      // }

      setReceipt(buildReceipt({
        result, lines, payments, customerName, tellerName, grandTotal, amountTendered,
        overrideDiscount, efrisVerificationCode, efrisQrData,
      }))
      setReceiptOpen(true)
      setStep('cart')
      notify.success(`Sale ${result.sale_number} completed`)
    } catch {
      // error already shown by useCompleteSale
    }
  }, [
    completeSale, submitEfris, customerId, customerName,
    grandTotal, lines, tellerName, overrideDiscount,
  ])

  // Drops the receipt so the next sale starts from a clean dialog.
  const handleNewSale = useCallback(() => {
    setReceiptOpen(false)
    setReceipt(null)
  }, [])

  const closeReceipt   = useCallback(() => setReceiptOpen(false), [])
  const openClearCart  = useCallback(() => setClearConfirm(true), [])
  const closeClearCart = useCallback(() => setClearConfirm(false), [])

  const confirmClearCart = useCallback(() => {
    clearCart()
    setClearConfirm(false)
  }, [clearCart])

  return {
    // Step
    step,
    setStep,
    // Cart
    lines,
    itemCount,
    grandTotal,
    overrideDiscount,
    overriddenLineCount,
    hasItems: lines.length > 0,
    customerName,
    setCustomer,
    handleCustomerChange,
    // Sale
    isSubmitting: completeSale.isPending,
    handlePaymentConfirm,
    // Receipt
    receipt,
    receiptOpen,
    branchDetails,
    closeReceipt,
    handleNewSale,
    // Clear-cart confirmation
    clearConfirm,
    openClearCart,
    closeClearCart,
    confirmClearCart,
  }
}
