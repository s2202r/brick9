'use client'
import type { ReactNode } from 'react'
import { ActionForm } from '@/components/forms/action-form'
import { queueLead } from '@/lib/client/phone-store'
import { isNetworkError } from '@/lib/domain/offline'
import { useT } from '@/lib/i18n/client'
import { registerLead } from '@/lib/server/leads'

const text = (form: FormData, name: string) => String(form.get(name) ?? '').trim()

/** The lead form. Without a network the lead waits on the phone, and the form says plainly that it is not registered yet. */
export function LeadForm({ member, away, children }: { member: string; away?: boolean; children: ReactNode }) {
  const t = useT()
  const keep = (form: FormData) => {
    const [name, phone, interest] = [text(form, 'name'), text(form, 'phone'), text(form, 'interest')]
    if (!name || phone.replace(/\D/g, '').length < 10) return { ok: false, message: t('login.badPhone') }
    const place = document.querySelector<HTMLOptionElement>(`option[value="${CSS.escape(interest)}"]`)?.textContent ?? ''
    const kept = queueLead(member, { name, phone, interest, place, source: text(form, 'source') || 'phone', note: text(form, 'note') })
    return kept ? { ok: true, message: t('away.kept') } : { ok: false, message: t('away.noRoom') }
  }
  return (
    <ActionForm className="space-y-5" resetOnSuccess action={async (before, form) => {
      // On the saved page every lead goes through the list, which sends it at once if there is a network.
      if (away || !navigator.onLine) return keep(form)
      try {
        return await registerLead(before, form)
      } catch (error) {
        if (isNetworkError(error)) return keep(form)
        throw error
      }
    }}>{children}</ActionForm>
  )
}
