import { CheckField, Field } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { PageTitle } from '@/components/ui/states'
import { saveWhatsapp } from '@/lib/server/admin'
import { adminDb } from '@/lib/server/admin-reads'
import { webPush } from '@/lib/server/env'
import { whatsappApp } from '@/lib/server/integrations'
import { getT, pageTitle } from '@/lib/server/lang'

export const generateMetadata = pageTitle('admin.messages')

export default async function AdminMessages() {
  const t = await getT()
  const db = await adminDb()
  const whatsapp = await whatsappApp()
  const [tenants, numbers] = await Promise.all([db.from('tenants').select('id, name').order('name'), db.from('tenant_whatsapp').select('tenant_id, phone_number_id, display_phone, is_active')])
  if (tenants.error ?? numbers.error) throw new Error((tenants.error ?? numbers.error)!.message)
  return (
    <>
      <PageTitle title={t('admin.messages')} help={t('admin.messagesHelp')} />
      <ul className="mb-6 flex flex-wrap gap-2">
        <li><Chip tone={whatsapp ? 'success' : 'warning'}>{t(whatsapp ? 'admin.whatsappOn' : 'admin.whatsappOff')}</Chip></li>
        <li><Chip tone={webPush() ? 'success' : 'warning'}>{t(webPush() ? 'admin.pushOn' : 'admin.pushOff')}</Chip></li>
      </ul>
      <ul className="panel">
        {tenants.data!.map((tenant) => {
          const n = numbers.data!.find((x) => x.tenant_id === tenant.id)
          return (
            <li key={tenant.id} className="flex items-center justify-between gap-4 py-3">
              <span className="leading-snug"><span className="block text-lg font-semibold">{tenant.name}</span><span className="tnum text-ink-soft">{n ? n.display_phone : t('admin.noNumber')}{n && !n.is_active && ` · ${t('admin.numberOff')}`}</span></span>
              <FormSheet title={tenant.name} trigger={<Button variant="secondary" size="sm" aria-label={`${t('common.edit')}: ${tenant.name}`}>{t('common.edit')}</Button>} action={saveWhatsapp} submit={t('common.save')}>
                <input type="hidden" name="tenant" value={tenant.id} />
                <Field label={t('admin.fromId')} name="from" inputMode="numeric" pattern="\d{5,30}" required defaultValue={n?.phone_number_id} hint={t('admin.fromIdHelp')} />
                <Field label={t('admin.fromPhone')} name="phone" type="tel" required defaultValue={n?.display_phone} />
                <CheckField name="active" label={t('admin.numberOn')} defaultChecked={n?.is_active ?? true} />
              </FormSheet>
            </li>
          )
        })}
      </ul>
    </>
  )
}
