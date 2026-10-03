import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'

import { PrintStatusIndicator }  from '@/components/molecules/PrintStatusIndicator/PrintStatusIndicator'
import { useReceiptPrinting }    from '@/hooks/pos/useReceiptPrinting'
import { ReceiptDialogActions }  from './ReceiptDialogActions'
import { ReceiptPreview }        from './ReceiptPreview'
import type { ReceiptData }      from '@/lib/receipt'
import type { Branch }           from '@/types/database.types'

interface Props {
  open: boolean
  branchDetails: Branch | null
  receipt: ReceiptData | null
  onClose: () => void
  onNewSale: () => void
}

/**
 * Sale-complete confirmation. Printing starts on its own as soon as the dialog
 * opens whenever a silent printer bridge is available; the footer keeps a
 * manual print control for the cases automation cannot cover.
 *
 * The dialog stays open after printing so the teller can read the change amount
 * back to the customer — it is dismissed explicitly via New sale.
 */
export function ReceiptDialog({
  open,
  branchDetails,
  receipt,
  onClose,
  onNewSale,
}: Props) {
  // Called before the early return — the hook tolerates a null receipt.
  const { status, transport, canPrintSilently, print } = useReceiptPrinting({
    open,
    receipt,
  })

  if (!receipt) return null

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ pb: 0 }}>
        <Box display="flex" alignItems="center" gap={1}>
          <CheckCircleIcon color="success" />
          <Typography variant="h6" fontWeight={700}>
            Sale Complete
          </Typography>
        </Box>
        <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>
          {receipt.saleNumber} · {receipt.dateTime}
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ pt: 1 }}>
        <ReceiptPreview receipt={receipt} branch={branchDetails} />
        <PrintStatusIndicator
          status={status}
          transport={transport}
          canPrintSilently={canPrintSilently}
        />
      </DialogContent>

      <ReceiptDialogActions status={status} onPrint={print} onNewSale={onNewSale} />
    </Dialog>
  )
}
