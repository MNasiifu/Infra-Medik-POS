import type { CartLine } from "@/store/cartStore";
import type { CompleteSaleResult, PaymentMethod } from "@/types/database.types";
import type { PaymentEntry } from "@/hooks/pos/useCompleteSale";
import { formatUGX } from "./formatters";
import { formatOverrideReason } from "@/constants/priceOverride";

export interface ReceiptData {
  // Shop
  shopName: string;
  shopAddress: string;
  shopPhone: string;
  tin: string;

  // Sale
  saleNumber: string;
  dateTime: string;
  tellerName: string;

  // Customer
  customerName: string | null;

  // Lines
  lines: Array<{
    name: string;
    unitName: string;
    qty: number;
    unitPrice: number;
    lineTotal: number;
    isVatExempt: boolean;
    /** Catalogue price at the time of sale — struck through when adjusted. */
    catalogUnitPrice: number;
    isPriceOverridden: boolean;
    overrideReasonLabel: string | null;
  }>;

  // Totals
  subtotalBeforeVat: number;
  totalVat: number;
  grandTotal: number;
  /**
   * Total knocked off through till price adjustments. Printed as its own line
   * so the customer can see what they were given, and so the slip reconciles
   * against the catalogue prices shown beside each item.
   */
  overrideDiscount: number;

  // Payments
  payments: Array<{ method: PaymentMethod; amount: number; label: string }>;
  amountTendered: number;
  change: number;

  // EFRIS
  efrisVerificationCode: string | null;
  efrisQrData: string | null;
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  mtn_momo: "MTN MoMo",
  airtel_money: "Airtel Money",
};

export function buildReceipt({
  result,
  lines,
  payments,
  customerName,
  tellerName,
  grandTotal,
  amountTendered,
  overrideDiscount = 0,
  efrisVerificationCode = null,
  efrisQrData = null,
}: {
  result: CompleteSaleResult;
  lines: CartLine[];
  payments: PaymentEntry[];
  customerName: string | null;
  tellerName: string;
  grandTotal: number;
  overrideDiscount?: number;
  efrisVerificationCode?: string | null;
  efrisQrData?: string | null;
  amountTendered: number;
}): ReceiptData {

  return {
    shopName: "INFRA MEDIK",
    shopAddress: "Freedom City Mall, Namasuba, Entebbe Road\nKampala, Uganda",
    shopPhone: "+256 700 000 000",
    tin: "10756690689",

    saleNumber: result.sale_number,
    dateTime: new Date().toLocaleString("en-UG", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }),
    tellerName,

    customerName,

    lines: lines.map((l) => ({
      name: l.productName + (l.genericName ? ` (${l.genericName})` : ""),
      unitName: l.unitName,
      qty: l.quantity,
      unitPrice: l.unitPriceInclusive,
      lineTotal: l.lineTotal,
      isVatExempt: l.isVatExempt,
      catalogUnitPrice: l.catalogUnitPrice,
      isPriceOverridden: l.isPriceOverridden,
      overrideReasonLabel: l.isPriceOverridden
        ? formatOverrideReason(l.overrideReason)
        : null,
    })),

    subtotalBeforeVat: result.total_amount - result.vat_amount,
    totalVat: result.vat_amount,
    grandTotal: result.total_amount,
    overrideDiscount,

    payments: payments.map((p) => ({
      method: p.method,
      amount: p.amount,
      label: PAYMENT_LABELS[p.method],
    })),
    amountTendered,
    change: Math.max(0, amountTendered - grandTotal),

    efrisVerificationCode,
    efrisQrData,
  };
}

/**
 * Type scale for the printed slip, in px.
 *
 * Thermal heads (203dpi) burn thin strokes unevenly, so the printed receipt is
 * deliberately larger and heavier than the on-screen preview: every size below
 * is set against an 80mm roll (~302px at 96dpi) so that an amount column of
 * "USh 1,000,000" still shares a line with its label.
 */
const PRINT_TYPE = {
  base: 14,
  shopName: 20,
  grandTotal: 17,
  cashRow: 15,
  note: 12,
} as const;

/**
 * Everything on the slip prints as solid black on bare paper. Thermal printing
 * is monochrome, so greys and tinted panels dither into a faint stipple — the
 * exact failure mode that made the old EFRIS and cash lines hard to read.
 */
const PRINT_INK = "#000";

