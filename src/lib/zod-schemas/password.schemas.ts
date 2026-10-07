import { z } from 'zod'

/**
 * One definition of "an acceptable password", shared by the forced-change
 * page and the emailed-reset page. The reset-password Edge Function
 * repeats these rules server-side — this copy is for the user's benefit,
 * not for enforcement.
 */
export const newPasswordSchema = z
  .object({
    newPassword: z.string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password must be 72 characters or fewer')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  })

export type NewPasswordFormValues = z.infer<typeof newPasswordSchema>

export const PASSWORD_REQUIREMENTS =
  'Requirements: min 8 characters, one uppercase letter, one number.'

export interface PasswordStrength {
  score: number
  label: string
  color: 'error' | 'warning' | 'success'
}

export function getPasswordStrength(pwd: string): PasswordStrength {
  let score = 0
  if (pwd.length >= 8)  score++
  if (pwd.length >= 12) score++
  if (/[A-Z]/.test(pwd)) score++
  if (/[0-9]/.test(pwd)) score++
  if (/[^A-Za-z0-9]/.test(pwd)) score++

  if (score <= 2) return { score: score * 20, label: 'Weak',   color: 'error'   }
  if (score <= 3) return { score: score * 20, label: 'Fair',   color: 'warning' }
  return               { score: score * 20, label: 'Strong', color: 'success' }
}
