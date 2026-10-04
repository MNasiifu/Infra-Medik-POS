import { IconButton, Stack, TextField } from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import RemoveIcon from '@mui/icons-material/Remove'

interface CartQuantityStepperProps {
  quantity: number
  onChange: (quantity: number) => void
  disabled?: boolean
}

/**
 * Minus / field / plus control for a cart line quantity. Typing a non-positive
 * or non-numeric value is ignored rather than collapsing the line — removal is
 * an explicit action elsewhere.
 */
export function CartQuantityStepper({
  quantity,
  onChange,
  disabled = false,
}: CartQuantityStepperProps) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="center"
      spacing={0.25}
      flexWrap="nowrap"
    >
      <IconButton
        size="small"
        aria-label="Decrease quantity"
        onClick={() => onChange(quantity - 1)}
        disabled={disabled}
      >
        <RemoveIcon sx={{ fontSize: 14 }} />
      </IconButton>

      <TextField
        value={quantity}
        type="number"
        size="small"
        aria-label="Quantity"
        inputProps={{
          min: 1,
          inputMode: 'numeric',
          style: { textAlign: 'center', padding: '2px 4px', width: 36 },
        }}
        onChange={(e) => {
          const v = parseInt(e.target.value, 10)
          if (!isNaN(v) && v > 0) onChange(v)
        }}
        disabled={disabled}
        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 1 } }}
      />

      <IconButton
        size="small"
        aria-label="Increase quantity"
        onClick={() => onChange(quantity + 1)}
        disabled={disabled}
      >
        <AddIcon sx={{ fontSize: 14 }} />
      </IconButton>
    </Stack>
  )
}
