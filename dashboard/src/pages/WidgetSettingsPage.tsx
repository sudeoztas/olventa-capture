import { WidgetsList } from '../components/WidgetsList'
import { WidgetTemplateEditor } from '../components/WidgetTemplateEditor'

export function WidgetSettingsPage() {
  return (
    <>
      <div className="page-head">
        <span className="eyebrow">Widget Ayarları</span>
        <h1>Widget'larım</h1>
      </div>
      <WidgetsList />
      <WidgetTemplateEditor />
    </>
  )
}
