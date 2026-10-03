import { Button, Stack } from '@mui/material'

import type { PosStep } from '@/hooks/pos/usePosCheckout'

interface PosStepSwitcherProps {
  step: PosStep
  onStepChange: (step: PosStep) => void
  /** Payment stays locked until something is in the cart. */
  canPay: boolean
}

/** Two-step till navigation: build the cart, then take payment. */
export function PosStepSwitcher({ step, onStepChange, canPay }: PosStepSwitcherProps) {
  return (
    <Stack direction="row" spacing={1} mb={2} flexShrink={0}>
      <Button
        variant={step === 'cart' ? 'contained' : 'outlined'}
        size="small"
        onClick={() => onStepChange('cart')}
        sx={{ flex: 1 }}
      >
        1 · Cart
      </Button>
      <Button
        variant={step === 'payment' ? 'contained' : 'outlined'}
        size="small"
        disabled={!canPay}
        onClick={() => onStepChange('payment')}
        sx={{ flex: 1 }}
      >
        2 · Payment
      </Button>
    </Stack>
  )
}
