import { Box, Typography } from '@mui/material'

import logo             from '@/assets/images/logo.png'
import type { Branch }  from '@/types/database.types'

const FALLBACK_NAME = 'INFRA MEDIK'

interface ReceiptHeaderProps {
  branch: Branch | null
}

/**
 * Masthead of the on-screen slip: logo, branch name and contact block.
 * Falls back to the trading name when the branch record has not loaded.
 */
export function ReceiptHeader({ branch }: ReceiptHeaderProps) {
  const addressLines = branch?.address?.split('\n') ?? []

  return (
    <>
      <Box display="flex" justifyContent="center" mb={1}>
        <img
          src={logo}
          alt="Company Logo"
          style={{ height: '70px', maxWidth: '100%', objectFit: 'contain' }}
        />
      </Box>

      <Typography
        align="center"
        fontWeight={700}
        fontSize="13px"
        mb={0.5}
      >
        {branch?.name ?? FALLBACK_NAME}
      </Typography>

      <Typography
        align="center"
        fontSize="11px"
        color="text.primary"
      >
        {addressLines.map((line, i) => (
          <span key={i}>
            {line}
            <br />
          </span>
        ))}
        {branch?.email}
        <br />
        Tel: {branch?.phone}
        {/* TODO: Display TIN Number after EFRIS integration */}
      </Typography>
    </>
  )
}
