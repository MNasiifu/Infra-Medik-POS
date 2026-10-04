import { useCallback, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { usePriceOverrideReport, useTellers } from '@/hooks/reports/useReports'
import { formatOverrideReason } from '@/constants/priceOverride'
import { downloadExcel } from '@/lib/reports/exportExcel'
import { printReport }   from '@/lib/reports/exportPdf'
import { formatDateInput, formatDateTime, formatUGX } from '@/lib/formatters'
import { useAuthStore }  from '@/store/authStore'
import type { PriceOverrideSummary } from '@/components/molecules/PriceOverrideSummaryStats/PriceOverrideSummaryStats'
import type { PriceOverrideReportFilters, PriceOverrideReportRow } from '@/services/reportService'

const QUERY_KEY = 'report-price-overrides'

function monthStart(): string {
  const d = new Date()
  return formatDateInput(new Date(d.getFullYear(), d.getMonth(), 1).toISOString())
}

/**
 * Everything the Price Override report page does other than render: filter
 * state, the explicit run trigger, the headline figures and both exports.
 *
 * Follows the same deferred-fetch contract as the other report pages — the
 * query stays disabled until the manager presses Run, so opening the page
 * never fires a range scan over the sales history.
 */
export function usePriceOverrideReportPage() {
  const queryClient = useQueryClient()
  const branchId = useAuthStore((s) => s.profile?.branch_id ?? null)

  const [filters, setFilters] = useState<PriceOverrideReportFilters>({
    dateFrom: monthStart(),
    dateTo:   formatDateInput(new Date().toISOString()),
    branchId,
    tellerId: null,
    reason:   '',
  })
  const [enabled, setEnabled] = useState(false)

  const { data: rows = [], isLoading, isError, refetch } =
    usePriceOverrideReport(filters, enabled)
  const { data: tellers = [] } = useTellers()

  // Reports are point-in-time answers, not live state. Dropping the cache on
  // both mount and unmount stops a stale range reappearing when the manager
  // navigates back to the page.
  useEffect(() => {
    queryClient.removeQueries({ queryKey: [QUERY_KEY], exact: false })
    return () => {
      queryClient.removeQueries({ queryKey: [QUERY_KEY], exact: false })
    }
  }, [queryClient])

  const patchFilters = useCallback((patch: Partial<PriceOverrideReportFilters>) => {
    setFilters((f) => ({ ...f, ...patch }))
  }, [])

  const run = useCallback(() => {
    if (enabled) refetch()
    else setEnabled(true)
  }, [enabled, refetch])

  const summary = useMemo<PriceOverrideSummary>(() => {
    // A voided sale was undone, so its adjustment never cost the shop
    // anything — it is counted separately rather than in the money figures.
    const live = rows.filter((r) => !r.is_voided)

    const totalGivenAway = live.reduce((s, r) => s + r.variance_total, 0)
    const catalogValue   = live.reduce((s, r) => s + r.catalog_unit_price * r.quantity, 0)

    const reasonTally = live.reduce<Record<string, number>>((acc, r) => {
      const key = r.reason ?? 'unknown'
      acc[key] = (acc[key] ?? 0) + 1
      return acc
    }, {})

    const topReason = Object.entries(reasonTally)
      .sort(([, a], [, b]) => b - a)[0]?.[0]

    return {
      adjustmentCount: live.length,
      totalGivenAway,
      catalogValue,
      averagePct: catalogValue > 0 ? (totalGivenAway / catalogValue) * 100 : 0,
      topReasonLabel: topReason ? formatOverrideReason(topReason) : null,
      voidedCount: rows.length - live.length,
    }
  }, [rows])

  const exportRows = useCallback(
    (): Record<string, unknown>[] =>
      rows.map((r: PriceOverrideReportRow) => ({
        ...r,
        sale_date: formatDateTime(r.sale_date),
        reason: formatOverrideReason(r.reason),
        note: r.note ?? '',
        approved_by_name: r.approved_by_name ?? '',
      })),
    [rows],
  )

  const exportExcel = useCallback(async () => {
    await downloadExcel(
      'Price Overrides',
      [
        { header: 'Sale #',          key: 'sale_number',        width: 18 },
        { header: 'Date',            key: 'sale_date',          width: 22 },
        { header: 'Product',         key: 'product_name',       width: 28 },
        { header: 'Unit',            key: 'unit_name',          width: 12 },
        { header: 'Qty',             key: 'quantity',           width: 8  },
        { header: 'Catalogue Price', key: 'catalog_unit_price', width: 16, numFmt: '#,##0' },
        { header: 'Charged Price',   key: 'charged_unit_price', width: 16, numFmt: '#,##0' },
        { header: 'Variance / Unit', key: 'variance_per_unit',  width: 16, numFmt: '#,##0' },
        { header: 'Variance Total',  key: 'variance_total',     width: 16, numFmt: '#,##0' },
        { header: 'Variance %',      key: 'variance_pct',       width: 12, numFmt: '0.0' },
        { header: 'Reason',          key: 'reason',             width: 22 },
        { header: 'Note',            key: 'note',               width: 32 },
        { header: 'Teller',          key: 'teller_name',        width: 20 },
        { header: 'Authorised By',   key: 'approved_by_name',   width: 20 },
        { header: 'Voided',          key: 'is_voided',          width: 10 },
      ],
      exportRows(),
      `INFRA_MEDIK_Price_Overrides_${filters.dateFrom}_to_${filters.dateTo}.xlsx`,
      {
        Period: `${filters.dateFrom} to ${filters.dateTo}`,
        'Total given away': formatUGX(summary.totalGivenAway),
        Generated: new Date().toLocaleString('en-UG'),
      },
    )
  }, [exportRows, filters.dateFrom, filters.dateTo, summary.totalGivenAway])

  const exportPdf = useCallback(() => {
    printReport({
      title: 'Price Override Report',
      meta: { Period: `${filters.dateFrom} to ${filters.dateTo}` },
      summary: [
        { label: 'Adjustments',      value: String(summary.adjustmentCount) },
        { label: 'Total Given Away', value: formatUGX(summary.totalGivenAway) },
        { label: 'Catalogue Value',  value: formatUGX(summary.catalogValue) },
        { label: 'Avg. Reduction',   value: `${summary.averagePct.toFixed(1)}%` },
      ],
      columns: [
        { header: 'Sale #',    key: 'sale_number' },
        { header: 'Date',      key: 'sale_date' },
        { header: 'Product',   key: 'product_name' },
        { header: 'Qty',       key: 'quantity', align: 'right' },
        {
          header: 'Catalogue',
          key: 'catalog_unit_price',
          align: 'right',
          render: (v) => formatUGX(v as number),
        },
        {
          header: 'Charged',
          key: 'charged_unit_price',
          align: 'right',
          render: (v) => formatUGX(v as number),
        },
        {
          header: 'Variance',
          key: 'variance_total',
          align: 'right',
          render: (v) => `- ${formatUGX(v as number)}`,
        },
        { header: 'Reason',        key: 'reason' },
        { header: 'Teller',        key: 'teller_name' },
        { header: 'Authorised By', key: 'approved_by_name' },
        {
          header: 'Voided',
          key: 'is_voided',
          render: (v) => (v ? '<span class="badge badge-red">Yes</span>' : 'No'),
        },
      ],
      rows: exportRows(),
    })
  }, [exportRows, filters.dateFrom, filters.dateTo, summary])

  return {
    filters,
    patchFilters,
    tellers,
    rows,
    summary,
    enabled,
    isLoading,
    isError,
    run,
    exportExcel,
    exportPdf,
  }
}
