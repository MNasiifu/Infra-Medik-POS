import {
  Box, Button, CircularProgress, FormControl, InputLabel,
  MenuItem, Paper, Select, TextField,
} from '@mui/material'
import PlayArrowIcon from '@mui/icons-material/PlayArrow'

import { PRICE_OVERRIDE_REASONS } from '@/constants/priceOverride'
import type { PriceOverrideReportFilters as Filters } from '@/services/reportService'
import type { PriceOverrideReason } from '@/types/database.types'
import type { TellerOption } from '@/services/reportService'

interface PriceOverrideReportFiltersProps {
  filters: Filters
  onChange: (patch: Partial<Filters>) => void
  tellers: TellerOption[]
  onRun: () => void
  isLoading: boolean
}

/**
 * Filter bar for the Price Override report. Collapses to one column on a
 * phone, two from `sm`, and the full five-across row on desktop.
 */
export function PriceOverrideReportFilters({
  filters,
  onChange,
  tellers,
  onRun,
  isLoading,
}: PriceOverrideReportFiltersProps) {
  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2, mb: 2.5 }}>
      <Box
        sx={{
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: {
            xs: '1fr',
            sm: '1fr 1fr',
            md: 'repeat(5, 1fr)',
          },
          alignItems: 'center',
        }}
      >
        <TextField
          label="From"
          type="date"
          size="small"
          fullWidth
          value={filters.dateFrom}
          onChange={(e) => onChange({ dateFrom: e.target.value })}
          InputLabelProps={{ shrink: true }}
        />

        <TextField
          label="To"
          type="date"
          size="small"
          fullWidth
          value={filters.dateTo}
          onChange={(e) => onChange({ dateTo: e.target.value })}
          InputLabelProps={{ shrink: true }}
        />

        <FormControl size="small" fullWidth>
          <InputLabel>Teller</InputLabel>
          <Select
            value={filters.tellerId ?? ''}
            label="Teller"
            onChange={(e) => onChange({ tellerId: e.target.value || null })}
          >
            <MenuItem value="">All tellers</MenuItem>
            {tellers.map((t) => (
              <MenuItem key={t.id} value={t.id}>
                {t.full_name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <FormControl size="small" fullWidth>
          <InputLabel>Reason</InputLabel>
          <Select
            value={filters.reason ?? ''}
            label="Reason"
            onChange={(e) =>
              onChange({ reason: e.target.value as PriceOverrideReason | '' })
            }
          >
            <MenuItem value="">All reasons</MenuItem>
            {PRICE_OVERRIDE_REASONS.map((r) => (
              <MenuItem key={r.value} value={r.value}>
                {r.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Button
          variant="contained"
          size="small"
          fullWidth
          startIcon={
            isLoading ? <CircularProgress size={14} color="inherit" /> : <PlayArrowIcon />
          }
          onClick={onRun}
          disabled={isLoading}
        >
          Run report
        </Button>
      </Box>
    </Paper>
  )
}
