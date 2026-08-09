import {
  Box,
  FormControl,
  InputLabel,
  ListSubheader,
  MenuItem,
  Select,
  type SxProps,
  type Theme,
} from '@mui/material'
import {
  DOSAGE_FORM_GROUPS,
  dosageColor,
  dosageLabel,
} from '@/constants/dosageForms'
import { responsiveWidth } from '@/components/molecules/ResponsiveStack'

interface DosageFormSelectProps {
  value:    string
  onChange: (value: string) => void
  minWidth?: number
  sx?: SxProps<Theme>
}

/**
 * Dropdown over the full `DosageForm` union, grouped by administration route.
 * The colour swatch matches the chip shown in the table so the two read as the
 * same vocabulary.
 */
export function DosageFormSelect({
  value,
  onChange,
  minWidth = 180,
  sx,
}: DosageFormSelectProps) {
  return (
    <FormControl size="small" sx={{ ...responsiveWidth(minWidth), ...sx } as SxProps<Theme>}>
      <InputLabel>Dosage form</InputLabel>
      <Select
        value={value}
        label="Dosage form"
        onChange={(e) => onChange(e.target.value)}
        MenuProps={{ slotProps: { paper: { sx: { maxHeight: 380 } } } }}
      >
        <MenuItem value="">All forms</MenuItem>

        {/* Flattened on purpose: MUI Select requires MenuItem/ListSubheader as
            direct children, so groups cannot be wrapped in a fragment. */}
        {DOSAGE_FORM_GROUPS.flatMap((group) => [
          <ListSubheader
            key={`group-${group.label}`}
            sx={{ lineHeight: 2.2, fontSize: '0.7rem', letterSpacing: 0.6, textTransform: 'uppercase' }}
          >
            {group.label}
          </ListSubheader>,
          ...group.forms.map((form) => (
            <MenuItem key={form} value={form} sx={{ gap: 1 }}>
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: dosageColor(form),
                  flexShrink: 0,
                }}
              />
              {dosageLabel(form)}
            </MenuItem>
          )),
        ])}
      </Select>
    </FormControl>
  )
}
