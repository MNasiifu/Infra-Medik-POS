import {
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material'

interface ClearCartDialogProps {
  open: boolean
  /** Shown in the warning so the teller sees what they are about to discard. */
  itemCount: number
  onConfirm: () => void
  onClose: () => void
}

/** Guards against wiping a part-built basket with a stray tap. */
export function ClearCartDialog({
  open,
  itemCount,
  onConfirm,
  onClose,
}: ClearCartDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Clear cart?</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary">
          All {itemCount} item{itemCount !== 1 ? 's' : ''} will be removed from the cart.
        </Typography>
      </DialogContent>
      <Box display="flex" gap={1.5} px={3} pb={3}>
        <Button variant="outlined" fullWidth onClick={onClose}>
          Cancel
        </Button>
        <Button variant="contained" color="error" fullWidth onClick={onConfirm}>
          Clear cart
        </Button>
      </Box>
    </Dialog>
  )
}
