import { useEffect, useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

import { computeLineTotal } from '@/lib/vat'
import {
  priceOverrideSchema,
  type PriceOverrideFormValues,
} from '@/lib/zod-schemas/priceOverride.schemas'
import type { PriceOverrideImpactFigures } from '@/components/molecules/PriceOverrideImpact/PriceOverrideImpact'
import type { CartLine, PriceOverrideInput } from '@/store/cartStore'
import type { PriceOverrideReason } from '@/types/database.types'

interface UsePriceOverrideFormArgs {
  line: CartLine | null
  onSubmit: (input: PriceOverrideInput) => void
}

/**
 * Form state and live arithmetic for the price-adjustment dialog.
 *
 * Extracted from the dialog so the component stays structural: everything that
 * decides a number — the VAT re-split, the discount, the percentage — happens
 * here, through the same `computeLineTotal` the cart and the server use.
 */
export function usePriceOverrideForm({ line, onSubmit }: UsePriceOverrideFormArgs) {
  const catalogPrice = line?.catalogUnitPrice ?? 0

  const form = useForm<PriceOverrideFormValues>({
    resolver: zodResolver(priceOverrideSchema),
    mode: 'onChange',
    defaultValues: {
      catalogPrice,
      newPrice: line?.unitPriceInclusive ?? 0,
      reason: (line?.overrideReason ?? '') as PriceOverrideReason,
      note: line?.overrideNote ?? '',
    },
  })

  const { reset, watch, setValue, handleSubmit, formState } = form

  // Re-seed whenever a different line opens the dialog, so an adjustment
  // already on the line comes back for editing rather than starting blank.
  useEffect(() => {
    if (!line) return
    reset({
      catalogPrice: line.catalogUnitPrice,
      newPrice: line.unitPriceInclusive,
      reason: (line.overrideReason ?? '') as PriceOverrideReason,
      note: line.overrideNote ?? '',
    })
  }, [line, reset])

  const newPrice = watch('newPrice')
  const reason   = watch('reason')

  const figures = useMemo<PriceOverrideImpactFigures>(() => {
    const qty      = line?.quantity ?? 1
    const isExempt = line?.isVatExempt ?? false
    // A half-typed field gives NaN; fall back to catalogue so the panel never
    // flashes NaN while the manager is still typing.
    const price    = Number.isFinite(newPrice) && newPrice > 0 ? newPrice : catalogPrice

    const charged  = computeLineTotal(price, qty, isExempt)
    const catalog  = computeLineTotal(catalogPrice, qty, isExempt)
    const discount = Math.max(0, catalog.lineTotal - charged.lineTotal)

    return {
      quantity: qty,
      unitName: line?.unitName ?? 'unit',
      catalogLineTotal: catalog.lineTotal,
      newLineTotal: charged.lineTotal,
      discountTotal: discount,
      discountPct: catalog.lineTotal > 0 ? (discount / catalog.lineTotal) * 100 : 0,
      newLineVat: charged.lineVat,
      isVatExempt: isExempt,
    }
  }, [line, newPrice, catalogPrice])

  const submit = handleSubmit((values) => {
    onSubmit({
      newPrice: values.newPrice,
      reason: values.reason as PriceOverrideReason,
      note: values.note?.trim() ? values.note.trim() : null,
    })
  })

  return {
    form,
    figures,
    reason: (reason ?? '') as PriceOverrideReason | '',
    setReason: (value: PriceOverrideReason) =>
      setValue('reason', value, { shouldValidate: true, shouldDirty: true }),
    submit,
    canSubmit: formState.isValid,
    errors: formState.errors,
  }
}
