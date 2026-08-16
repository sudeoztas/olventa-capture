// Decorative identity colors, cycled by row position -- kept separate
// from the semantic score-badge colors so a lead's avatar tint never
// competes with their actual score as a status signal.
export const AVATAR_TINTS = ['tint-mint', 'tint-blue', 'tint-peach', 'tint-sage', 'tint-coral']

export function initials(name: string | null) {
  if (!name) return '—'
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '—'
}
