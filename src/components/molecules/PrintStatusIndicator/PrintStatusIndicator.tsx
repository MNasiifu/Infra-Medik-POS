import { Box, CircularProgress, Typography } from '@mui/material'
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline'
import ErrorOutlineIcon       from '@mui/icons-material/ErrorOutline'
import PrintDisabledIcon      from '@mui/icons-material/PrintDisabled'
import type { ReactNode }     from 'react'

import type { PrintStatus, PrintTransport } from '@/lib/thermal-print'

interface PrintStatusIndicatorProps {
  status: PrintStatus
  transport: PrintTransport | null
  /** Drives the idle wording — auto-printing vs waiting for a manual tap. */
  canPrintSilently: boolean
}

type Appearance = { icon: ReactNode; text: string; color: string }

const ICON_SX = { fontSize: 16 }

function describe(
  status: PrintStatus,
  transport: PrintTransport | null,
  canPrintSilently: boolean,
): Appearance {
  switch (status) {
    case 'printing':
      return {
        icon: <CircularProgress size={14} thickness={5} />,
        text: 'Printing receipt…',
        color: 'text.secondary',
      }
    case 'printed':
      return {
        icon: <CheckCircleOutlineIcon color="success" sx={ICON_SX} />,
        text:
          transport === 'browser'
            ? 'Receipt sent to the print dialog'
            : 'Receipt printed',
        color: 'success.main',
      }
    case 'failed':
      return {
        icon: <ErrorOutlineIcon color="error" sx={ICON_SX} />,
        text: 'Printer did not respond — switch it on, then tap Retry print',
        color: 'error.main',
      }
    default:
      return canPrintSilently
        ? {
            icon: <CircularProgress size={14} thickness={5} />,
            text: 'Preparing to print…',
            color: 'text.secondary',
          }
        : {
            icon: <PrintDisabledIcon sx={ICON_SX} color="disabled" />,
            text: 'No thermal printer detected — tap Print to use the browser dialog',
            color: 'text.secondary',
          }
  }
}

/**
 * One-line readout of the current print job. Makes the printer-was-off case
 * visible on the dialog itself rather than only in a toast the teller may miss.
 */
export function PrintStatusIndicator({
  status,
  transport,
  canPrintSilently,
}: PrintStatusIndicatorProps) {
  const { icon, text, color } = describe(status, transport, canPrintSilently)

  return (
    <Box display="flex" alignItems="center" gap={0.75} mt={1.5} role="status">
      {icon}
      <Typography variant="caption" color={color} lineHeight={1.3}>
        {text}
      </Typography>
    </Box>
  )
}
