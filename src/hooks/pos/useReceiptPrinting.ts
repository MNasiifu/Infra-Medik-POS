import { useCallback, useEffect, useRef, useState } from 'react'

import { receiptToHtml }         from '@/lib/receipt'
import {
  isSilentPrintAvailable,
  printReceiptHtml,
  type PrintStatus,
  type PrintTransport,
} from '@/lib/thermal-print'
import { notify }                from '@/store/notificationStore'
import type { ReceiptData }      from '@/lib/receipt'

interface UseReceiptPrintingOptions {
  /** Whether the receipt dialog is currently visible. */
  open: boolean
  /** Null between sales — the hook stays inert rather than unmounting. */
  receipt: ReceiptData | null
}

export interface ReceiptPrinting {
  status: PrintStatus
  /** Which channel served the last successful job, for the status wording. */
  transport: PrintTransport | null
  isPrinting: boolean
  /** False when no silent bridge exists, so nothing fires without a tap. */
  canPrintSilently: boolean
  print: () => void
}

/**
 * Owns the receipt print job for one sale.
 *
 * Fires automatically the moment the dialog opens *when a silent printer bridge
 * is present*; without one, printing would surface the browser's own dialog, so
 * it waits for the teller to tap Print instead. Each sale auto-prints at most
 * once — re-opening or a StrictMode double-effect will not re-spool paper — but
 * `print` stays available for the printer-was-off case.
 */
export function useReceiptPrinting({
  open,
  receipt,
}: UseReceiptPrintingOptions): ReceiptPrinting {
  const [status,    setStatus]    = useState<PrintStatus>('idle')
  const [transport, setTransport] = useState<PrintTransport | null>(null)

  /** Sale that already auto-printed; survives re-renders and effect replays. */
  const autoPrintedFor = useRef<string | null>(null)
  /** Blocks overlapping jobs from an impatient double-tap. */
  const inFlight       = useRef(false)

  const saleNumber      = receipt?.saleNumber ?? null
  const canPrintSilently = isSilentPrintAvailable()

  const print = useCallback(async () => {
    if (!receipt || inFlight.current) return

    inFlight.current = true
    setStatus('printing')
    try {
      setTransport(await printReceiptHtml(receiptToHtml(receipt)))
      setStatus('printed')
    } catch (error) {
      setStatus('failed')
      notify.error(
        error instanceof Error && error.message
          ? `Print failed — ${error.message}`
          : 'Print failed — check the printer and try again',
      )
    } finally {
      inFlight.current = false
    }
  }, [receipt])

  // A new sale starts from a clean slate. Declared before the auto-print effect
  // so the reset lands first when both fire on the same sale change.
  useEffect(() => {
    setStatus('idle')
    setTransport(null)
  }, [saleNumber])

  useEffect(() => {
    if (!open || !saleNumber || !canPrintSilently) return
    if (autoPrintedFor.current === saleNumber) return

    autoPrintedFor.current = saleNumber
    void print()
  }, [open, saleNumber, canPrintSilently, print])

  return {
    status,
    transport,
    isPrinting: status === 'printing',
    canPrintSilently,
    print: () => void print(),
  }
}
