import {
  Alert, Box, InputAdornment, Stack, TextField, Typography,
} from '@mui/material'
import type { FieldErrors, UseFormRegister } from 'react-hook-form'

import { OverrideReasonSelect }  from '@/components/molecules/OverrideReasonSelect/OverrideReasonSelect'
import { PriceOverrideImpact }   from '@/components/molecules/PriceOverrideImpact/PriceOverrideImpact'
import { PRICE_OVERRIDE_NOTE_MAX } from '@/constants/priceOverride'
import { formatUGX }             from '@/lib/formatters'
import type { PriceOverrideFormValues } from '@/lib/zod-schemas/priceOverride.schemas'
import type { PriceOverrideImpactFigures } from '@/components/molecules/PriceOverrideImpact/PriceOverrideImpact'
import type { PriceOverrideReason } from '@/types/database.types'

interface PriceOverrideFieldsProps {
  productName: string
  catalogPrice: number
  register: UseFormRegister<PriceOverrideFormValues>
  errors: FieldErrors<PriceOverrideFormValues>
  reason: PriceOverrideReason | ''
  onReasonChange: (value: PriceOverrideReason) => void
  figures: PriceOverrideImpactFigures
}

/**
 * Body of the price-adjustment dialog: the new unit price, its mandatory
 * reason, an optional note, and the live impact panel.
 */
export function PriceOverrideFields({
  productName,
  catalogPrice,
  register,
  errors,
  reason,
  onReasonChange,
  figures,
}: PriceOverrideFieldsProps) {
  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="subtitle2" fontWeight={700} lineHeight={1.3}>
          {productName}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Catalogue price {formatUGX(catalogPrice)} per {figures.unitName}
        </Typography>
      </Box>

      <Alert severity="info" variant="outlined" sx={{ py: 0.25 }}>
        <Typography variant="caption">
          This changes the price for <strong>this sale only</strong>. The
          product keeps its catalogue price everywhere else.
        </Typography>
      </Alert>

      <TextField
        {...register('newPrice', { valueAsNumber: true })}
        label="New unit price (VAT inclusive)"
        type="number"
        size="small"
        fullWidth
        autoFocus
        inputProps={{ min: 0, step: 50, inputMode: 'decimal' }}
        InputProps={{
          startAdornment: <InputAdornment position="start">UGX</InputAdornment>,
        }}
        error={!!errors.newPrice}
        helperText={
          errors.newPrice?.message ??
          `Must be below ${formatUGX(catalogPrice)} — prices cannot be raised at the till`
        }
      />

      <OverrideReasonSelect
        value={reason}
        onChange={onReasonChange}
        error={errors.reason?.message}
      />

      <TextField
        {...register('note')}
        label="Note (optional)"
        multiline
        minRows={2}
        fullWidth
        size="small"
        error={!!errors.note}
        helperText={errors.note?.message ?? `Up to ${PRICE_OVERRIDE_NOTE_MAX} characters`}
        placeholder="e.g. Batch expires end of next month"
      />

      <PriceOverrideImpact figures={figures} />
    </Stack>
  )
}
