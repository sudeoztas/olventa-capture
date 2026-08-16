import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { sectorMotif } from '../lib/sectorMotifs'

type FieldType = 'text' | 'textarea' | 'select'

type TemplateField = {
  key: string
  label: string
  type: FieldType
  required?: boolean
  options?: string[]
}

type TemplateBundle = {
  title: string
  submitLabel: string
  fields: TemplateField[]
}

type WidgetConfig = {
  title?: string
  submitLabel?: string
  fields?: TemplateField[]
  templateId?: string
  templateName?: string
}

type Widget = {
  id: string
  config: WidgetConfig
  businesses: { name: string }
}

type SectorTemplate = {
  id: string
  name: string
  fields: TemplateBundle
}

const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: 'Metin',
  textarea: 'Uzun metin',
  select: 'Seçenekli',
}

function slugify(label: string): string {
  const turkishMap: Record<string, string> = {
    ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u',
    Ç: 'c', Ğ: 'g', İ: 'i', Ö: 'o', Ş: 's', Ü: 'u',
  }
  const ascii = label
    .split('')
    .map((ch) => turkishMap[ch] ?? ch)
    .join('')
  return (
    ascii
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'alan'
  )
}

function uniqueKey(base: string, existing: string[]): string {
  if (!existing.includes(base)) return base
  let n = 2
  while (existing.includes(`${base}_${n}`)) n++
  return `${base}_${n}`
}

const PANEL_TINTS = ['tint-blue', 'tint-coral', 'tint-sage', 'tint-peach', 'tint-mint']

