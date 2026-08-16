import type { ReactElement } from 'react'

// Kuaför: scissors + comb.
const KUAFOR = (
  <svg width="96" height="88" viewBox="0 0 96 88" fill="none">
    <circle cx="26" cy="62" r="9" stroke="currentColor" strokeWidth="3" />
    <circle cx="26" cy="26" r="9" stroke="currentColor" strokeWidth="3" />
    <path d="M33 32 68 62M33 56 68 26" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    <path
      d="M60 70h30M62 70v10M68 70v10M74 70v10M80 70v10M86 70v10"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
)

// Hukuk: scales of justice + a book.
const HUKUK = (
  <svg width="104" height="88" viewBox="0 0 104 88" fill="none">
    <path d="M40 10v58M16 22h48" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    <path d="M8 26l8 20a8 8 0 0 0 16 0l-8-20M48 26l8 20a8 8 0 0 0 16 0l-8-20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M26 70h28" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    <path
      d="M66 46h30v30a26 26 0 0 0-15-4 26 26 0 0 0-15 4Z M81 46v30"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const SECTOR_MOTIFS: { match: RegExp; icon: ReactElement }[] = [
  { match: /kuaför|berber|kuafor/i, icon: KUAFOR },
  { match: /hukuk|avukat/i, icon: HUKUK },
]

export function sectorMotif(templateName: string | null | undefined) {
  if (!templateName) return null
  const entry = SECTOR_MOTIFS.find((m) => m.match.test(templateName))
  return entry?.icon ?? null
}
