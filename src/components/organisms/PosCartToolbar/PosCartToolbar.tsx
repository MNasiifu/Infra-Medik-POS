import { Box, Button, Chip, Tooltip } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'

import { ProductSearchBar } from '@/components/organisms/ProductSearchBar/ProductSearchBar'

interface PosCartToolbarProps {
  /** Search and clearing are locked once the sale moves to payment. */
  disabled: boolean
  customerName: string | null
  onClearCustomer: () => void
  /** Undefined hides the clear control — nothing to clear on an empty cart. */
  onClearCart?: () => void
}

/**
 * Top strip of the till: product search, the attached customer, and the
 * clear-cart escape hatch.
 */
export function PosCartToolbar({
  disabled,
  customerName,
  onClearCustomer,
  onClearCart,
}: PosCartToolbarProps) {
  return (
    <Box
      display="flex"
      alignItems="center"
      gap={1.5}
      px={2}
      py={1.5}
      borderBottom="1px solid"
      borderColor="divider"
      flexShrink={0}
    >
      <Box flex={1}>
        <ProductSearchBar disabled={disabled} />
      </Box>

      {customerName && (
        <Chip
          label={`👤 ${customerName}`}
          size="small"
          color="primary"
          variant="outlined"
          onDelete={onClearCustomer}
          sx={{ maxWidth: 180 }}
        />
      )}

      {onClearCart && (
        <Tooltip title="Clear all items from cart" arrow>
          <Button
            size="small"
            color="error"
            variant="outlined"
            startIcon={<DeleteIcon />}
            onClick={onClearCart}
            disabled={disabled}
            sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
          >
            Clear
          </Button>
        </Tooltip>
      )}
    </Box>
  )
}
