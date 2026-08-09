import { useRef, useState } from 'react'
import {
  Divider,
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Tooltip,
} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import EditIcon from '@mui/icons-material/Edit'
import MoreVertIcon from '@mui/icons-material/MoreVert'
import ToggleOffIcon from '@mui/icons-material/ToggleOff'
import ToggleOnIcon from '@mui/icons-material/ToggleOn'
import VisibilityIcon from '@mui/icons-material/Visibility'
import type { ProductWithDetails } from '@/services/productService'

export interface ProductRowActions {
  onViewDetails:  (row: ProductWithDetails) => void
  onEdit:         (row: ProductWithDetails) => void
  onToggleActive: (row: ProductWithDetails) => void
  onDelete:       (row: ProductWithDetails) => void
}

interface RowActionsMenuProps extends ProductRowActions {
  row: ProductWithDetails
}

/** Per-row three-dot menu. Stops click propagation so the row's own click handler doesn't fire. */
export function RowActionsMenu({
  row,
  onViewDetails,
  onEdit,
  onToggleActive,
  onDelete,
}: RowActionsMenuProps) {
  const anchorRef = useRef<HTMLButtonElement | null>(null)
  const [open, setOpen] = useState(false)

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation()
    setOpen(true)
  }

  const handleClose = () => setOpen(false)

  const handle =
    (action: (row: ProductWithDetails) => void) => (e: React.MouseEvent) => {
      e.stopPropagation()
      setOpen(false)
      action(row)
    }

  return (
    <>
      <Tooltip title="More actions" arrow>
        <IconButton
          ref={anchorRef}
          size="small"
          onClick={handleOpen}
          aria-label={`actions for ${row.name}`}
          aria-haspopup="true"
          aria-expanded={open}
        >
          <MoreVertIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      <Menu
        anchorEl={anchorRef.current}
        open={open}
        onClose={handleClose}
        onClick={(e) => e.stopPropagation()}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        slotProps={{
          paper: {
            elevation: 3,
            sx: {
              minWidth: 172,
              borderRadius: 2,
              mt: 0.5,
              '& .MuiMenuItem-root': {
                borderRadius: 1,
                mx: 0.5,
                my: 0.25,
                px: 1.5,
                py: 0.75,
                fontSize: '0.875rem',
              },
            },
          },
        }}
      >
        <MenuItem onClick={handle(onViewDetails)}>
          <ListItemIcon sx={{ minWidth: 32 }}>
            <VisibilityIcon fontSize="small" color="primary" />
          </ListItemIcon>
          <ListItemText primary="View Details" />
        </MenuItem>

        <MenuItem onClick={handle(onEdit)}>
          <ListItemIcon sx={{ minWidth: 32 }}>
            <EditIcon fontSize="small" color="action" />
          </ListItemIcon>
          <ListItemText primary="Edit" />
        </MenuItem>

        <MenuItem onClick={handle(onToggleActive)}>
          <ListItemIcon sx={{ minWidth: 32 }}>
            {row.is_active ? (
              <ToggleOffIcon fontSize="small" color="warning" />
            ) : (
              <ToggleOnIcon fontSize="small" color="success" />
            )}
          </ListItemIcon>
          <ListItemText
            primary={row.is_active ? 'Deactivate' : 'Activate'}
            slotProps={{
              primary: {
                sx: {
                  color: row.is_active ? 'warning.main' : 'success.main',
                  fontWeight: 500,
                },
              },
            }}
          />
        </MenuItem>

        <Divider sx={{ my: 0.5 }} />

        <MenuItem onClick={handle(onDelete)}>
          <ListItemIcon sx={{ minWidth: 32 }}>
            <DeleteIcon fontSize="small" color="error" />
          </ListItemIcon>
          <ListItemText
            primary="Delete"
            slotProps={{ primary: { sx: { color: 'error.main', fontWeight: 500 } } }}
          />
        </MenuItem>
      </Menu>
    </>
  )
}
