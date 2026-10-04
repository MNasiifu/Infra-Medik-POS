import { Box, Button, Divider, Stack, Typography } from '@mui/material'

import { CustomerSearchAutocomplete } from '@/components/molecules/CustomerSearchAutocomplete/CustomerSearchAutocomplete'
import { formatUGX }                  from '@/lib/formatters'
import type { Customer }              from '@/types/database.types'

interface CartSummaryPanelProps {
  itemCount: number
  grandTotal: number
  /** Value given away through till price adjustments; 0 hides the row. */
  overrideDiscount: number
  overriddenLineCount: number
  customerName: string | null
  onCustomerChange: (customer: Customer | null) => void
  onProceed: () => void
  /** Payment is unreachable while the cart is empty. */
  canProceed: boolean
}

/**
 * Cart-step side panel: optional account customer, the running totals, and the
 * hand-off to payment.
 */
export function CartSummaryPanel({
  itemCount,
  grandTotal,
  overrideDiscount,
  overriddenLineCount,
  customerName,
  onCustomerChange,
  onProceed,
  canProceed,
}: CartSummaryPanelProps) {
  return (
    <Box
      display="flex"
      flexDirection="column"
      justifyContent="space-between"
      height="100%"
    >
      <Stack spacing={2}>
        <Box>
          <Typography
            variant="caption"
            color="text.secondary"
            fontWeight={600}
            display="block"
            mb={0.75}
          >
            CUSTOMER (OPTIONAL)
          </Typography>
          <CustomerSearchAutocomplete
            onChange={onCustomerChange}
            label="Search customer"
            placeholder="Search by name or phone…"
          />
          {customerName && (
            <Typography variant="caption" color="primary.main" mt={0.5} display="block">
              Sale will be linked to: {customerName}
            </Typography>
          )}
        </Box>

        <Divider />

        <Stack spacing={0.75}>
          <Box display="flex" justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">
              Items in cart
            </Typography>
            <Typography variant="body2" fontWeight={600}>
              {itemCount}
            </Typography>
          </Box>
          {overrideDiscount > 0 && (
            <Box display="flex" justifyContent="space-between" gap={1.5}>
              <Typography variant="body2" color="warning.main">
                Price adjustments ({overriddenLineCount})
              </Typography>
              <Typography variant="body2" fontWeight={600} color="warning.main" whiteSpace="nowrap">
                − {formatUGX(overrideDiscount)}
              </Typography>
            </Box>
          )}

          <Box display="flex" justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">
              Grand total
            </Typography>
            <Typography variant="subtitle1" fontWeight={700} color="primary.main">
              {grandTotal > 0 ? `UGX ${grandTotal.toLocaleString()}` : '—'}
            </Typography>
          </Box>
        </Stack>
      </Stack>

      <Button
        variant="contained"
        size="large"
        fullWidth
        disabled={!canProceed}
        onClick={onProceed}
        sx={{ mt: 2, py: 1.5, fontWeight: 700 }}
      >
        Proceed to payment
      </Button>
    </Box>
  )
}
