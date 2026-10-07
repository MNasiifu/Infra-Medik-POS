import { useState } from 'react'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Box, Button, Typography, Alert, CircularProgress, Divider,
} from '@mui/material'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import LockResetIcon   from '@mui/icons-material/LockReset'
import { useForm }     from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AuthTemplate }        from '@/components/templates/AuthTemplate/AuthTemplate'
import { NewPasswordFields }   from '@/components/molecules/NewPasswordFields/NewPasswordFields'
import { useResetPassword }    from '@/hooks/auth/useResetPassword'
import {
  newPasswordSchema,
  PASSWORD_REQUIREMENTS,
  type NewPasswordFormValues,
} from '@/lib/zod-schemas/password.schemas'

/**
 * Public page reached from the emailed reset link:
 *   /reset-password?token=<64 hex chars>
 *
 * The token is the only credential, so this route sits outside
 * ProtectedRoute. Validity is decided server-side when the form is
 * submitted — a dead link is reported then rather than on load, so the
 * page never has to leak whether a token exists.
 */
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const navigate       = useNavigate()
  const token          = searchParams.get('token') ?? ''

  const [done, setDone] = useState(false)
  const resetPassword   = useResetPassword()

  const { control, handleSubmit, watch } = useForm<NewPasswordFormValues>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  })

  const pwd     = watch('newPassword')
  const pending = resetPassword.isPending

  const onSubmit = (values: NewPasswordFormValues) => {
    resetPassword.mutate(
      { token, newPassword: values.newPassword },
      { onSuccess: () => setDone(true) },
    )
  }

  // ── Link arrived with no token at all ──────────────────────
  if (!token) {
    return (
      <AuthTemplate>
        <Box>
          <Typography variant="h4" fontWeight={700} mb={0.75}>
            Invalid reset link
          </Typography>
          <Typography variant="body2" color="text.secondary" mb={4}>
            This link is missing its reset code. Open the link in your email
            again, or ask your administrator to send a new one.
          </Typography>
          <Button
            component={RouterLink}
            to="/login"
            variant="contained"
            size="large"
            fullWidth
            sx={{ height: 48 }}
          >
            Back to sign in
          </Button>
        </Box>
      </AuthTemplate>
    )
  }

  // ── Done ───────────────────────────────────────────────────
  if (done) {
    return (
      <AuthTemplate>
        <Box>
          <Box display="flex" alignItems="center" gap={1.5} mb={1.5}>
            <CheckCircleIcon color="success" />
            <Typography variant="h4" fontWeight={700}>
              Password updated
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" mb={4}>
            You can now sign in with your new password. For your security,
            every other device signed in to this account has been signed out.
          </Typography>
          <Button
            variant="contained"
            size="large"
            fullWidth
            onClick={() => navigate('/login', { replace: true })}
            sx={{ height: 48 }}
          >
            Go to sign in
          </Button>
        </Box>
      </AuthTemplate>
    )
  }

  // ── Form ───────────────────────────────────────────────────
  return (
    <AuthTemplate>
      <Box>
        <Typography variant="h4" fontWeight={700} mb={0.75}>
          Set a new password
        </Typography>
        <Typography variant="body2" color="text.secondary" mb={4}>
          Choose a new password for your INFRA MEDIK POS account. This link
          works once and expires 6 hours after it was sent.
        </Typography>

        {resetPassword.isError && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
            {resetPassword.error.message}
          </Alert>
        )}

        <Box
          component="form"
          onSubmit={handleSubmit(onSubmit)}
          display="flex"
          flexDirection="column"
          gap={2.5}
        >
          <NewPasswordFields
            control={control}
            password={pwd}
            disabled={pending}
            autoFocus
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={pending}
            startIcon={pending ? undefined : <LockResetIcon />}
            sx={{ mt: 1, height: 48 }}
          >
            {pending
              ? <CircularProgress size={22} color="inherit" />
              : 'Set new password'
            }
          </Button>
        </Box>

        <Divider sx={{ my: 3 }} />

        <Typography
          variant="caption"
          color="text.secondary"
          display="block"
          textAlign="center"
        >
          {PASSWORD_REQUIREMENTS}
        </Typography>
      </Box>
    </AuthTemplate>
  )
}
