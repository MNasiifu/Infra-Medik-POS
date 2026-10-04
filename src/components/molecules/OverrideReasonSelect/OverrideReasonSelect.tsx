import {
  Box, FormControl, FormHelperText, InputLabel, MenuItem, Select, Typography,
} from '@mui/material'
import type { SelectChangeEvent } from '@mui/material'

import { PRICE_OVERRIDE_REASONS } from '@/constants/priceOverride'
import type { PriceOverrideReason } from '@/types/database.types'

interface OverrideReasonSelectProps {
  value: PriceOverrideReason | ''
  onChange: (value: PriceOverrideReason) => void
  error?: string
  disabled?: boolean
}

/**
 * Mandatory reason picker for a price adjustment. Each option carries a hint
 * line so the reason chosen is the reason meant — the Price Override report
 * groups on this value, so a careless pick costs the shop its audit trail.
 */
export function OverrideReasonSelect({
  value,
  onChange,
  error,
  disabled = false,
}: OverrideReasonSelectProps) {
  const handleChange = (e: SelectChangeEvent) =>
    onChange(e.target.value as PriceOverrideReason)

  return (
    <FormControl fullWidth size="small" error={!!error} disabled={disabled}>
      <InputLabel id="override-reason-label">Reason</InputLabel>
      <Select
        labelId="override-reason-label"
        label="Reason"
        value={value}
        onChange={handleChange}
        MenuProps={{ PaperProps: { sx: { maxHeight: 320 } } }}
      >
        {PRICE_OVERRIDE_REASONS.map((r) => (
          <MenuItem key={r.value} value={r.value} sx={{ display: 'block', py: 1 }}>
            <Box>
              <Typography variant="body2" fontWeight={600} lineHeight={1.3}>
                {r.label}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {r.hint}
              </Typography>
            </Box>
          </MenuItem>
        ))}
      </Select>
      <FormHelperText>{error ?? 'Required — appears on the Price Override report'}</FormHelperText>
    </FormControl>
  )
}
