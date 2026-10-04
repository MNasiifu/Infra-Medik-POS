import { useNavigate } from 'react-router-dom'
import { Alert, Box, Typography } from '@mui/material'

import { AppDataGrid }                  from '@/components/molecules/AppDataGrid'
import { PriceOverrideSummaryStats }    from '@/components/molecules/PriceOverrideSummaryStats/PriceOverrideSummaryStats'
import { ReportPageHeader }             from '@/components/molecules/ReportPageHeader/ReportPageHeader'
import { PriceOverrideReportFilters }   from '@/components/organisms/PriceOverrideReportFilters/PriceOverrideReportFilters'
import { DashboardTemplate }            from '@/components/templates/DashboardTemplate/DashboardTemplate'
import { usePriceOverrideColumns }      from '@/hooks/reports/usePriceOverrideColumns'
import { usePriceOverrideReportPage }   from '@/hooks/reports/usePriceOverrideReportPage'

/**
 * Every price adjusted at the till in a date range, with who authorised it and
 * why. Structural only — filter state, the headline figures and the exports all
 * come from usePriceOverrideReportPage.
 */
export function PriceOverrideReportPage() {
  const navigate = useNavigate()
  const columns  = usePriceOverrideColumns()

  const {
    filters, patchFilters, tellers, rows, summary,
    enabled, isLoading, isError, run, exportExcel, exportPdf,
  } = usePriceOverrideReportPage()

  return (
    <DashboardTemplate>
      <ReportPageHeader
        title="Price Override Report"
        subtitle="Every till price adjustment, with the reason and the manager who authorised it."
        onBack={() => navigate('/reports')}
        onExportExcel={exportExcel}
        onPrint={exportPdf}
        exportDisabled={rows.length === 0}
      />

      <PriceOverrideReportFilters
        filters={filters}
        onChange={patchFilters}
        tellers={tellers}
        onRun={run}
        isLoading={isLoading}
      />

      {rows.length > 0 && enabled && (
        <PriceOverrideSummaryStats summary={summary} />
      )}

      {isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Failed to load report. Make sure the get_price_override_report RPC is deployed
          (migration 021).
        </Alert>
      )}

      {!enabled && !isLoading && (
        <Box py={6} textAlign="center">
          <Typography variant="body2" color="text.secondary">
            Set your filters and click <strong>Run report</strong> to load data.
          </Typography>
        </Box>
      )}

      {enabled && !isLoading && rows.length === 0 && !isError && (
        <Box py={6} textAlign="center">
          <Typography variant="body2" color="text.secondary">
            No prices were adjusted in this period.
          </Typography>
        </Box>
      )}

      {enabled && (rows.length > 0 || isLoading) && (
        <AppDataGrid
          rows={rows}
          columns={columns}
          getRowId={(r) => `${r.sale_id}-${r.product_name}-${r.charged_unit_price}`}
          loading={isLoading}
          density="compact"
          pageSizeOptions={[50, 100, 200]}
          initialState={{ pagination: { paginationModel: { pageSize: 50 } } }}
        />
      )}
    </DashboardTemplate>
  )
}
