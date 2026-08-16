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
}

const BusinessContext = createContext<BusinessContextValue | null>(null)

type WidgetRow = {
  id: string
  config: { templateName?: string } | null
  businesses: { id: string; name: string }
}

export function BusinessProvider({ children }: { children: ReactNode }) {
  const [businesses, setBusinesses] = useState<BusinessOption[] | null>(null)
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(null)

  useEffect(() => {
    // widgets is publicly readable (the embed needs it with no session), so
    // RLS alone doesn't scope this to the signed-in owner — the
    // businesses!inner join does, same pattern as WidgetsList/WidgetTemplateEditor.
    supabase
      .from('widgets')
      .select('id, config, businesses!inner(id, name)')
      .then(({ data }) => {
        const rows = (data as unknown as WidgetRow[] | null) ?? []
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
        setBusinesses([...byBusiness.values()])
      })
  }, [])

  const selectedBusiness = businesses?.find((b) => b.id === selectedBusinessId) ?? null

  return (
    <BusinessContext.Provider value={{ businesses, selectedBusinessId, setSelectedBusinessId, selectedBusiness }}>
      {children}
    </BusinessContext.Provider>
  )
}

export function useBusinessContext() {
  const ctx = useContext(BusinessContext)
  if (!ctx) throw new Error('useBusinessContext must be used inside a BusinessProvider')
  return ctx
}