// Build an 80mm HTML receipt for browser print / QZ Tray HTML print
export function receiptToHtml(r: ReceiptData): string {
  const divider = `<hr style="border:none;border-top:1px solid ${PRINT_INK};margin:5px 0">`;

  // An adjusted line prints the catalogue price struck through next to what was
  // charged, so the slip itself is the customer's evidence of the adjustment.
  const lineRows = r.lines
    .map((l) => {
      const priceDetail = l.isPriceOverridden
        ? `<s>${formatUGX(l.catalogUnitPrice)}</s> ${formatUGX(l.unitPrice)}`
        : formatUGX(l.unitPrice);

      const reasonNote = l.overrideReasonLabel
        ? `<br><span class="note">Price adj: ${l.overrideReasonLabel}</span>`
        : "";

      return `<tr>
          <td style="padding:2px 0">${l.name}<br><span class="note">${l.qty} × ${l.unitName} @ ${priceDetail}</span>${reasonNote}</td>
          <td style="text-align:right;white-space:nowrap;padding:2px 0">${formatUGX(l.lineTotal)}</td>
        </tr>`;
    })
    .join("");

  const paymentRows = r.payments
    .map(
      (p) =>
        `<tr>
          <td>${p.label}</td>
          <td style="text-align:right">${formatUGX(p.amount)}</td>
        </tr>`,
    )
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    /* A heavy sans-serif lays down far more toner-equivalent heat per glyph
       than Courier, which is what makes the print legible on 80mm paper. */
    font-family: Arial, Helvetica, 'Liberation Sans', sans-serif;
    font-size: ${PRINT_TYPE.base}px;
    font-weight: 700;
    line-height: 1.3;
    width: 80mm;
    padding: 6px;
    color: ${PRINT_INK};
    /* Disable sub-pixel smoothing: grey anti-alias fringes print as speckle. */
    -webkit-font-smoothing: none;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  h2 {
    font-size: ${PRINT_TYPE.shopName}px;
    font-weight: 700;
    text-align: center;
    letter-spacing: 1px;
  }
  .center { text-align: center; }
  .note { font-size: ${PRINT_TYPE.note}px; font-weight: 700; }
  table { width: 100%; border-collapse: collapse; }
  th, td { font-weight: 700; vertical-align: top; }
  .grand-row td { font-size: ${PRINT_TYPE.grandTotal}px; }
  .cash-section {
    border: 2px solid ${PRINT_INK};
    padding: 6px;
    margin: 5px 0;
  }
  .cash-row {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: ${PRINT_TYPE.cashRow}px;
    margin: 2px 0;
    color: ${PRINT_INK};
  }
  @media print {
    @page { margin: 0; size: 80mm auto; }
    body { padding: 2px; }
  }
</style>
</head>
<body>
  <h2>${r.shopName}</h2>
  <div class="center note" style="margin:3px 0">${r.shopAddress.replace("\n", "<br>")}</div>
  <div class="center note">Tel: ${r.shopPhone} | TIN: ${r.tin}</div>
  ${divider}
  <table>
    <tr><td>Receipt #</td><td style="text-align:right">${r.saleNumber}</td></tr>
    <tr><td>Date</td><td style="text-align:right">${r.dateTime}</td></tr>
    <tr><td>Teller</td><td style="text-align:right">${r.tellerName}</td></tr>
    ${r.customerName ? `<tr><td>Customer</td><td style="text-align:right">${r.customerName}</td></tr>` : ""}
  </table>
  ${divider}
  <table>
    <thead><tr><th style="text-align:left">Item</th><th style="text-align:right">Amount</th></tr></thead>
    <tbody>${lineRows}</tbody>
  </table>
  ${divider}
  <table>
    <tr><td>Sub-total (excl. VAT)</td><td style="text-align:right">${formatUGX(r.subtotalBeforeVat)}</td></tr>
    <tr><td>VAT (18%)</td><td style="text-align:right">${formatUGX(r.totalVat)}</td></tr>
    ${
      r.overrideDiscount > 0
        ? `<tr><td>Price adjustment</td><td style="text-align:right">- ${formatUGX(r.overrideDiscount)}</td></tr>`
        : ""
    }
    <tr class="grand-row"><td>TOTAL</td><td style="text-align:right">${formatUGX(r.grandTotal)}</td></tr>
  </table>
  ${divider}
  <table>
    ${paymentRows}
  </table>
  ${divider}
  <div class="cash-section">
    <div class="cash-row">
      <span>CASH RECEIVED</span>
      <span>${formatUGX(r.amountTendered)}</span>
    </div>
    ${
      r.change > 0
        ? `<div class="cash-row">
      <span>CHANGE DUE</span>
      <span>${formatUGX(r.change)}</span>
    </div>`
        : ""
    }
  </div>
  ${divider}
  ${
    r.efrisVerificationCode
      ? `<div class="center note" style="margin-top:5px">
        EFRIS VERIFIED — URA<br>
        Code: ${r.efrisVerificationCode}
      </div>`
      : `<div class="center note" style="margin-top:5px">
        EFRIS: Pending URA verification
      </div>`
  }
  ${divider}
  <div class="center note" style="margin-top:6px">
    Thank you for your purchase!<br>
    Goods once sold cannot be returned<br>
    without a valid receipt.
  </div>
</body>
</html>`;
}
