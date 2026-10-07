import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Button, Typography, Alert, CircularProgress, Paper,
} from '@mui/material'
import SecurityIcon      from '@mui/icons-material/Security'
import { useForm }       from 'react-hook-form'
import { zodResolver }   from '@hookform/resolvers/zod'
import { Logo }          from '@/components/atoms/Logo/Logo'
import { NewPasswordFields } from '@/components/molecules/NewPasswordFields/NewPasswordFields'
import { useAuth }       from '@/hooks/auth/useAuth'
import {
  newPasswordSchema,
  PASSWORD_REQUIREMENTS,
  type NewPasswordFormValues,
} from '@/lib/zod-schemas/password.schemas'

export function ChangePasswordPage() {
  const navigate = useNavigate()
  const { changePassword, fullName } = useAuth()
  const [serverError, setServerError] = useState<string | null>(null)

  const { control, handleSubmit, watch, formState: { isSubmitting } } =
    useForm<NewPasswordFormValues>({
      resolver: zodResolver(newPasswordSchema),
      defaultValues: { newPassword: '', confirmPassword: '' },
    })

  const pwd = watch('newPassword')

  const onSubmit = async (values: NewPasswordFormValues) => {
    setServerError(null)
    try {
      await changePassword(values.newPassword)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Failed to change password')
    }
  }

  return (
    <Box
      minHeight="100vh"
      display="flex"
      alignItems="center"
      justifyContent="center"
      p={3}
      sx={{ bgcolor: 'background.default' }}
    >
      <Paper
        sx={{
          width: '100%',
          maxWidth: 440,
          p: { xs: 3, sm: 4 },
          borderRadius: 3,
        }}
      >
        {/* Logo */}
        <Box display="flex" justifyContent="center" mb={4}>
          <Logo size="md" />
        </Box>

        {/* Security notice */}
        <Box
          display="flex"
          alignItems="flex-start"
          gap={1.5}
          p={2}
          mb={3}
          borderRadius={2}
          sx={{ bgcolor: 'primary.main', color: 'primary.contrastText' }}
        >
          <SecurityIcon sx={{ mt: 0.25, flexShrink: 0 }} />
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>
              Set your new password
            </Typography>
            <Typography variant="caption" sx={{ opacity: 0.9 }}>
              Welcome, {fullName}. For your security, please set a new password before continuing.
            </Typography>
          </Box>
        </Box>

        {serverError && (
          <Alert severity="error" sx={{ mb: 3, borderRadius: 2 }}>
            {serverError}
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
            disabled={isSubmitting}
            autoFocus
          />

          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={isSubmitting}
            sx={{ mt: 1, height: 48 }}
          >
            {isSubmitting
              ? <CircularProgress size={22} color="inherit" />
              : 'Set new password & continue'
            }
          </Button>
        </Box>

        <Typography variant="caption" color="text.secondary" display="block" textAlign="center" mt={3}>
          {PASSWORD_REQUIREMENTS}
        </Typography>
      </Paper>
    </Box>
  )
}
