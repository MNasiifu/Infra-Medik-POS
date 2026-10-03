import { useMemo } from 'react'
import {
  Autocomplete,
  Box,
  Checkbox,
  Chip,
  TextField,
  Typography,
  type SxProps,
  type Theme,
} from '@mui/material'
import CheckBoxIcon from '@mui/icons-material/CheckBox'
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank'
import { responsiveWidth } from '@/components/molecules/ResponsiveStack'

export interface MultiSelectOption {
  id:   string
  name: string
  /** Optional heading; when any option has one the list is grouped. */
  group?: string
  /** Optional swatch colour rendered before the label. */
  color?: string
}

interface MultiSelectFilterProps {
  label: string
  /** Selected option ids. */
  value: readonly string[]
  onChange: (ids: string[]) => void
  options: readonly MultiSelectOption[]
  /** Shown only while nothing is selected. */
  placeholder?: string
  minWidth?: number
  /** Chips shown before collapsing the rest into "+N". */
  limitTags?: number
  loading?: boolean
  sx?: SxProps<Theme>
}

/**
 * Type-to-filter multi-select with checkboxes and removable chips. Used for
 * every faceted list filter — values within one facet are OR-ed by the caller.
 */
export function MultiSelectFilter({
  label,
  value,
  onChange,
  options,
  placeholder,
  minWidth = 220,
  limitTags = 2,
  loading = false,
  sx,
}: MultiSelectFilterProps) {
  const byId = useMemo(
    () => new Map(options.map((option) => [option.id, option])),
    [options],
  )

  // Ids the caller holds are mapped back to option objects; ids that no longer
  // exist (a deleted supplier, say) are dropped rather than crashing the input.
  const selected = useMemo(
    () => value.map((id) => byId.get(id)).filter((o): o is MultiSelectOption => Boolean(o)),
    [value, byId],
  )

  const isGrouped = useMemo(() => options.some((o) => o.group), [options])

  return (
    <Autocomplete
      multiple
      disableCloseOnSelect
      size="small"
      loading={loading}
      options={options as MultiSelectOption[]}
      value={selected}
      onChange={(_, next) => onChange(next.map((option) => option.id))}
      getOptionLabel={(option) => option.name}
      isOptionEqualToValue={(option, val) => option.id === val.id}
      groupBy={isGrouped ? (option) => option.group ?? '' : undefined}
      limitTags={limitTags}
      sx={{ ...responsiveWidth(minWidth), ...sx } as SxProps<Theme>}
      slotProps={{ paper: { sx: { '& .MuiAutocomplete-listbox': { maxHeight: 320 } } } }}
      renderOption={(props, option, { selected: isSelected }) => {
        // MUI supplies `key` inside props; React 18 warns if it is spread.
        const { key, ...liProps } = props as React.HTMLAttributes<HTMLLIElement> & { key: string }
        return (
          <Box component="li" key={key} {...liProps} sx={{ gap: 0.5 }}>
            <Checkbox
              size="small"
              icon={<CheckBoxOutlineBlankIcon fontSize="small" />}
              checkedIcon={<CheckBoxIcon fontSize="small" />}
              checked={isSelected}
              sx={{ mr: 0.5, p: 0.5 }}
            />
            {option.color && (
              <Box
                sx={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  bgcolor: option.color,
                  flexShrink: 0,
                }}
              />
            )}
            <Typography variant="body2" noWrap>
              {option.name}
            </Typography>
          </Box>
        )
      }}
      renderTags={(tags, getTagProps) =>
        tags.map((option, index) => {
          const { key, ...chipProps } = getTagProps({ index })
          return (
            <Chip
              key={key}
              {...chipProps}
              size="small"
              label={option.name}
              sx={{
                borderRadius: '6px',
                maxWidth: 140,
                ...(option.color
                  ? {
                      bgcolor: `${option.color}18`,
                      color: option.color,
                      border: `1px solid ${option.color}40`,
                    }
                  : {}),
              }}
            />
          )
        })
      }
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          placeholder={selected.length === 0 ? placeholder : undefined}
        />
      )}
    />
  )
}
