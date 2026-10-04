import { useCallback, useMemo, useState } from 'react'

import { usePermissions } from '@/hooks/auth/usePermissions'
import { useCartStore }   from '@/store/cartStore'
import { notify }         from '@/store/notificationStore'
import type { CartLine, PriceOverrideInput } from '@/store/cartStore'

/**
 * Owns the till price-adjustment flow: who may open it, which line is being
 * adjusted, and committing the new price back to the cart.
 *
 * Authority is the signed-in role and nothing else — a teller never gets an
 * editable price field and has no path to request one, so a manager has to be
 * signed in at the till to adjust a price. complete_sale re-checks the same
 * rule server-side, so a bypassed UI gate buys an attacker nothing.
 */
export function usePriceOverride() {
  const { isAdminOrManager } = usePermissions()

  const overrideLinePrice = useCartStore((s) => s.overrideLinePrice)
  const resetLinePrice    = useCartStore((s) => s.resetLinePrice)

  /** The line currently open in the dialog, or null when it is closed. */
  const [editing, setEditing] = useState<CartLine | null>(null)

  const openOverride = useCallback((line: CartLine) => {
    if (!isAdminOrManager) {
      notify.error('Only an admin or manager can change a price at the till')
      return
    }
    setEditing(line)
  }, [isAdminOrManager])

  const closeOverride = useCallback(() => setEditing(null), [])

  const submitOverride = useCallback((input: PriceOverrideInput) => {
    if (!editing) return
    overrideLinePrice(editing.productId, editing.unitId, input)
    notify.success(`${editing.productName} price adjusted for this sale only`)
    setEditing(null)
  }, [editing, overrideLinePrice])

  const clearOverride = useCallback((line: CartLine) => {
    if (!isAdminOrManager) return
    resetLinePrice(line.productId, line.unitId)
    notify.info(`${line.productName} restored to catalogue price`)
    setEditing(null)
  }, [isAdminOrManager, resetLinePrice])

  return useMemo(() => ({
    /** Gates the per-line edit control in the cart. */
    canOverride: isAdminOrManager,
    editing,
    isOpen: editing !== null,
    openOverride,
    closeOverride,
    submitOverride,
    clearOverride,
  }), [isAdminOrManager, editing, openOverride, closeOverride, submitOverride, clearOverride])
}
