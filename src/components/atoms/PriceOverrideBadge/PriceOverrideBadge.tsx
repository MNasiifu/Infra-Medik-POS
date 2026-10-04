import { Chip, Tooltip } from '@mui/material'
import SellIcon from '@mui/icons-material/Sell'

interface PriceOverrideBadgeProps {
  /** Reason label, shown in the tooltip alongside the note when present. */
  reasonLabel?: string
  note?: string | null
  /** `compact` drops the text and keeps only the icon, for tight table cells. */
  compact?: boolean
}

/**
 * Marks a line, row or receipt entry whose price was adjusted at the till.
 * Uses the `warning` palette so it reads as "needs attention" in both themes
 * without hardcoding a colour.
 */
export function PriceOverrideBadge({
  reasonLabel,
  note,
  compact = false,
}: PriceOverrideBadgeProps) {
  const tooltip = [reasonLabel, note].filter(Boolean).join(' — ') || 'Price adjusted at the till'

  return (
    <Tooltip title={tooltip} arrow>
      <Chip
        icon={<SellIcon sx={{ fontSize: '0.85rem !important' }} />}
        label={compact ? '' : 'Price adj.'}
        size="small"
        color="warning"
        variant="outlined"
        sx={{
          borderRadius: '6px',
          fontSize: '0.65rem',
          fontWeight: 600,
          height: 20,
          '& .MuiChip-label': { px: compact ? 0 : 0.75 },
          '& .MuiChip-icon': { ml: compact ? 0.5 : 0.75, mr: compact ? 0.5 : -0.25 },
        }}
      />
    </Tooltip>
  )
}
