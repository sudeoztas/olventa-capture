import { useEffect, useRef, useState } from 'react'
import { useBusinessContext } from '../lib/BusinessContext'
import { supabase } from '../lib/supabaseClient'

type SectorTemplate = { id: string; name: string }

export function BusinessSwitcher() {
  const { businesses, selectedBusinessId, setSelectedBusinessId, selectedBusiness, createBusiness, deleteBusiness } =
    useBusinessContext()
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)
  const [templates, setTemplates] = useState<SectorTemplate[] | null>(null)
  const [newName, setNewName] = useState('')
  const [newTemplateId, setNewTemplateId] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false)
        setAdding(false)
        setConfirmDeleteId(null)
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

  async function handleDelete(businessId: string) {
    setDeleting(true)
    const error = await deleteBusiness(businessId)
    setDeleting(false)
    setConfirmDeleteId(null)
    if (error) setStatus(error)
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
              {businesses.map((b) =>
                confirmDeleteId === b.id ? (
                  <div key={b.id} className="business-switcher-confirm">
                    <span>"{b.name}" silinsin mi? Tüm talepleri ve randevuları da silinir.</span>
                    <div className="business-switcher-confirm-actions">
                      <button type="button" className="business-switcher-cancel" onClick={() => setConfirmDeleteId(null)}>
                        Vazgeç
                      </button>
                      <button
                        type="button"
                        className="business-switcher-delete-confirm"
                        disabled={deleting}
                        onClick={() => handleDelete(b.id)}
                      >
                        {deleting ? 'Siliniyor…' : 'Sil'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div key={b.id} className="business-switcher-row">
                    <button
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
                    <button
                      type="button"
                      className="business-switcher-delete"
                      title="İşletmeyi sil"
                      onClick={() => setConfirmDeleteId(b.id)}
                    >
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <path
                          d="M2.5 3.5h9M5.5 3.5V2a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v1.5M3.5 3.5v8a1 1 0 0 0 1 1h5a1 1 0 0 0 1-1v-8M5.7 6.2v3.6M8.3 6.2v3.6"
                          stroke="currentColor"
                          strokeWidth="1.3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </div>
                ),
              )}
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
