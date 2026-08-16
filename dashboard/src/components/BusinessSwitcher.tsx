import { useEffect, useRef, useState } from 'react'
import { useBusinessContext } from '../lib/BusinessContext'
import { supabase } from '../lib/supabaseClient'

type SectorTemplate = { id: string; name: string }

export function BusinessSwitcher() {
  const { businesses, selectedBusinessId, setSelectedBusinessId, selectedBusiness, createBusiness } =
    useBusinessContext()
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [templates, setTemplates] = useState<SectorTemplate[] | null>(null)
  const [newName, setNewName] = useState('')
  const [newTemplateId, setNewTemplateId] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
        setAdding(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  useEffect(() => {
    if (!adding || templates !== null) return
    supabase
      .from('sector_templates')
      .select('id, name')
      .then(({ data }) => setTemplates(data ?? []))
  }, [adding, templates])

  if (businesses === null) {
    return null
  }

  async function handleCreate() {
    if (!newName.trim()) return
    setSaving(true)
    setStatus(null)
    const error = await createBusiness(newName.trim(), newTemplateId || null)
    setSaving(false)
    if (error) {
      setStatus(error)
      return
    }
    setNewName('')
    setNewTemplateId('')
    setAdding(false)
    setOpen(false)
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
          {!adding ? (
            <>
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
              <div className="business-switcher-divider" />
              <button type="button" className="business-switcher-add" onClick={() => setAdding(true)}>
                + Yeni İşletme Ekle
              </button>
            </>
          ) : (
            <div className="business-switcher-form">
              <input
                autoFocus
                placeholder="İşletme adı"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <select value={newTemplateId} onChange={(e) => setNewTemplateId(e.target.value)}>
                <option value="">Şablon yok (varsayılan alanlar)</option>
                {templates?.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <div className="business-switcher-form-actions">
                <button type="button" className="business-switcher-cancel" onClick={() => setAdding(false)}>
                  Vazgeç
                </button>
                <button
                  type="button"
                  className="business-switcher-submit"
                  disabled={!newName.trim() || saving}
                  onClick={handleCreate}
                >
                  {saving ? 'Oluşturuluyor…' : 'Oluştur'}
                </button>
              </div>
              {status && <p className="business-switcher-status">{status}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
