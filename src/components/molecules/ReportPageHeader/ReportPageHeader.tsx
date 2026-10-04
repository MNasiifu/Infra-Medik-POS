import { Box, Button, IconButton, Stack, Tooltip, Typography } from '@mui/material'
import ArrowBackIcon  from '@mui/icons-material/ArrowBack'
import PrintIcon      from '@mui/icons-material/Print'
import TableChartIcon from '@mui/icons-material/TableChart'

interface ReportPageHeaderProps {
  title: string
  subtitle: string
  onBack: () => void
  onExportExcel: () => void
  onPrint: () => void
  /** Both export controls are dead without rows to export. */
  exportDisabled: boolean
}

/**
 * Shared title strip for a report page: back arrow, heading and the two export
 * controls. The title moves next to the arrow on a phone and into the body
 * column from `sm` up, so the buttons get a full-width row of their own on
 * small screens instead of being squeezed.
 */
export function ReportPageHeader({
  title,
  subtitle,
  onBack,
  onExportExcel,
  onPrint,
  exportDisabled,
}: ReportPageHeaderProps) {
  return (
    <Box
      display="flex"
      flexDirection={{ xs: 'column', sm: 'row' }}
      alignItems={{ xs: 'stretch', sm: 'center' }}
      gap={1.5}
      mb={3}
    >
      <Box display="flex" alignItems="center" gap={1} width={{ xs: '100%', sm: 'auto' }}>
        <Tooltip title="Back to reports" arrow>
          <IconButton
            size="small"
            onClick={onBack}
            aria-label="Back to reports"
            sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}
          >
            <ArrowBackIcon />
          </IconButton>
        </Tooltip>
        <Typography variant="h5" fontWeight={700} sx={{ display: { xs: 'block', sm: 'none' } }}>
          {title}
        </Typography>
      </Box>

      <Box flex={{ sm: 1 }} width={{ xs: '100%', sm: 'auto' }} minWidth={0}>
        <Typography variant="h5" fontWeight={700} sx={{ display: { xs: 'none', sm: 'block' } }}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {subtitle}
        </Typography>
      </Box>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        width={{ xs: '100%', sm: 'auto' }}
        flexShrink={0}
      >
        <Button
          size="small"
          variant="outlined"
          startIcon={<TableChartIcon />}
          onClick={onExportExcel}
          disabled={exportDisabled}
          sx={{ width: { xs: '100%', sm: 'auto' } }}
        >
          Excel
        </Button>
        <Button
          size="small"
          variant="outlined"
          startIcon={<PrintIcon />}
          onClick={onPrint}
          disabled={exportDisabled}
          sx={{ width: { xs: '100%', sm: 'auto' } }}
        >
          PDF
        </Button>
      </Stack>
    </Box>
  )
}
