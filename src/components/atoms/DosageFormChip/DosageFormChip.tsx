import { Chip, Typography } from '@mui/material'
import { dosageColor, dosageLabel } from '@/constants/dosageForms'
import type { DosageForm } from '@/types/database.types'

interface DosageFormChipProps {
  form: DosageForm | null | undefined
}

/** Colour-coded dosage form badge. Renders an em dash when the form is unset. */
export function DosageFormChip({ form }: DosageFormChipProps) {
  if (!form) {
    return (
      <Typography variant="caption" color="text.disabled">
        —
      </Typography>
    )
  }

  const color = dosageColor(form)

  return (
    <Chip
      label={dosageLabel(form)}
      size="small"
      sx={{
        borderRadius: '6px',
        fontSize: '0.75rem',
        fontWeight: 600,
        bgcolor: `${color}18`,
        color,
        border: `1px solid ${color}40`,
      }}
    />
  )
}
