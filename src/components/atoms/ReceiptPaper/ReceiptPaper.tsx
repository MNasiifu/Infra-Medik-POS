import { Box } from '@mui/material'
import { ThemeProvider } from '@mui/material/styles'
import type { ReactNode } from 'react'

import { lightTheme } from '@/theme/lightTheme'

interface ReceiptPaperProps {
  children: ReactNode
}

/**
 * The white slip the receipt preview is rendered on.
 *
 * A receipt is ink on thermal paper, so the surface stays white in both app
 * themes. That means the content inside must never inherit the dark palette —
 * `text.primary` would resolve to near-white and the slip would be blank in
 * dark mode. Pinning the light theme for this subtree keeps every token the
 * section components use (`text.secondary`, `warning.main`, `primary.main`)
 * readable on white without any of them hardcoding a colour.
 */
export function ReceiptPaper({ children }: ReceiptPaperProps) {
  return (
    <ThemeProvider theme={lightTheme}>
      <Box
        sx={{
          fontSize: '11px',
          bgcolor: '#fff',
          color: 'text.primary',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 1,
          p: 1.5,
          mt: 1,
        }}
      >
        {children}
      </Box>
    </ThemeProvider>
  )
}
