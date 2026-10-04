import { z } from 'zod'

import { PRICE_OVERRIDE_NOTE_MAX, PRICE_OVERRIDE_REASONS } from '@/constants/priceOverride'

const REASON_VALUES = PRICE_OVERRIDE_REASONS.map((r) => r.value) as [string, ...string[]]

/**
 * Till price adjustment form.
 *
 * `catalogPrice` is carried in the form only so the ceiling rule can be
 * expressed here rather than duplicated in the component. The same two rules —
 * above zero, never above catalogue — are re-checked by complete_sale, which
 * is the actual authority; this schema exists to tell the manager why the
 * button is disabled before they commit the sale.
 */
export const priceOverrideSchema = z
  .object({
    catalogPrice: z.number().positive(),
    newPrice: z
      .number({ invalid_type_error: 'Enter a price' })
      .positive('Price must be greater than zero'),
    reason: z.enum(REASON_VALUES, { required_error: 'Choose a reason' }),
    note: z
      .string()
      .max(PRICE_OVERRIDE_NOTE_MAX, `Keep the note under ${PRICE_OVERRIDE_NOTE_MAX} characters`)
      .optional()
      .or(z.literal('')),
  })
  .superRefine((val, ctx) => {
    if (val.newPrice > val.catalogPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newPrice'],
        message: 'Price cannot be raised above the catalogue price',
      })
    }
    if (val.newPrice === val.catalogPrice) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['newPrice'],
        message: 'Enter a price lower than the catalogue price',
      })
    }
  })

export type PriceOverrideFormValues = z.infer<typeof priceOverrideSchema>
