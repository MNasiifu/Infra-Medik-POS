import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  alpha,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import FileDownloadIcon from '@mui/icons-material/FileDownload'
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf'
import TableChartIcon from '@mui/icons-material/TableChart'
import {
  ColumnCheckGroup,
  type ColumnCheckItem,
} from '@/components/molecules/ColumnCheckGroup/ColumnCheckGroup'
import type { UseProductExportColumnsResult } from '@/hooks/products/useProductExportColumns'
import type { ProductExportScope } from '@/hooks/products/useProductExport'
import type { ProductExportFormat } from '@/lib/products/productExport'

/** Columns wide enough that a portrait PDF starts wrapping. */
const PDF_COLUMN_WARNING_THRESHOLD = 10

interface ProductExportDialogProps {
  open: boolean
  onClose: () => void
  /** How many rows the current filters match — shown on the scope option. */
  filteredCount: number
  /** True when at least one filter or search term is applied. */
  isFiltered: boolean
  isExporting: boolean
  columns: UseProductExportColumnsResult
  onExport: (format: ProductExportFormat, scope: ProductExportScope) => void
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Typography variant="subtitle2" fontWeight={700} mb={1}>
      {children}
    </Typography>
  )
}

export function ProductExportDialog({
  open,
  onClose,
  filteredCount,
  isFiltered,
  isExporting,
  columns,
  onExport,
}: ProductExportDialogProps) {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'))

  const [format, setFormat] = useState<ProductExportFormat>('excel')
  const [scope, setScope] = useState<ProductExportScope>('filtered')

  const checkItems = useMemo(
    () =>
      columns.groups.map((group) => ({
        label: group.label,
        items: group.columns.map<ColumnCheckItem>((column) => ({
          id: column.id,
          label: column.label,
          hint: 'roles' in column ? 'Restricted' : undefined,
        })),
      })),
    [columns.groups],
  )

  const selectedCount = columns.selectedColumns.length
  const pdfIsCrowded = format === 'pdf' && selectedCount > PDF_COLUMN_WARNING_THRESHOLD

  return (
    <Dialog
      open={open}
      onClose={isExporting ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      fullScreen={fullScreen}
      slotProps={{ paper: { elevation: 4, sx: { borderRadius: fullScreen ? 0 : 3 } } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pt: 2.5, pb: 1.5, px: 3 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 36,
            height: 36,
            borderRadius: '50%',
            // `primary.lighter` is not part of the palette, so tint from main.
            bgcolor: (t) => alpha(t.palette.primary.main, 0.12),
            flexShrink: 0,
          }}
        >
          <FileDownloadIcon color="primary" fontSize="small" />
        </Box>
        <Box>
          <Typography variant="h6" fontWeight={700} lineHeight={1.2}>
            Export products
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Choose a format, what to include, and which columns.
          </Typography>
        </Box>
      </DialogTitle>

      <Divider />

      <DialogContent sx={{ px: 3, pt: 2.5 }}>
        {/* ── Format ─────────────────────────────────────────── */}
        <SectionLabel>Format</SectionLabel>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={format}
          onChange={(_, next: ProductExportFormat | null) => next && setFormat(next)}
          sx={{ mb: 3 }}
        >
          <ToggleButton value="excel" sx={{ gap: 1, px: 2 }}>
            <TableChartIcon fontSize="small" /> Excel
          </ToggleButton>
          <ToggleButton value="pdf" sx={{ gap: 1, px: 2 }}>
            <PictureAsPdfIcon fontSize="small" /> PDF
          </ToggleButton>
        </ToggleButtonGroup>

        {/* ── Scope ──────────────────────────────────────────── */}
        <SectionLabel>Products to include</SectionLabel>
        <RadioGroup
          value={scope}
          onChange={(e) => setScope(e.target.value as ProductExportScope)}
          sx={{ mb: 3 }}
        >
          <FormControlLabel
            value="filtered"
            control={<Radio size="small" />}
            label={
              <Box>
                <Typography variant="body2">
                  Filtered results ({filteredCount})
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {isFiltered
                    ? 'Exactly what the table currently shows. Applied filters are printed in the header.'
                    : 'No filters applied — this matches everything currently listed.'}
                </Typography>
              </Box>
            }
          />
          <FormControlLabel
            value="all"
            control={<Radio size="small" />}
            label={
              <Box>
                <Typography variant="body2">All products</Typography>
                <Typography variant="caption" color="text.secondary">
                  The full catalogue, including inactive items, ignoring filters.
                </Typography>
              </Box>
            }
          />
        </RadioGroup>

        {/* ── Columns ────────────────────────────────────────── */}
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={1}>
          <SectionLabel>Columns ({selectedCount})</SectionLabel>
          <Stack direction="row" spacing={0.5}>
            <Button size="small" onClick={columns.selectAll}>All</Button>
            <Button size="small" onClick={columns.clearAll}>None</Button>
            <Button size="small" onClick={columns.restoreDefaults}>Reset</Button>
          </Stack>
        </Stack>

        <Stack spacing={1.5}>
          {checkItems.map((group) => (
            <ColumnCheckGroup
              key={group.label}
              title={group.label}
              items={group.items}
              isSelected={columns.isSelected}
              onToggle={columns.toggle}
              onToggleAll={(checked) => columns.toggleGroup(group.label, checked)}
            />
          ))}
        </Stack>

        {!columns.hasSelection && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            Pick at least one column to export.
          </Alert>
        )}

        {pdfIsCrowded && (
          <Alert severity="info" sx={{ mt: 2 }}>
            {selectedCount} columns is a lot for a PDF page. It will print in landscape,
            but Excel handles wide exports better.
          </Alert>
        )}

        <Typography variant="caption" color="text.secondary" display="block" mt={2}>
          Your column selection is remembered for next time.
        </Typography>
      </DialogContent>

      <Divider />

      <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
        <Button
          variant="outlined"
          color="inherit"
          onClick={onClose}
          disabled={isExporting}
          sx={{ flex: { xs: 1, sm: 'unset' }, borderRadius: 2 }}
        >
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => onExport(format, scope)}
          disabled={isExporting || !columns.hasSelection}
          startIcon={
            isExporting ? <CircularProgress size={16} color="inherit" /> : <FileDownloadIcon />
          }
          sx={{ flex: { xs: 1, sm: 'unset' }, borderRadius: 2, fontWeight: 600 }}
        >
          {isExporting ? 'Exporting…' : format === 'excel' ? 'Download Excel' : 'Open PDF'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
