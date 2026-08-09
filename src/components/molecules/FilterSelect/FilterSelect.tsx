import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  type SxProps,
  type Theme,
} from '@mui/material'
import { responsiveWidth } from '@/components/molecules/ResponsiveStack'

export interface FilterSelectOption {
  id:   string
  name: string
}

interface FilterSelectProps {
  label:    string
  value:    string
  onChange: (value: string) => void
  options:  readonly FilterSelectOption[]
  /** Text for the "no filter" entry, e.g. "All categories". */
  allLabel: string
  minWidth?: number
  disabled?: boolean
  sx?: SxProps<Theme>
}

/**
 * Labelled dropdown used by list filter panels. Always offers an "all" entry
 * mapped to the empty string, which is how the filter hooks represent "unset".
 */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel,
  minWidth = 170,
  disabled = false,
  sx,
}: FilterSelectProps) {
  return (
    <FormControl
      size="small"
      disabled={disabled}
      sx={{ ...responsiveWidth(minWidth), ...sx } as SxProps<Theme>}
    >
      <InputLabel>{label}</InputLabel>
      <Select
        value={value}
        label={label}
        onChange={(e) => onChange(e.target.value)}
        MenuProps={{ slotProps: { paper: { sx: { maxHeight: 360 } } } }}
      >
        <MenuItem value="">{allLabel}</MenuItem>
        {options.map((option) => (
          <MenuItem key={option.id} value={option.id}>
            {option.name}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  )
}
