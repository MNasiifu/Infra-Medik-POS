import { Box, Stack, Typography } from '@mui/material'

import { formatUGX } from '@/lib/formatters'

export interface PriceOverrideSummary {
  adjustmentCount: number
  totalGivenAway: number
  catalogValue: number
  averagePct: number
  topReasonLabel: string | null
  voidedCount: number
}

interface PriceOverrideSummaryStatsProps {
  summary: PriceOverrideSummary
}

interface StatProps {
  label: string
  value: string
  color?: string
  mono?: boolean
}

function Stat({ label, value, color, mono = true }: StatProps) {
  return (
    <Box minWidth={0}>
      <Typography variant="caption" color="text.secondary" display="block">
        {label}
      </Typography>
      <Typography
        variant="subtitle1"
        fontWeight={700}
        fontFamily={mono ? 'monospace' : undefined}
        color={color}
      >
        {value}
      </Typography>
    </Box>
  )
}

/**
 * Headline figures above the override grid. Wraps rather than scrolls, so the
 * numbers stay readable at phone width.
 */
export function PriceOverrideSummaryStats({ summary }: PriceOverrideSummaryStatsProps) {
  const {
    adjustmentCount, totalGivenAway, catalogValue,
    averagePct, topReasonLabel, voidedCount,
  } = summary

  return (
    <Stack direction="row" spacing={3} rowGap={1.5} flexWrap="wrap" mb={2} px={0.5}>
      <Stat label="Adjustments" value={String(adjustmentCount)} mono={false} />
      <Stat
        label="Total given away"
        value={formatUGX(totalGivenAway)}
        color="warning.main"
      />
      <Stat label="Catalogue value" value={formatUGX(catalogValue)} />
      <Stat label="Average reduction" value={`${averagePct.toFixed(1)}%`} />
      {topReasonLabel && (
        <Stat label="Most used reason" value={topReasonLabel} mono={false} />
      )}
      {voidedCount > 0 && (
        <Stat
          label="On voided sales"
          value={String(voidedCount)}
          color="error.main"
          mono={false}
        />
      )}
    </Stack>
  )
}
