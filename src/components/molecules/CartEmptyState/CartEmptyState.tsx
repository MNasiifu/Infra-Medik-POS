import { Box, Typography } from '@mui/material'
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart'

/**
 * Placeholder shown while the till has nothing rung up.
 */
export function CartEmptyState() {
  return (
    <Box
      display="flex"
      flexDirection="column"
      alignItems="center"
      justifyContent="center"
      height="100%"
      gap={2}
      px={3}
      color="text.disabled"
    >
      <ShoppingCartIcon sx={{ fontSize: { xs: 44, sm: 56 }, opacity: 0.3 }} />
      <Typography variant="body2" color="text.disabled" textAlign="center">
        Cart is empty — scan a barcode or search above
      </Typography>
    </Box>
  )
}
