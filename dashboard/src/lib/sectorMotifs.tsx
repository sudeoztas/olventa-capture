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

// Small single-element fragments for scattering multiple copies around
// the sidebar (brand mark, nav rows, avatar), instead of one big motif.
const SCISSORS_FRAG = (
  <svg width="30" height="30" viewBox="0 0 30 30" fill="none">
    <circle cx="8" cy="21" r="4" stroke="currentColor" strokeWidth="2.4" />
    <circle cx="8" cy="9" r="4" stroke="currentColor" strokeWidth="2.4" />
    <path d="M11.5 11.5 26 26M11.5 18.5 26 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
  </svg>
)
const COMB_FRAG = (
  <svg width="34" height="30" viewBox="0 0 34 30" fill="none">
    <path
      d="M2 22h30M4 22v6M9 22v6M14 22v6M19 22v6M24 22v6M29 22v6"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
  </svg>
)
const CIRCLES_FRAG = (
  <svg width="26" height="20" viewBox="0 0 26 20" fill="none">
    <circle cx="7" cy="13" r="6" stroke="currentColor" strokeWidth="2.2" />
    <circle cx="18" cy="7" r="6" stroke="currentColor" strokeWidth="2.2" />
  </svg>
)

const SCALES_FRAG = (
  <svg width="30" height="30" viewBox="0 0 30 30" fill="none">
    <path d="M15 3v22M5 8h20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    <path
      d="M1 10l4 8a4.5 4.5 0 0 0 8 0l-4-8M17 10l4 8a4.5 4.5 0 0 0 8 0l-4-8"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
const BOOK_FRAG = (
  <svg width="30" height="26" viewBox="0 0 30 26" fill="none">
    <path
      d="M2 4c4-2 9-2 13 0v18c-4-2-9-2-13 0ZM28 4c-4-2-9-2-13 0v18c4-2 9-2 13 0Z"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)
const COLUMN_FRAG = (
  <svg width="24" height="30" viewBox="0 0 24 30" fill="none">
    <path
      d="M2 4h20M4 4v20M9 4v20M14 4v20M19 4v20M1 28h22"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
)

const SECTOR_FRAGMENTS: { match: RegExp; icons: ReactElement[] }[] = [
  { match: /kuaför|berber|kuafor/i, icons: [SCISSORS_FRAG, COMB_FRAG, CIRCLES_FRAG] },
  { match: /hukuk|avukat/i, icons: [SCALES_FRAG, BOOK_FRAG, COLUMN_FRAG] },
]

export function sectorMotifFragments(templateName: string | null | undefined): ReactElement[] {
  if (!templateName) return []
  const entry = SECTOR_FRAGMENTS.find((m) => m.match.test(templateName))
  return entry?.icons ?? []
}
