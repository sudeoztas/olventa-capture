import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from './supabaseClient'

export type BusinessOption = {
  id: string
  name: string
  templateName: string | null
  widgetIds: string[]
}

type BusinessContextValue = {
  businesses: BusinessOption[] | null
  selectedBusinessId: string | null
  setSelectedBusinessId: (id: string | null) => void
  selectedBusiness: BusinessOption | null
  createBusiness: (name: string, templateId: string | null) => Promise<string | null>
  deleteBusiness: (businessId: string) => Promise<string | null>
}

const BusinessContext = createContext<BusinessContextValue | null>(null)

type WidgetRow = {
  id: string
  config: { templateName?: string } | null
  businesses: { id: string; name: string }
}

function groupByBusiness(rows: WidgetRow[]): BusinessOption[] {
  const byBusiness = new Map<string, BusinessOption>()
  for (const row of rows) {
    const existing = byBusiness.get(row.businesses.id)
    if (existing) {
      existing.widgetIds.push(row.id)
    } else {
      byBusiness.set(row.businesses.id, {
        id: row.businesses.id,
        name: row.businesses.name,
        templateName: row.config?.templateName ?? null,
        widgetIds: [row.id],
      })
    }
  }
  return [...byBusiness.values()]
}

export function BusinessProvider({ children }: { children: ReactNode }) {
  const [businesses, setBusinesses] = useState<BusinessOption[] | null>(null)
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null)

  async function fetchBusinesses() {
    // widgets is publicly readable (the embed needs it with no session), so
    // RLS alone doesn't scope this to the signed-in owner — the
    // businesses!inner join does, same pattern as WidgetsList/WidgetTemplateEditor.
    const { data } = await supabase.from('widgets').select('id, config, businesses!inner(id, name)')
    setBusinesses(groupByBusiness((data as unknown as WidgetRow[] | null) ?? []))
  }

  useEffect(() => {
    fetchBusinesses()
  }, [])

  async function createBusiness(name: string, templateId: string | null) {
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || !userData.user) return 'Oturum bulunamadı.'

    const { data: business, error: businessError } = await supabase
      .from('businesses')
      .insert({ name, owner_user_id: userData.user.id })
      .select('id')
      .single()
    if (businessError || !business) return 'İşletme oluşturulamadı.'

    let config: Record<string, unknown> = {}
    if (templateId) {
      const { data: template } = await supabase
        .from('sector_templates')
        .select('id, name, fields')
        .eq('id', templateId)
        .single()
      if (template) {
        config = { ...(template.fields as Record<string, unknown>), templateId: template.id, templateName: template.name }
      }
    }

    const { error: widgetError } = await supabase.from('widgets').insert({ business_id: business.id, config })
    if (widgetError) return 'Widget oluşturulamadı.'

    await fetchBusinesses()
    setSelectedBusinessId(business.id)
    return null
  }

  async function deleteBusiness(businessId: string) {
    // cascades to that business's widgets, and from there to its leads/appointments.
    const { error } = await supabase.from('businesses').delete().eq('id', businessId)
    if (error) return 'İşletme silinemedi.'

    if (selectedBusinessId === businessId) {
      setSelectedBusinessId(null)
    }
    await fetchBusinesses()
    return null
  }

  const selectedBusiness = businesses?.find((b) => b.id === selectedBusinessId) ?? null

  return (
    <BusinessContext.Provider
      value={{ businesses, selectedBusinessId, setSelectedBusinessId, selectedBusiness, createBusiness, deleteBusiness }}
    >
      {children}
    </BusinessContext.Provider>
  )
}

export function useBusinessContext() {
  const ctx = useContext(BusinessContext)
  if (!ctx) throw new Error('useBusinessContext must be used inside a BusinessProvider')
  return ctx
}
