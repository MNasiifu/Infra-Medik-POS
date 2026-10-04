import {
  Box, Table, TableBody, TableCell, TableHead, TableRow,
} from '@mui/material'

import { CartEmptyState }      from '@/components/molecules/CartEmptyState/CartEmptyState'
import { CartLineRow }         from '@/components/molecules/CartLineRow/CartLineRow'
import { CartTotalsFooter }    from '@/components/molecules/CartTotalsFooter/CartTotalsFooter'
import { PriceOverrideDialog } from '@/components/organisms/PriceOverrideDialog/PriceOverrideDialog'
import { usePriceOverride }    from '@/hooks/pos/usePriceOverride'
import { useCartStore }        from '@/store/cartStore'

interface Props {
  disabled?: boolean
}

/**
 * The till's line list and running totals.
 *
 * Structure only — the rows, the stepper and the footer are molecules, and the
 * price-adjustment flow lives in usePriceOverride. Column widths collapse on
 * small screens so four columns still fit a phone without side-scrolling.
 */
export function CartPanel({ disabled = false }: Props) {
  const lines      = useCartStore((s) => s.lines)
  const updateQty  = useCartStore((s) => s.updateQuantity)
  const removeLine = useCartStore((s) => s.removeLine)
  const subtotal   = useCartStore((s) => s.subtotalBeforeVat())
  const totalVat   = useCartStore((s) => s.totalVat())
  const grandTotal = useCartStore((s) => s.grandTotal())
  const itemCount  = useCartStore((s) => s.itemCount())
  const overrideDiscount    = useCartStore((s) => s.totalOverrideDiscount())
  const overriddenLineCount = useCartStore((s) => s.overriddenLineCount())

  const {
    canOverride, editing, isOpen,
    openOverride, closeOverride, submitOverride, clearOverride,
  } = usePriceOverride()

  if (lines.length === 0) return <CartEmptyState />

  return (
    <Box display="flex" flexDirection="column" height="100%">
      <Box flex={1} overflow="auto">
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              <TableCell sx={{ px: { xs: 1, sm: 2 } }}>Item</TableCell>
              <TableCell align="center" sx={{ width: { xs: 96, sm: 110 }, px: { xs: 0.5, sm: 1 } }}>
                Qty
              </TableCell>
              <TableCell align="right" sx={{ width: { xs: 90, sm: 110 }, px: { xs: 1, sm: 2 } }}>
                Total
              </TableCell>
              <TableCell sx={{ width: 36, px: { xs: 0.25, sm: 1 } }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {lines.map((line) => (
              <CartLineRow
                key={line.productId + line.unitId}
                line={line}
                disabled={disabled}
                canOverride={canOverride}
                onQuantityChange={(qty) => updateQty(line.productId, line.unitId, qty)}
                onRemove={() => removeLine(line.productId, line.unitId)}
                onAdjustPrice={() => openOverride(line)}
              />
            ))}
          </TableBody>
        </Table>
      </Box>

      <CartTotalsFooter
        itemCount={itemCount}
        subtotalBeforeVat={subtotal}
        totalVat={totalVat}
        grandTotal={grandTotal}
        overrideDiscount={overrideDiscount}
        overriddenLineCount={overriddenLineCount}
      />

      <PriceOverrideDialog
        open={isOpen}
        line={editing}
        onClose={closeOverride}
        onSubmit={submitOverride}
        onReset={clearOverride}
      />
    </Box>
  )
}
