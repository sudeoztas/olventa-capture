import { useEffect, useRef, useState } from 'react'
import { useBusinessContext } from '../lib/BusinessContext'

export function BusinessSwitcher() {
  const { businesses, selectedBusinessId, setSelectedBusinessId, selectedBusiness } = useBusinessContext()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  if (!businesses || businesses.length === 0) {
    return null
  }

  const initials = (selectedBusiness?.name ?? 'Tüm İşletmeler').slice(0, 2).toUpperCase()

  return (
    <div className="business-switcher" ref={rootRef}>
      <button type="button" className="business-pill" onClick={() => setOpen((o) => !o)}>
        <span className="avatar-chip">{initials}</span>
        {selectedBusiness ? selectedBusiness.name : 'Tüm İşletmeler'}
        <span className="business-pill-caret">▾</span>
      </button>
      {open && (
        <div className="business-switcher-menu">
          <button
            type="button"
            className={'business-switcher-item' + (selectedBusinessId === null ? ' active' : '')}
            onClick={() => {
              setSelectedBusinessId(null)
              setOpen(false)
            }}
          >
            Tüm İşletmeler
          </button>
          {businesses.map((b) => (
            <button
              key={b.id}
              type="button"
              className={'business-switcher-item' + (selectedBusinessId === b.id ? ' active' : '')}
              onClick={() => {
                setSelectedBusinessId(b.id)
                setOpen(false)
              }}
            >
              {b.name}
              {b.templateName && <span className="business-switcher-sector">{b.templateName}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
