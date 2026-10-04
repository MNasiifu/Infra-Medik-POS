import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle,
  Stack, Typography, useMediaQuery, useTheme,
} from '@mui/material'
import SellIcon from '@mui/icons-material/Sell'
import RestartAltIcon from '@mui/icons-material/RestartAlt'

import { PriceOverrideFields }   from './PriceOverrideFields'
import { usePriceOverrideForm }  from '@/hooks/pos/usePriceOverrideForm'
import type { CartLine, PriceOverrideInput } from '@/store/cartStore'

interface PriceOverrideDialogProps {
  open: boolean
  /** The cart line being adjusted. Null closes the dialog. */
  line: CartLine | null
  onClose: () => void
  onSubmit: (input: PriceOverrideInput) => void
  /** Restores the catalogue price — only offered on an already-adjusted line. */
  onReset: (line: CartLine) => void
}

/**
 * Admin/manager price adjustment for one cart line.
 *
 * Structural only: the form state, validation and the live arithmetic all come
 * from usePriceOverrideForm. Goes full-screen on a phone so the number pad has
 * room at the counter.
 */
export function PriceOverrideDialog({
  open,
  line,
  onClose,
  onSubmit,
  onReset,
}: PriceOverrideDialogProps) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))

  const { form, figures, reason, setReason, submit, canSubmit } =
    usePriceOverrideForm({ line, onSubmit })

  if (!line) return null

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      fullScreen={fullScreen}
    >
      <DialogTitle sx={{ pb: 1 }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <SellIcon color="warning" />
          <Typography variant="h6" fontWeight={700}>
            Adjust Price
          </Typography>
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
        <PriceOverrideFields
          productName={line.productName}
          catalogPrice={line.catalogUnitPrice}
          register={form.register}
          errors={form.formState.errors}
          reason={reason}
          onReasonChange={setReason}
          figures={figures}
        />
      </DialogContent>

      <DialogActions
        sx={{
          px: 3,
          py: 2,
          gap: 1,
          flexDirection: { xs: 'column-reverse', sm: 'row' },
          '& > button': { width: { xs: '100%', sm: 'auto' }, ml: { sm: 0 } },
        }}
      >
        {line.isPriceOverridden && (
          <Button
            onClick={() => onReset(line)}
            color="inherit"
            startIcon={<RestartAltIcon />}
            sx={{ mr: { sm: 'auto' } }}
          >
            Restore catalogue price
          </Button>
        )}

        <Button onClick={onClose} color="inherit">
          Cancel
        </Button>

        <Button
          onClick={submit}
          variant="contained"
          color="warning"
          disabled={!canSubmit}
        >
          Apply to this sale
        </Button>
      </DialogActions>
    </Dialog>
  )
}
