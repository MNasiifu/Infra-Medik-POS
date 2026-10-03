import { Box, Typography } from '@mui/material'
import type { ReactNode } from 'react'

/** Single source for the slip's monospace face — matches the printed HTML. */
export const RECEIPT_FONT = "'Courier New', monospace"

interface ReceiptRowProps {
  label: ReactNode
  value: ReactNode
  /** Bold both sides — totals and the cash block. */
  strong?: boolean
  /** Dims the label only, mirroring the printed slip's hierarchy. */
  mutedLabel?: boolean
  /** Defaults to the preview's inherited 11px body size. */
  fontSize?: string
  valueColor?: string
  mt?: number
  mb?: number
}

/**
 * Label-on-the-left, amount-on-the-right row. Every line of the on-screen
 * receipt is one of these, which keeps the column alignment identical
 * regardless of which section renders it.
 */
export function ReceiptRow({
  label,
  value,
  strong = false,
  mutedLabel = false,
  fontSize = 'inherit',
  valueColor,
  mt,
  mb,
}: ReceiptRowProps) {
  const weight = strong ? 700 : 400

  return (
    <Box display="flex" justifyContent="space-between" mt={mt} mb={mb}>
      <Typography
        fontSize={fontSize}
        fontWeight={weight}
        color={mutedLabel ? 'text.secondary' : undefined}
      >
        {label}
      </Typography>
      <Typography
        fontSize={fontSize}
        fontWeight={weight}
        color={valueColor}
        whiteSpace="nowrap"
        ml={1}
      >
        {value}
      </Typography>
    </Box>
  )
}
