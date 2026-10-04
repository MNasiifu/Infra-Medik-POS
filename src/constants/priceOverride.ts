/**
 * priceOverride
 *
 * Single source of truth for how till price adjustments are presented.
 *
 * The reason codes mirror the `price_override_reason` Postgres enum. They are
 * a fixed list rather than free text so the Price Override report can group by
 * reason — a free-text field can only ever be listed, never aggregated, which
 * is the difference between an audit trail and a pile of notes.
 */
import type { PriceOverrideReason } from '@/types/database.types'

export interface PriceOverrideReasonOption {
  value: PriceOverrideReason
  label: string
  /** Shown under the label in the picker so the choice is unambiguous. */
  hint: string
}

export const PRICE_OVERRIDE_REASONS: readonly PriceOverrideReasonOption[] = [
  {
    value: 'near_expiry',
    label: 'Near expiry',
    hint: 'Clearing stock that is close to its expiry date',
  },
  {
    value: 'damaged_packaging',
    label: 'Damaged packaging',
    hint: 'Product is sound but the pack is marked or torn',
  },
  {
    value: 'price_match',
    label: 'Price match',
    hint: 'Matching a competitor price for the customer',
  },
  {
    value: 'bulk_purchase',
    label: 'Bulk purchase',
    hint: 'Volume allowance on a large quantity',
  },
  {
    value: 'staff_goodwill',
    label: 'Staff / goodwill',
    hint: 'Staff purchase or a goodwill gesture',
  },
  {
    value: 'manager_discretion',
    label: "Manager's discretion",
    hint: 'Authorised by the manager on duty',
  },
  {
    value: 'director_discretion',
    label: "Director's discretion",
    hint: 'Authorised by a director',
  },
] as const

export const PRICE_OVERRIDE_REASON_LABELS: Record<PriceOverrideReason, string> =
  PRICE_OVERRIDE_REASONS.reduce(
    (acc, r) => ({ ...acc, [r.value]: r.label }),
    {} as Record<PriceOverrideReason, string>,
  )

export function formatOverrideReason(
  reason: PriceOverrideReason | string | null | undefined,
): string {
  if (!reason) return '—'
  return PRICE_OVERRIDE_REASON_LABELS[reason as PriceOverrideReason] ?? reason
}

/** Longest note the server will keep — matches the dialog's helper text. */
export const PRICE_OVERRIDE_NOTE_MAX = 200
