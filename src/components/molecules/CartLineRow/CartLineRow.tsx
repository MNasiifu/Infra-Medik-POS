import {
  Box, IconButton, Stack, TableCell, TableRow, Tooltip, Typography,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import SellIcon from '@mui/icons-material/Sell'

import { PriceOverrideBadge }  from '@/components/atoms/PriceOverrideBadge/PriceOverrideBadge'
import { AdjustedPriceLabel }  from '@/components/molecules/AdjustedPriceLabel/AdjustedPriceLabel'
import { CartQuantityStepper } from '@/components/molecules/CartQuantityStepper/CartQuantityStepper'
import { formatOverrideReason } from '@/constants/priceOverride'
import { formatUGX }           from '@/lib/formatters'
import type { CartLine }       from '@/store/cartStore'

interface CartLineRowProps {
  line: CartLine
  disabled: boolean
  /** Hides the price control entirely for a teller. */
  canOverride: boolean
  onQuantityChange: (quantity: number) => void
  onRemove: () => void
  onAdjustPrice: () => void
}

/**
 * One line in the till. The price control sits beside the price itself rather
 * than in the action column — on a phone there is only room for one trailing
 * icon, and removal is the one that must always be reachable.
 */
export function CartLineRow({
  line,
  disabled,
  canOverride,
  onQuantityChange,
  onRemove,
  onAdjustPrice,
}: CartLineRowProps) {
  return (
    <TableRow hover>
      <TableCell sx={{ py: 0.75, px: { xs: 1, sm: 2 } }}>
        <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" rowGap={0.25}>
          <Typography variant="body2" fontWeight={600} lineHeight={1.3}>
            {line.productName}
          </Typography>
          {line.isPriceOverridden && (
            <PriceOverrideBadge
              reasonLabel={formatOverrideReason(line.overrideReason)}
              note={line.overrideNote}
              compact
            />
          )}
        </Stack>

        <Stack direction="row" alignItems="center" spacing={0.5} flexWrap="wrap">
          <AdjustedPriceLabel
            catalogPrice={line.catalogUnitPrice}
            chargedPrice={line.unitPriceInclusive}
            isAdjusted={line.isPriceOverridden}
            unitName={line.unitName}
            isVatExempt={line.isVatExempt}
          />

          {canOverride && (
            <Tooltip title={line.isPriceOverridden ? 'Edit price adjustment' : 'Adjust price for this sale'} arrow>
              <IconButton
                size="small"
                aria-label="Adjust price"
                onClick={onAdjustPrice}
                disabled={disabled}
                color={line.isPriceOverridden ? 'warning' : 'default'}
                sx={{ p: 0.25 }}
              >
                <SellIcon sx={{ fontSize: 14 }} />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      </TableCell>

      <TableCell align="center" sx={{ py: 0.5, px: { xs: 0.5, sm: 1 } }}>
        <CartQuantityStepper
          quantity={line.quantity}
          onChange={onQuantityChange}
          disabled={disabled}
        />
      </TableCell>

      <TableCell align="right" sx={{ py: 0.75, px: { xs: 1, sm: 2 } }}>
        <Typography variant="body2" fontWeight={600} fontFamily="monospace">
          {formatUGX(line.lineTotal)}
        </Typography>
        <Box display={{ xs: 'none', sm: 'block' }}>
          {!line.isVatExempt && (
            <Typography variant="caption" color="text.disabled" display="block">
              VAT {formatUGX(line.lineVat)}
            </Typography>
          )}
        </Box>
      </TableCell>

      <TableCell sx={{ py: 0.5, px: { xs: 0.25, sm: 1 } }}>
        <Tooltip title="Remove" arrow>
          <IconButton
            size="small"
            color="error"
            aria-label="Remove item"
            onClick={onRemove}
            disabled={disabled}
          >
            <DeleteIcon sx={{ fontSize: 16 }} />
          </IconButton>
        </Tooltip>
      </TableCell>
    </TableRow>
  )
}
