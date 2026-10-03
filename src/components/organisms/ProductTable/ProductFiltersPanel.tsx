import {
  Box,
  Button,
  Collapse,
  FormControlLabel,
  Switch,
  Typography,
} from '@mui/material'
import ClearIcon from '@mui/icons-material/Clear'
import { MultiSelectFilter } from '@/components/molecules/MultiSelectFilter/MultiSelectFilter'
import { ResponsiveStack } from '@/components/molecules/ResponsiveStack'
import { DOSAGE_FORM_OPTIONS } from '@/constants/dosageForms'
import type { UseProductFilterOptionsResult } from '@/hooks/products/useProductFilterOptions'
import type { UseProductFiltersResult } from '@/hooks/products/useProductFilters'

interface ProductFiltersPanelProps {
  open: boolean
  filters: UseProductFiltersResult['filters']
  setFilter: UseProductFiltersResult['setFilter']
  onReset: () => void
  isDirty: boolean
  options: UseProductFilterOptionsResult
}

/**
 * Collapsible filter row for the product list. Every facet accepts multiple
 * values; selections within a facet widen the result set, across facets they
 * narrow it. Purely presentational.
 */
export function ProductFiltersPanel({
  open,
  filters,
  setFilter,
  onReset,
  isDirty,
  options,
}: ProductFiltersPanelProps) {
  return (
    <Collapse in={open} unmountOnExit>
      <Box
        mb={2}
        p={{ xs: 1.5, sm: 2 }}
        borderRadius={2}
        border="1px solid"
        borderColor="divider"
        bgcolor="background.paper"
      >
        <ResponsiveStack spacing={1.5} flexWrap="wrap" useFlexGap>
          <MultiSelectFilter
            label="Categories"
            placeholder="All categories"
            value={filters.categoryIds}
            onChange={(ids) => setFilter('categoryIds', ids)}
            options={options.categories}
            loading={options.isLoading}
          />

          <MultiSelectFilter
            label="Manufacturers"
            placeholder="All manufacturers"
            value={filters.manufacturerIds}
            onChange={(ids) => setFilter('manufacturerIds', ids)}
            options={options.manufacturers}
            loading={options.isLoading}
          />

          <MultiSelectFilter
            label="Suppliers"
            placeholder="All suppliers"
            value={filters.supplierIds}
            onChange={(ids) => setFilter('supplierIds', ids)}
            options={options.suppliers}
            loading={options.isLoading}
          />

          <MultiSelectFilter
            label="Dosage forms"
            placeholder="All forms"
            value={filters.dosageForms}
            onChange={(ids) => setFilter('dosageForms', ids)}
            options={DOSAGE_FORM_OPTIONS}
          />

          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={filters.showInactive}
                onChange={(e) => setFilter('showInactive', e.target.checked)}
              />
            }
            label={<Typography variant="body2">Show inactive</Typography>}
            sx={{ alignSelf: { xs: 'flex-start', sm: 'center' }, ml: { sm: 0.5 } }}
          />

          <Button
            size="small"
            color="inherit"
            startIcon={<ClearIcon />}
            onClick={onReset}
            disabled={!isDirty}
            sx={{
              alignSelf: { xs: 'flex-start', sm: 'center' },
              whiteSpace: 'nowrap',
            }}
          >
            Clear all
          </Button>
        </ResponsiveStack>
      </Box>
    </Collapse>
  )
}
