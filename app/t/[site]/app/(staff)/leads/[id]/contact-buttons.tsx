'use client'
import { MessageCircle, Phone } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { useT } from '@/lib/i18n/client'
import { contactLead } from '@/lib/server/leads'

export function ContactButtons({ lead, quiet }: { lead: string; quiet?: boolean }) {
  const t = useT()
  const [pending, start] = useTransition()
  const [error, setError] = useState('')
  const go = (how: 'call' | 'whatsapp') => start(async () => {
    const result = await contactLead(lead, how).catch(() => ({ error: t('error.unexpected') }))
    if ('error' in result) return setError(result.error)
    setError('')
    window.location.href = result.href
  })
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <Button size={quiet ? undefined : 'lg'} variant={quiet ? 'secondary' : 'primary'} aria-disabled={pending} onClick={() => !pending && go('call')}><Phone />{t('leads.call')}</Button>
        <Button size={quiet ? undefined : 'lg'} variant="secondary" aria-disabled={pending} onClick={() => !pending && go('whatsapp')}><MessageCircle />WhatsApp</Button>
      </div>
      <p role="alert" className="font-medium text-danger">{error}</p>
    </div>
  )
}
