import {
  Box,
  Button,
  Collapse,
  FormControlLabel,
  Switch,
  Typography,
} from '@mui/material'
import ClearIcon from '@mui/icons-material/Clear'
import { FilterSelect } from '@/components/molecules/FilterSelect/FilterSelect'
import { DosageFormSelect } from '@/components/molecules/DosageFormSelect/DosageFormSelect'
import { ResponsiveStack } from '@/components/molecules/ResponsiveStack'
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

/** Collapsible filter row for the product list. Purely presentational. */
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
          <FilterSelect
            label="Category"
            allLabel="All categories"
            value={filters.categoryId}
            onChange={(v) => setFilter('categoryId', v)}
            options={options.categories}
          />

          <FilterSelect
            label="Manufacturer"
            allLabel="All manufacturers"
            value={filters.manufacturerId}
            onChange={(v) => setFilter('manufacturerId', v)}
            options={options.manufacturers}
            minWidth={190}
          />

          <FilterSelect
            label="Supplier"
            allLabel="All suppliers"
            value={filters.supplierId}
            onChange={(v) => setFilter('supplierId', v)}
            options={options.suppliers}
            minWidth={190}
          />

          <DosageFormSelect
            value={filters.dosageForm}
            onChange={(v) => setFilter('dosageForm', v)}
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
