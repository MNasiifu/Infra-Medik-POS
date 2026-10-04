import { Box, Divider, Paper } from '@mui/material'

import { DashboardTemplate } from '@/components/templates/DashboardTemplate/DashboardTemplate'
import { CartPanel }         from '@/components/organisms/CartPanel/CartPanel'
import { CartSummaryPanel }  from '@/components/organisms/CartSummaryPanel/CartSummaryPanel'
import { PaymentPanel }      from '@/components/organisms/PaymentPanel/PaymentPanel'
import { PosCartToolbar }    from '@/components/organisms/PosCartToolbar/PosCartToolbar'
import { ReceiptDialog }     from '@/components/organisms/ReceiptDialog/ReceiptDialog'
import { ClearCartDialog }   from '@/components/molecules/ClearCartDialog/ClearCartDialog'
import { PosStepSwitcher }   from '@/components/molecules/PosStepSwitcher/PosStepSwitcher'
import { usePosCheckout }    from '@/hooks/pos/usePosCheckout'

const PANEL_SX = {
  display: 'flex',
  flexDirection: 'column',
  borderRadius: 2,
  minHeight: { xs: 400, md: 0 },
} as const

/**
 * Till screen. All checkout state lives in usePosCheckout; this component only
 * arranges the cart, the step panels and the two dialogs.
 */
export function POSPage() {
  const {
    step, setStep,
    lines, itemCount, grandTotal, hasItems,
    overrideDiscount, overriddenLineCount,
    customerName, setCustomer, handleCustomerChange,
    isSubmitting, handlePaymentConfirm,
    receipt, receiptOpen, branchDetails, closeReceipt, handleNewSale,
    clearConfirm, openClearCart, closeClearCart, confirmClearCart,
  } = usePosCheckout()

  const locked = step === 'payment' || isSubmitting

  return (
    <DashboardTemplate>
      <Box
        display="grid"
        gridTemplateColumns={{ xs: '1fr', md: '1fr 380px' }}
        gap={2}
        height={{ md: 'calc(100vh - 120px)' }}
        minHeight={0}
      >
        {/* ── Left panel: search + cart ── */}
        <Paper variant="outlined" sx={{ ...PANEL_SX, overflow: 'hidden' }}>
          <PosCartToolbar
            disabled={locked}
            customerName={customerName}
            onClearCustomer={() => setCustomer(null, null)}
            onClearCart={hasItems ? openClearCart : undefined}
          />

          <Box flex={1} minHeight={0} overflow="hidden">
            <CartPanel disabled={locked} />
          </Box>
        </Paper>

        {/* ── Right panel: steps ── */}
        <Paper variant="outlined" sx={{ ...PANEL_SX, p: 2, overflow: 'auto' }}>
          <PosStepSwitcher step={step} onStepChange={setStep} canPay={hasItems} />

          <Divider sx={{ mb: 2 }} />

          {step === 'cart' ? (
            <CartSummaryPanel
              itemCount={itemCount}
              grandTotal={grandTotal}
              overrideDiscount={overrideDiscount}
              overriddenLineCount={overriddenLineCount}
              customerName={customerName}
              onCustomerChange={handleCustomerChange}
              onProceed={() => setStep('payment')}
              canProceed={hasItems}
            />
          ) : (
            <Box flex={1}>
              <PaymentPanel
                grandTotal={grandTotal}
                onConfirm={handlePaymentConfirm}
                isSubmitting={isSubmitting}
              />
            </Box>
          )}
        </Paper>
      </Box>

      <ClearCartDialog
        open={clearConfirm}
        itemCount={lines.length}
        onConfirm={confirmClearCart}
        onClose={closeClearCart}
      />

      <ReceiptDialog
        open={receiptOpen}
        receipt={receipt}
        branchDetails={branchDetails}
        onClose={closeReceipt}
        onNewSale={handleNewSale}
      />
    </DashboardTemplate>
  )
}
