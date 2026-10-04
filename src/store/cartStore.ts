import { create } from 'zustand'
import type { PriceOverrideReason, ProductSearchResult } from '@/types/database.types'
import { computeLineTotal } from '@/lib/vat'

export interface CartLine {
  productId: string
  productName: string
  genericName: string | null
  unitId: string
  unitName: string
  barcode: string | null
  quantity: number
  unitPriceInclusive: number
  unitPriceBeforeVat: number
  vatPerUnit: number
  lineTotal: number
  lineTotalBeforeVat: number
  lineVat: number
  isVatExempt: boolean

  /**
   * The catalogue price this line was added at. Never mutated — it is what the
   * receipt strikes through and what complete_sale validates the charged price
   * against, so the product's own price stays untouched.
   */
  catalogUnitPrice: number
  isPriceOverridden: boolean
  overrideReason: PriceOverrideReason | null
  overrideNote: string | null
}

export interface PriceOverrideInput {
  newPrice: number
  reason: PriceOverrideReason
  note?: string | null
}

interface CartState {
  lines: CartLine[]
  customerId: string | null
  customerName: string | null

  addProduct: (product: ProductSearchResult, qty?: number) => void
  updateQuantity: (productId: string, unitId: string, qty: number) => void
  removeLine: (productId: string, unitId: string) => void
  setCustomer: (id: string | null, name: string | null) => void
  clearCart: () => void

  // Price overrides
  overrideLinePrice: (productId: string, unitId: string, input: PriceOverrideInput) => void
  resetLinePrice: (productId: string, unitId: string) => void

  // Totals
  subtotalBeforeVat: () => number
  totalVat: () => number
  grandTotal: () => number
  itemCount: () => number
  /** Value given away across the basket through price adjustments. */
  totalOverrideDiscount: () => number
  overriddenLineCount: () => number
}

export const useCartStore = create<CartState>((set, get) => ({
  lines: [],
  customerId: null,
  customerName: null,

  addProduct: (product, qty = 1) => {
    set((s) => {
      const alreadyInCart = s.lines.some(
        (l) => l.productId === product.product_id && l.unitId === product.unit_id
      )
      // Re-scanning an adjusted line keeps the adjusted price — the manager
      // set it for this sale, so adding a second pack should not silently
      // bounce the line back to catalogue.
      if (alreadyInCart) {
        return {
          lines: s.lines.map((l) =>
            l.productId === product.product_id && l.unitId === product.unit_id
              ? buildLine({ ...l, quantity: l.quantity + qty })
              : l
          ),
        }
      }
      const newLine: CartLine = {
        productId:   product.product_id,
        productName: product.product_name,
        genericName: product.generic_name,
        unitId:      product.unit_id,
        unitName:    product.default_unit,
        barcode:     product.barcode,
        quantity:    qty,
        isVatExempt: product.is_vat_exempt,
        unitPriceInclusive: product.selling_price,
        catalogUnitPrice:   product.selling_price,
        isPriceOverridden:  false,
        overrideReason:     null,
        overrideNote:       null,
        ...computeLineTotal(product.selling_price, qty, product.is_vat_exempt),
      }
      return { lines: [...s.lines, newLine] }
    })
  },

  updateQuantity: (productId, unitId, qty) => {
    if (qty <= 0) {
      get().removeLine(productId, unitId)
      return
    }
    set((s) => ({
      lines: s.lines.map((l) =>
        l.productId === productId && l.unitId === unitId
          ? buildLine({ ...l, quantity: qty })
          : l
      ),
    }))
  },

  removeLine: (productId, unitId) =>
    set((s) => ({ lines: s.lines.filter((l) => !(l.productId === productId && l.unitId === unitId)) })),

  setCustomer: (id, name) => set({ customerId: id, customerName: name }),
  clearCart: () => set({ lines: [], customerId: null, customerName: null }),

  overrideLinePrice: (productId, unitId, { newPrice, reason, note }) =>
    set((s) => ({
      lines: s.lines.map((l) =>
        l.productId === productId && l.unitId === unitId
          ? buildLine({
              ...l,
              unitPriceInclusive: newPrice,
              isPriceOverridden:  newPrice !== l.catalogUnitPrice,
              overrideReason:     newPrice !== l.catalogUnitPrice ? reason : null,
              overrideNote:       newPrice !== l.catalogUnitPrice ? (note ?? null) : null,
            })
          : l
      ),
    })),

  resetLinePrice: (productId, unitId) =>
    set((s) => ({
      lines: s.lines.map((l) =>
        l.productId === productId && l.unitId === unitId
          ? buildLine({
              ...l,
              unitPriceInclusive: l.catalogUnitPrice,
              isPriceOverridden:  false,
              overrideReason:     null,
              overrideNote:       null,
            })
          : l
      ),
    })),

  subtotalBeforeVat: () => get().lines.reduce((sum, l) => sum + l.lineTotalBeforeVat, 0),
  totalVat: () => get().lines.reduce((sum, l) => sum + l.lineVat, 0),
  grandTotal: () => get().lines.reduce((sum, l) => sum + l.lineTotal, 0),
  itemCount: () => get().lines.reduce((sum, l) => sum + l.quantity, 0),

  totalOverrideDiscount: () =>
    get().lines.reduce(
      (sum, l) =>
        l.isPriceOverridden
          ? sum + (l.catalogUnitPrice - l.unitPriceInclusive) * l.quantity
          : sum,
      0
    ),

  overriddenLineCount: () => get().lines.filter((l) => l.isPriceOverridden).length,
}))

/**
 * Recomputes the derived money fields from whatever quantity and unit price
 * the line now carries. Because prices are VAT-inclusive, lowering the price
 * re-splits the VAT automatically — the VAT charged always matches the amount
 * the customer actually paid.
 */
function buildLine(l: CartLine): CartLine {
  return {
    ...l,
    ...computeLineTotal(l.unitPriceInclusive, l.quantity, l.isVatExempt),
  }
}