function WidgetEditor({ widget, templates, panelTint }: { widget: Widget; templates: SectorTemplate[]; panelTint: string }) {
  const [fields, setFields] = useState<TemplateField[]>(widget.config.fields ?? [])
  const [templateId, setTemplateId] = useState(widget.config.templateId ?? '')
  const [status, setStatus] = useState<string | null>(null)

  const [newLabel, setNewLabel] = useState('')
  const [newType, setNewType] = useState<FieldType>('text')
  const [newOptions, setNewOptions] = useState('')

  async function applyTemplate() {
    const template = templates.find((t) => t.id === templateId)
    if (!template) return

    const newConfig: WidgetConfig = {
      ...template.fields,
      templateId: template.id,
      templateName: template.name,
    }

    const { error } = await supabase.from('widgets').update({ config: newConfig }).eq('id', widget.id)

    if (error) {
      setStatus('Şablon uygulanamadı.')
      return
    }

    setFields(template.fields.fields)
    setStatus('Şablon uygulandı.')
  }

  async function saveFields() {
    const newConfig: WidgetConfig = {
      ...widget.config,
      fields,
    }

    const { error } = await supabase.from('widgets').update({ config: newConfig }).eq('id', widget.id)
    setStatus(error ? 'Kaydedilemedi, tekrar dene.' : 'Kaydedildi.')
  }

  const [optionsDraft, setOptionsDraft] = useState<Record<string, string>>({})

  function updateFieldLabel(key: string, label: string) {
    setFields((current) => current.map((f) => (f.key === key ? { ...f, label } : f)))
  }

  function optionsValue(field: TemplateField) {
    return optionsDraft[field.key] ?? (field.options ?? []).join(', ')
  }

  function updateOptionsDraft(key: string, text: string) {
    setOptionsDraft((current) => ({ ...current, [key]: text }))
  }

  function commitOptions(key: string) {
    const text = optionsDraft[key]
    if (text === undefined) return
    const options = text.split(',').map((o) => o.trim()).filter(Boolean)
    setFields((current) => current.map((f) => (f.key === key ? { ...f, options } : f)))
  }

  function removeField(key: string) {
    setFields((current) => current.filter((f) => f.key !== key))
  }

  function addField() {
    if (!newLabel.trim()) return

    const key = uniqueKey(
      slugify(newLabel),
      fields.map((f) => f.key),
    )

    const field: TemplateField = {
      key,
      label: newLabel.trim(),
      type: newType,
      ...(newType === 'select'
        ? { options: newOptions.split(',').map((o) => o.trim()).filter(Boolean) }
        : {}),
    }

    setFields((current) => [...current, field])
    setNewLabel('')
    setNewType('text')
    setNewOptions('')
  }

  const motif = sectorMotif(widget.config.templateName)

  return (
    <div className={`panel widget-template-editor ${panelTint}`}>
      {motif && <div className="panel-motif">{motif}</div>}
      <h3>{widget.businesses.name}</h3>
      <p className="template-current">
        Şu anki şablon: {widget.config.templateName ?? 'yok (varsayılan alanlar)'}
      </p>

      <div className="template-picker">
        <select value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
          <option value="">Şablon seç…</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button type="button" onClick={applyTemplate} disabled={!templateId}>
          Şablonu uygula
        </button>
      </div>

      <div className="field-editor">
        {fields.length === 0 ? (
          <p>Henüz alan tanımlanmadı.</p>
        ) : (
          <ul className="field-editor-list">
            {fields.map((field) => (
              <li key={field.key}>
                <div className="field-editor-row">
                  <input
                    className="field-label-input"
                    value={field.label}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => updateFieldLabel(field.key, e.target.value)}
                  />
                  <span className="field-type-badge">{FIELD_TYPE_LABELS[field.type]}</span>
                  <button type="button" onClick={() => removeField(field.key)}>
                    Sil
                  </button>
                </div>
                {field.type === 'select' && (
                  <input
                    className="field-options-input"
                    placeholder="Seçenekler (virgülle ayır)"
                    value={optionsValue(field)}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => updateOptionsDraft(field.key, e.target.value)}
                    onBlur={() => commitOptions(field.key)}
                  />
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="add-field-form">
          <input
            placeholder="Yeni alan adı"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
          />
          <select value={newType} onChange={(e) => setNewType(e.target.value as FieldType)}>
            <option value="text">Metin</option>
            <option value="textarea">Uzun metin</option>
            <option value="select">Seçenekli</option>
          </select>
          {newType === 'select' && (
            <input
              placeholder="Seçenekler (virgülle ayır)"
              value={newOptions}
              onChange={(e) => setNewOptions(e.target.value)}
            />
          )}
          <button type="button" onClick={addField} disabled={!newLabel.trim()}>
            Alan ekle
          </button>
        </div>

        <button type="button" className="save-fields-button" onClick={saveFields}>
          Değişiklikleri kaydet
        </button>

        {status && <p className="template-status">{status}</p>}
      </div>
    </div>
  )
}

export function WidgetTemplateEditor() {
  const [widgets, setWidgets] = useState<Widget[] | null>(null)
  const [templates, setTemplates] = useState<SectorTemplate[] | null>(null)

  useEffect(() => {
    // widgets is publicly readable (the embed needs it with no session),
    // so RLS alone doesn't scope this to the signed-in owner. The
    // businesses!inner join does: it drops any widget whose business row
    // isn't visible under businesses RLS, instead of returning it with a
    // null business.
    supabase
      .from('widgets')
      .select('id, config, businesses!inner(name)')
      .then(({ data }) => {
        setWidgets((data as unknown as Widget[] | null) ?? [])
      })

    // sector_templates is publicly readable — same for every business.
    supabase
      .from('sector_templates')
      .select('id, name, fields')
      .then(({ data }) => {
        setTemplates((data as unknown as SectorTemplate[] | null) ?? [])
      })
  }, [])

  if (widgets === null || templates === null || widgets.length === 0) {
    return null
  }

  return (
    <section className="widget-template-editor-section">
      {widgets.map((widget, i) => (
        <WidgetEditor key={widget.id} widget={widget} templates={templates} panelTint={PANEL_TINTS[i % PANEL_TINTS.length]} />
      ))}
    </section>
  )
}
