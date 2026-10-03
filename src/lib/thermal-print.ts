// QZ Tray bridge for 80mm USB thermal printing.
// Requires QZ Tray desktop app: https://qz.io
// Load the QZ Tray JS client by adding to index.html:
//   <script src="/qz-tray.js"></script>
// or install via: nvm use 22.19.0 && yarn add qz-tray
// then import at app entry: import 'qz-tray'

/* eslint-disable @typescript-eslint/no-explicit-any */
declare const qz: any

/** Which channel actually handled a job — silent hardware vs the browser dialog. */
export type PrintTransport = 'qz' | 'browser'

/** Lifecycle of a single receipt print job, surfaced to the teller. */
export type PrintStatus = 'idle' | 'printing' | 'printed' | 'failed'

/** Leave the frame alive briefly so the engine can spool before we detach it. */
const FRAME_CLEANUP_MS = 3000

/** Guards against an iframe that never fires `load` (blocked, malformed HTML). */
const FRAME_LOAD_TIMEOUT_MS = 10000

function isQzAvailable(): boolean {
  return typeof qz !== 'undefined' && qz?.websocket
}

/**
 * True when a receipt can reach the printer without a user-facing dialog.
 * Callers use this to decide whether printing may be triggered automatically —
 * firing the browser's print dialog unprompted would ambush the teller.
 */
export function isSilentPrintAvailable(): boolean {
  return isQzAvailable()
}

async function ensureConnected(): Promise<void> {
  if (!qz.websocket.isActive()) {
    await qz.websocket.connect()
  }
}

/**
 * Sends a rendered receipt to the printer and reports which transport served it.
 * Rejects on any failure — a dead printer, a refused QZ socket, or a blocked
 * print frame — so the caller can offer a retry.
 */
export async function printReceiptHtml(
  html: string,
  printerName?: string,
): Promise<PrintTransport> {
  if (!isQzAvailable()) {
    await browserPrint(html)
    return 'browser'
  }

  await ensureConnected()

  const printer = printerName ?? (await qz.printers.getDefault())
  const config  = qz.configs.create(printer, { encoding: 'UTF-8', margins: 0 })

  const data = [
    { type: 'html', format: 'plain', data: html },
  ]

  await qz.print(config, data)
  return 'qz'
}

export async function listThermalPrinters(): Promise<string[]> {
  if (!isQzAvailable()) return []
  await ensureConnected()
  return qz.printers.find() as Promise<string[]>
}

/**
 * Fallback: render the receipt in a hidden iframe and open the browser's print
 * dialog. Waits for the frame to finish loading before printing so slower
 * engines don't print a half-parsed document.
 */
function browserPrint(html: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const iframe = document.createElement('iframe')
    iframe.setAttribute('aria-hidden', 'true')
    iframe.style.cssText =
      'position:fixed;top:-9999px;left:-9999px;width:80mm;height:1px;border:none'

    let settled = false

    const detach = () => window.setTimeout(() => iframe.remove(), FRAME_CLEANUP_MS)

    const fail = (message: string) => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      iframe.remove()
      reject(new Error(message))
    }

    const timeout = window.setTimeout(
      () => fail('Print frame timed out'),
      FRAME_LOAD_TIMEOUT_MS,
    )

    iframe.onload = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timeout)
      try {
        const win = iframe.contentWindow
        if (!win) throw new Error('Print frame was blocked by the browser')
        win.focus()
        win.print()
        resolve()
      } catch (error) {
        reject(error instanceof Error ? error : new Error('Browser print failed'))
      } finally {
        detach()
      }
    }

    iframe.onerror = () => fail('Print frame failed to load')

    iframe.srcdoc = html
    document.body.appendChild(iframe)
  })
}
