import { Chip, type ChipProps } from '@mui/material'

interface StatusChipProps {
  label: string
  color?: ChipProps['color']
  variant?: ChipProps['variant']
}

/**
 * Small pill used across tables for binary states (active/inactive, VAT
 * treatment, …). Keeps the radius and type scale identical everywhere.
 */
export function StatusChip({
  label,
  color = 'default',
  variant = 'outlined',
}: StatusChipProps) {
  return (
    <Chip
      label={label}
      size="small"
      color={color}
      variant={variant}
      sx={{ borderRadius: '6px', fontSize: '0.7rem' }}
    />
  )
}
