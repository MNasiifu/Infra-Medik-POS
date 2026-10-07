/**
 * authService
 *
 * Pure async data-fetching functions for auth-related Supabase queries.
 * Keeping these outside hooks makes them independently testable and prevents
 * accidental re-creation on every render.
 */
import { supabase } from '@/lib/supabase'
import { invokeEdgeFunction } from '@/lib/edgeFunctions'
import type { Branch, Profile } from '@/types/database.types'

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .is('deleted_at', null)
    .single()

  if (error) {
    console.error('[authService] fetchProfile error:', error.message)
    return null
  }
  return data
}

export async function fetchBranchDetails(branchId: string): Promise<Branch | null> {
  const { data, error } = await supabase
    .from('branches')
    .select('*')
    .eq('id', branchId)
    .eq('is_active', true)
    .single()

  if (error) {
    console.error('[authService] fetchBranchDetails error:', error.message)
    return null
  }
  return data
}

export async function updateMustChangePassword(userId: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ must_change_password: false })
    .eq('id', userId)

  if (error) throw new Error(error.message)
}

/**
 * Completes an admin-issued password reset.
 *
 * Runs unauthenticated — the emailed token is the only credential — so it
 * goes through the reset-password Edge Function, which validates the token
 * with the service role, writes the password, and revokes the user's
 * existing sessions.
 */
export async function resetPasswordWithToken(
  token: string,
  newPassword: string,
): Promise<void> {
  await invokeEdgeFunction<{ success: boolean }>(
    'reset-password',
    { token, new_password: newPassword },
    'Could not reset your password. Please try again.',
  )
}