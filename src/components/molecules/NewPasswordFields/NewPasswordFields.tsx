import { useState } from 'react'
import { Box, InputAdornment, IconButton, LinearProgress, Typography } from '@mui/material'
import LockIcon          from '@mui/icons-material/Lock'
import VisibilityIcon    from '@mui/icons-material/Visibility'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff'
import type { Control } from 'react-hook-form'
import { FormTextField } from '@/components/molecules/FormField/FormField'
import {
  getPasswordStrength,
  type NewPasswordFormValues,
} from '@/lib/zod-schemas/password.schemas'

interface NewPasswordFieldsProps {
  control:  Control<NewPasswordFormValues>
  /** Current value of `newPassword`, watched by the parent form. */
  password: string
  disabled?: boolean
  /** Label for the first field — "New password" by default. */
  label?:    string
  autoFocus?: boolean
}

/**
 * The "choose a new password" pair — password + confirmation, each with a
 * visibility toggle, plus the strength meter. Used by the forced-change
 * page and the emailed-reset page so both behave identically.
 */
export function NewPasswordFields({
  control,
  password,
  disabled = false,
  label = 'New password',
  autoFocus = false,
}: NewPasswordFieldsProps) {
  const [showNew,     setShowNew]     = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const strength = getPasswordStrength(password)

  const visibilityAdornments = (shown: boolean, toggle: () => void) => ({
    startAdornment: (
      <InputAdornment position="start">
        <LockIcon fontSize="small" color="action" />
      </InputAdornment>
    ),
    endAdornment: (
      <InputAdornment position="end">
        <IconButton size="small" onClick={toggle} edge="end" tabIndex={-1}>
          {shown
            ? <VisibilityOffIcon fontSize="small" />
            : <VisibilityIcon    fontSize="small" />}
        </IconButton>
      </InputAdornment>
    ),
  })

  return (
    <>
      <FormTextField
        name="newPassword"
        control={control}
        label={label}
        type={showNew ? 'text' : 'password'}
        autoComplete="new-password"
        autoFocus={autoFocus}
        disabled={disabled}
        InputProps={visibilityAdornments(showNew, () => setShowNew((v) => !v))}
      />

      {password.length > 0 && (
        <Box>
          <LinearProgress
            variant="determinate"
            value={strength.score}
            color={strength.color}
            sx={{ borderRadius: 2, height: 6, mb: 0.5 }}
          />
          <Typography variant="caption" color={`${strength.color}.main`} fontWeight={600}>
            Strength: {strength.label}
          </Typography>
        </Box>
      )}

      <FormTextField
        name="confirmPassword"
        control={control}
        label="Confirm new password"
        type={showConfirm ? 'text' : 'password'}
        autoComplete="new-password"
        disabled={disabled}
        InputProps={visibilityAdornments(showConfirm, () => setShowConfirm((v) => !v))}
      />
    </>
  )
}
