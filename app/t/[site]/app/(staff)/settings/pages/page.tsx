import Link from 'next/link'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, TextField } from '@/components/forms/field'
import { FormSheet } from '@/components/forms/form-sheet'
import { Button } from '@/components/ui/button'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { pageIsOpen, SITE_PAGES } from '@/lib/domain/pages'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { addItem, removeItem, savePages } from '@/lib/server/site-pages'

export const generateMetadata = pageTitle('nav.pages')

export default async function Pages({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const [settings, items, projects, services, trades] = await Promise.all([
    staff.db.from('tenant_settings').select('site_pages, about').eq('tenant_id', site.tenantId).single(),
    staff.db.from('site_items').select('id, kind, title, place, body').eq('tenant_id', site.tenantId).order('created_at', { ascending: false }),
    staff.db.from('plots').select('id', { count: 'exact', head: true }).eq('tenant_id', site.tenantId).eq('property_type', 'project').eq('status', 'published'),
    staff.db.from('care_services').select('id').eq('tenant_id', site.tenantId).eq('is_active', true).limit(1),
    siteInfo(site.tenantId),
  ])
  const failed = settings.error ?? items.error ?? projects.error ?? services.error
  if (failed) throw new Error(failed.message)
  const of = (kind: string) => items.data!.filter((i) => i.kind === kind)
  const info = { pages: [...SITE_PAGES], about: settings.data!.about, testimonials: of('testimonial'), jobs: of('job'), services: services.data!, trades: trades.trades, works: trades.works, sells: site.sells }
  return (
    <>
      <PageTitle title={t('nav.pages')} help={t('pages.help')} />
      <ActionForm action={savePages} className="card rounded-xl p-5">
        <ul className="mb-5 divide-y divide-line">
          {SITE_PAGES.filter((p) => pageIsOpen(p, { ...info, about: 'x', testimonials: [1], jobs: [1], services: [1], trades: [1], works: [1] }, true)).map((p) => (
            <li key={p} className="py-1.5">
              <CheckField name="pages" value={p} defaultChecked={settings.data!.site_pages.includes(p)} label={t(`pages.${p}`)} />
              {!pageIsOpen(p, info, (projects.count ?? 0) > 0) && <p className="pb-2 pl-9 text-ink-soft">{t(`pages.empty.${p as 'about'}`)}{p === 'about' && <> <Link href="/app/settings/public-page" className="font-medium text-accent-text underline underline-offset-4">{t('nav.website')}</Link></>}</p>}
            </li>
          ))}
        </ul>
        {/* A page this business cannot have keeps its setting for the day it can. */}
        {!site.sells && SITE_PAGES.filter((p) => settings.data!.site_pages.includes(p) && !pageIsOpen(p, { ...info, about: 'x', testimonials: [1], jobs: [1], services: [1], trades: [1], works: [1] }, true)).map((p) => <input key={p} type="hidden" name="pages" value={p} />)}
        <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
      </ActionForm>
      {(['testimonial', 'job'] as const).map((kind) => (
        <section key={kind} className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold">{t(kind === 'job' ? 'pages.jobs' : 'pages.testimonials')}</h2>
            <FormSheet title={t(`pages.add.${kind}`)} trigger={<Button variant="secondary">{t(`pages.add.${kind}`)}</Button>} action={addItem} submit={t('common.save')}>
              <input type="hidden" name="kind" value={kind} />
              <Field label={t(`pages.title.${kind}`)} name="title" required minLength={2} maxLength={80} />
              <Field label={t('pages.place')} name="place" maxLength={80} />
              <TextField label={t(`pages.body.${kind}`)} name="body" required minLength={3} maxLength={1000} rows={5} />
              {kind === 'testimonial' && <CheckField name="real" required label={t('pages.real')} />}
            </FormSheet>
          </div>
          {of(kind).length === 0 ? <p className="mt-2 text-ink-soft">{t(`pages.none.${kind}`)}</p> : (
            <ul className="mt-3 panel">
              {of(kind).map((i) => (
                <li key={i.id} className="flex items-start gap-3 py-3">
                  <div className="min-w-0 flex-1 leading-snug"><p className="font-semibold">{i.title}{i.place && <span className="font-normal text-ink-soft"> · {i.place}</span>}</p><p className="mt-1 line-clamp-3 whitespace-pre-line text-ink-soft">{i.body}</p></div>
                  <ActionForm action={removeItem} confirm={t('pages.removeConfirm')}><input type="hidden" name="id" value={i.id} /><SubmitButton size="sm" variant="secondary" aria-label={`${t('common.remove')}: ${i.title}`}>{t('common.remove')}</SubmitButton></ActionForm>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  )
}
