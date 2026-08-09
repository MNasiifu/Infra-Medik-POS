import { Badge, Button } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import FileDownloadIcon from '@mui/icons-material/FileDownload'
import FilterListIcon from '@mui/icons-material/FilterList'
import { SearchTextField } from '@/components/molecules/SearchTextField'
import { ResponsiveStack, responsiveWidth } from '@/components/molecules/ResponsiveStack'

interface ProductTableToolbarProps {
  search: string
  onSearchChange: (value: string) => void
  filtersOpen: boolean
  onToggleFilters: () => void
  activeFilterCount: number
  onExport: () => void
  onAdd: () => void
}

/** Search, filter toggle, export and create actions for the product list. */
export function ProductTableToolbar({
  search,
  onSearchChange,
  filtersOpen,
  onToggleFilters,
  activeFilterCount,
  onExport,
  onAdd,
}: ProductTableToolbarProps) {
  return (
    <ResponsiveStack spacing={1.5} mb={2}>
      <SearchTextField
        placeholder="Search by name, generic name, or barcode…"
        value={search}
        onChange={(e) => onSearchChange(e.target.value)}
        sx={{ ...responsiveWidth(), flex: 1, maxWidth: { sm: 380 } }}
      />

      <Badge
        badgeContent={activeFilterCount}
        color="primary"
        sx={{ ...responsiveWidth(), flexShrink: 0 }}
      >
        <Button
          fullWidth
          variant={filtersOpen ? 'contained' : 'outlined'}
          size="small"
          startIcon={<FilterListIcon />}
          onClick={onToggleFilters}
          aria-expanded={filtersOpen}
          sx={{ whiteSpace: 'nowrap' }}
        >
          Filters
        </Button>
      </Badge>

      <Button
        variant="outlined"
        size="small"
        startIcon={<FileDownloadIcon />}
        onClick={onExport}
        sx={{ ...responsiveWidth(), whiteSpace: 'nowrap', flexShrink: 0 }}
      >
        Export
      </Button>

      <Button
        variant="contained"
        size="small"
        startIcon={<AddIcon />}
        onClick={onAdd}
        sx={{ ...responsiveWidth(), whiteSpace: 'nowrap', flexShrink: 0 }}
      >
        Add Product
      </Button>
    </ResponsiveStack>
  )
}
