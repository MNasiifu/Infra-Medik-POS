import { Box, Checkbox, FormControlLabel, Typography } from '@mui/material'

export interface ColumnCheckItem {
  id:    string
  label: string
  /** Optional note rendered under the label, e.g. a permission hint. */
  hint?: string
}

interface ColumnCheckGroupProps {
  title:      string
  items:      readonly ColumnCheckItem[]
  isSelected: (id: string) => boolean
  onToggle:   (id: string) => void
  onToggleAll: (checked: boolean) => void
}

/**
 * A titled block of checkboxes with a tri-state "select the whole group"
 * control. Used by the export column picker; generic enough for any
 * grouped multi-select.
 */
export function ColumnCheckGroup({
  title,
  items,
  isSelected,
  onToggle,
  onToggleAll,
}: ColumnCheckGroupProps) {
  const selectedCount = items.filter((item) => isSelected(item.id)).length
  const allSelected   = selectedCount === items.length
  const someSelected  = selectedCount > 0 && !allSelected

  return (
    <Box>
      <FormControlLabel
        control={
          <Checkbox
            size="small"
            checked={allSelected}
            indeterminate={someSelected}
            onChange={(e) => onToggleAll(e.target.checked)}
          />
        }
        label={
          <Typography
            variant="overline"
            fontWeight={700}
            color="text.secondary"
            letterSpacing={0.8}
          >
            {title}
          </Typography>
        }
      />

      <Box
        display="grid"
        gridTemplateColumns={{ xs: '1fr', sm: '1fr 1fr' }}
        columnGap={1}
        pl={{ xs: 2, sm: 3.5 }}
      >
        {items.map((item) => (
          <FormControlLabel
            key={item.id}
            control={
              <Checkbox
                size="small"
                checked={isSelected(item.id)}
                onChange={() => onToggle(item.id)}
              />
            }
            label={
              <Box>
                <Typography variant="body2">{item.label}</Typography>
                {item.hint && (
                  <Typography variant="caption" color="text.secondary">
                    {item.hint}
                  </Typography>
                )}
              </Box>
            }
            sx={{ mr: 0 }}
          />
        ))}
      </Box>
    </Box>
  )
}
