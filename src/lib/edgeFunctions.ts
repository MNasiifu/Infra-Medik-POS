/**
 * invokeEdgeFunction
 *
 * supabase-js reports any non-2xx from an Edge Function as the opaque
 * "Edge Function returned a non-2xx status code" and hangs the real
 * Response off `error.context`. Our functions answer with a JSON
 * `{ error, code? }` body, so unwrap that and throw something a user can
 * actually act on.
 */
import { supabase } from '@/lib/supabase'

/** Thrown with the machine-readable `code` our functions return, when present. */
export class EdgeFunctionError extends Error {
  readonly code?: string

  constructor(message: string, code?: string) {
    super(message)
    this.name = 'EdgeFunctionError'
    this.code = code
  }
}

interface EdgeErrorBody {
  error?:   string
  code?:    string
  success?: boolean
}

/** Pull `{ error, code }` out of the Response hiding on error.context. */
async function readErrorBody(err: unknown): Promise<EdgeErrorBody | null> {
  const context = (err as { context?: unknown })?.context
  if (!(context instanceof Response)) return null

  try {
    // context is unread at this point — clone so a caller could re-read it.
    return (await context.clone().json()) as EdgeErrorBody
  } catch {
    return null
  }
}

export async function invokeEdgeFunction<T extends { success?: boolean }>(
  name: string,
  body: Record<string, unknown>,
  fallbackMessage: string,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body })

  if (error) {
    const parsed = await readErrorBody(error)
    throw new EdgeFunctionError(
      parsed?.error ?? error.message ?? fallbackMessage,
      parsed?.code,
    )
  }

  // A 200 carrying `success: false` is still a failure.
  if (!data?.success) {
    const asError = data as EdgeErrorBody | null
    throw new EdgeFunctionError(asError?.error ?? fallbackMessage, asError?.code)
  }

  return data
}
