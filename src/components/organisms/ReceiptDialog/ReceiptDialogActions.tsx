import { Button, DialogActions } from '@mui/material'
import PrintIcon      from '@mui/icons-material/Print'
import ReplayIcon     from '@mui/icons-material/Replay'

import type { PrintStatus } from '@/lib/thermal-print'

interface ReceiptDialogActionsProps {
  status: PrintStatus
  onPrint: () => void
  onNewSale: () => void
}

const LABELS: Record<PrintStatus, string> = {
  idle:     'Print',
  printing: 'Printing…',
  printed:  'Reprint',
  failed:   'Retry print',
}

/**
 * Footer controls. The print button never disappears — after an automatic job
 * it becomes Reprint, and after a failure it becomes a loud Retry, which is how
 * a teller recovers from a printer that was off when the sale closed.
 */
export function ReceiptDialogActions({
  status,
  onPrint,
  onNewSale,
}: ReceiptDialogActionsProps) {
  const failed = status === 'failed'

  return (
    <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
      <Button
        variant={failed ? 'contained' : 'outlined'}
        color={failed ? 'error' : 'primary'}
        startIcon={failed ? <ReplayIcon /> : <PrintIcon />}
        onClick={onPrint}
        disabled={status === 'printing'}
        sx={{ flex: 1 }}
      >
        {LABELS[status]}
      </Button>
      <Button variant="contained" onClick={onNewSale} sx={{ flex: 1 }}>
        New sale
      </Button>
    </DialogActions>
  )
}
