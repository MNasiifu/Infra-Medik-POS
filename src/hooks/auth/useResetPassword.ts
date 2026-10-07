import { useMutation } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { resetPasswordWithToken } from '@/services/authService'
import { queryClient } from '@/lib/queryClient'
import { branchStorage } from '@/store/localStorage'
import { useAuthStore } from '@/store/authStore'

/**
 * Completes an emailed password reset.
 *
 * The server revokes every session for that user, so any session held in
 * this browser is already dead — clear it locally too, otherwise the app
 * would keep rendering a signed-in shell until the next token refresh
 * failed.
 */
export function useResetPassword() {
  const clearAuth = useAuthStore((s) => s.clearAuth)

  return useMutation<void, Error, { token: string; newPassword: string }>({
    mutationFn: ({ token, newPassword }) =>
      resetPasswordWithToken(token, newPassword),
    onSuccess: async () => {
      try {
        await supabase.auth.signOut()
      } catch {
        // Already invalid server-side — nothing left to sign out of.
      }
      clearAuth()
      branchStorage.clear()
      queryClient.clear()
    },
  })
}
