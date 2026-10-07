import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  DialogContentText,
  Button,
  CircularProgress,
  Box,
  Typography,
  Divider,
} from '@mui/material'
import LockResetIcon from '@mui/icons-material/LockReset'
import type { UserWithBranch } from '@/services/userService'

interface ResetPasswordModalProps {
  open:      boolean
  user:      UserWithBranch | null
  isPending: boolean
  onConfirm: () => void
  onClose:   () => void
}

export function ResetPasswordModal({
  open,
  user,
  isPending,
  onConfirm,
  onClose,
}: ResetPasswordModalProps) {
  if (!user) return null

  return (
    <Dialog
      open={open}
      onClose={isPending ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: { elevation: 4, sx: { borderRadius: 3 } },
      }}
    >
      {/* ── Header ─────────────────────────────────────────── */}
      <DialogTitle
        sx={{
          display:    'flex',
          alignItems: 'center',
          gap:        1.5,
          pb:         1,
          pt:         2.5,
          px:         3,
        }}
      >
        <Box
          sx={{
            display:        'flex',
            alignItems:     'center',
            justifyContent: 'center',
            width:          36,
            height:         36,
            borderRadius:   '50%',
            bgcolor:        'warning.lighter',
            flexShrink:     0,
          }}
        >
          <LockResetIcon color="warning" fontSize="small" />
        </Box>
        <Typography variant="h6" fontWeight={700} lineHeight={1.2}>
          Send password reset?
        </Typography>
      </DialogTitle>

      <Divider />

      {/* ── Body ───────────────────────────────────────────── */}
      <DialogContent sx={{ px: 3, pt: 2.5, pb: 1.5 }}>
        <DialogContentText
          component="div"
          sx={{ color: 'text.primary', fontSize: '0.9rem' }}
        >
          A reset link will be emailed to{' '}
          <Typography
            component="span"
            fontWeight={700}
            color="text.primary"
            fontSize="inherit"
          >
            {user.full_name}
          </Typography>{' '}
          <Typography
            component="span"
            color="text.secondary"
            fontSize="0.82rem"
          >
            ({user.email})
          </Typography>
          .
        </DialogContentText>

        <DialogContentText
          sx={{
            mt:           1.5,
            p:            1.5,
            bgcolor:      'warning.lighter',
            borderRadius: 2,
            color:        'warning.dark',
            fontSize:     '0.82rem',
            fontWeight:   500,
          }}
        >
          Their current password stops working immediately — the link becomes
          the only way into the account. It can be used once and expires after
          6 hours. Any link you sent earlier is cancelled.
        </DialogContentText>
      </DialogContent>

      {/* ── Actions ────────────────────────────────────────── */}
      <DialogActions sx={{ px: 3, pb: 2.5, pt: 1, gap: 1 }}>
        <Button
          variant="outlined"
          color="inherit"
          onClick={onClose}
          disabled={isPending}
          sx={{ flex: 1, borderRadius: 2 }}
        >
          Cancel
        </Button>

        <Button
          variant="contained"
          color="warning"
          onClick={onConfirm}
          disabled={isPending}
          startIcon={
            isPending ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <LockResetIcon />
            )
          }
          sx={{ flex: 1, borderRadius: 2, fontWeight: 600 }}
        >
          {isPending ? 'Sending…' : 'Send link'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
