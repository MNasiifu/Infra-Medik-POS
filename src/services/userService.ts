import { supabase } from '@/lib/supabase'
import { invokeEdgeFunction } from '@/lib/edgeFunctions'
import type { Branch, Profile, UserRole } from '@/types/database.types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

export interface UserWithBranch extends Profile {
  branches: Pick<Branch, 'name'> | null
}

export interface UserFilters {
  search?:       string
  role?:         UserRole | ''
  showInactive?: boolean
}

export interface CreateUserPayload {
  full_name: string
  email:     string
  role:      UserRole
  branch_id: string
}

export interface CreateUserResult {
  success:       boolean
  user_id:       string
  temp_password: string
}

export interface PasswordResetRequestResult {
  success:    boolean
  /** ISO timestamp — the link stops working at this moment (issue + 6h). */
  expires_at: string
  /** Set when the link was sent but the old password could not be retired. */
  warning?:   string
}

export const userService = {

  async getAll(filters: UserFilters = {}): Promise<UserWithBranch[]> {
    let query = db
      .from('profiles')
      .select('*, branches(name)')
      .is('deleted_at', null)
      .order('full_name')

    if (!filters.showInactive) query = query.eq('is_active', true)
    if (filters.role)          query = query.eq('role', filters.role)

    const { data, error } = await query
    if (error) throw error

    if (filters.search) {
      const q = filters.search.toLowerCase()
      return (data as UserWithBranch[]).filter(
        (u) =>
          u.full_name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q),
      )
    }
    return data as UserWithBranch[]
  },

  async update(
    id: string,
    payload: Partial<Pick<Profile, 'full_name' | 'role' | 'branch_id'>>,
  ): Promise<Profile> {
    const { data, error } = await db
      .from('profiles')
      .update(payload)
      .eq('id', id)
      .select()
      .single()
    if (error) throw error
    return data as Profile
  },

  async toggleActive(id: string, isActive: boolean): Promise<void> {
    const { error } = await db
      .from('profiles')
      .update({ is_active: isActive })
      .eq('id', id)
    if (error) throw error
  },

  async deleteUser(userId: string, email: string): Promise<void> {
    await invokeEdgeFunction<{ success: boolean }>(
      'delete-user',
      { user_id: userId, email },
      'Failed to remove account',
    )
  },

  async createUser(payload: CreateUserPayload): Promise<CreateUserResult> {
    return await invokeEdgeFunction<CreateUserResult>(
      'create-user',
      { ...payload },
      'Failed to create user',
    )
  },

  /**
   * Admin-initiated password reset. Emails the user a single-use link that
   * expires 6 hours after it is issued; the raw token never reaches this
   * client. Their current password stops working once the email is away.
   */
  async requestPasswordReset(
    userId: string,
    email: string,
  ): Promise<PasswordResetRequestResult> {
    return await invokeEdgeFunction<PasswordResetRequestResult>(
      'request-password-reset',
      { user_id: userId, email },
      'Failed to send the password reset email',
    )
  },

  async getBranches(): Promise<Pick<Branch, 'id' | 'name'>[]> {
    const { data, error } = await db
      .from('branches')
      .select('id, name')
      .eq('is_active', true)
      .order('name')
    if (error) throw error
    return data as Pick<Branch, 'id' | 'name'>[]
  },
}
