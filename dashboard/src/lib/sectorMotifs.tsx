import type { ReactElement } from 'react'

const SCISSORS = (
  <svg width="88" height="88" viewBox="0 0 88 88" fill="none">
    <circle cx="26" cy="62" r="9" stroke="currentColor" strokeWidth="3" />
    <circle cx="26" cy="26" r="9" stroke="currentColor" strokeWidth="3" />
    <path d="M33 32 68 62M33 56 68 26" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
)

const SCALES = (
  <svg width="88" height="88" viewBox="0 0 88 88" fill="none">
    <path d="M44 14v58M20 26h48" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    <path d="M12 30l8 20a8 8 0 0 0 16 0l-8-20M52 30l8 20a8 8 0 0 0 16 0l-8-20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M30 74h28" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
)

const SECTOR_MOTIFS: { match: RegExp; icon: ReactElement }[] = [
  { match: /kuaför|berber|kuafor/i, icon: SCISSORS },
  { match: /hukuk|avukat/i, icon: SCALES },
]

export function sectorMotif(templateName: string | null | undefined) {
  if (!templateName) return null
  const entry = SECTOR_MOTIFS.find((m) => m.match.test(templateName))
  return entry?.icon ?? null
}
