'use client'
import { MessageCircle } from 'lucide-react'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/lib/i18n/client'
import { createInvite } from '@/lib/server/team'

type Ready = { link: string; whatsapp: string }

export function InviteForm({ ways }: { ways: { first: 'phone' | 'email'; both: boolean } }) {
  const t = useT()
  const [way, setWay] = useState(ways.first)
  const [ready, setReady] = useState<Ready | null>(null)
  const [open, setOpen] = useState(false)
  const show = useCallback((state: { data?: unknown }) => setReady(state.data as Ready), [])
  return (
    <Sheet title={t('team.invite')} trigger={<Button>{t('team.invite')}</Button>} open={open} onOpenChange={(o) => { setOpen(o); if (o) setReady(null) }}>
      {ready ? (
        <div className="space-y-4">
          <p className="font-medium text-success" role="status">{t('team.inviteReady')}</p>
          <p className="text-ink-soft">{t('team.inviteOnce')}</p>
          <Field label={t('team.link')} readOnly value={ready.link} onFocus={(e) => e.currentTarget.select()} />
          <Button asChild block size="lg"><a href={ready.whatsapp} target="_blank" rel="noreferrer"><MessageCircle />{t('team.sendWhatsapp')}</a></Button>
        </div>
      ) : (
        <ActionForm action={createInvite} onDone={show} className="space-y-4">
          <Field label={t('team.name')} name="name" required maxLength={80} autoComplete="off" />
          {ways.both && (
            <SelectField label={t('team.loginBy')} value={way} onChange={(e) => setWay(e.target.value as 'phone' | 'email')}><option value="phone">{t('login.phone')}</option><option value="email">{t('login.email')}</option></SelectField>
          )}
          {way === 'email' ? <Field key="email" label={t('login.email')} name="email" type="email" required maxLength={254} autoComplete="off" /> : <Field key="phone" label={t('login.phone')} name="phone" type="tel" inputMode="tel" required autoComplete="off" />}
          <SelectField label={t('team.role')} name="role" defaultValue="agent">
            <option value="agent">{t('role.agent')}</option>
            <option value="manager">{t('role.manager')}</option>
          </SelectField>
          <SubmitButton block size="lg">{t('team.makeLink')}</SubmitButton>
        </ActionForm>
      )}
    </Sheet>
  )
}
