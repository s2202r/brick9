import { ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { z } from 'zod'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Sheet } from '@/components/ui/sheet'
import { EmptyState, PageTitle } from '@/components/ui/states'
import { getT, pageTitle } from '@/lib/server/lang'
import { createLocation } from '@/lib/server/admin'
import { adminDb } from '@/lib/server/admin-reads'

export const generateMetadata = pageTitle('admin.locations')

const CHILD = { country: 'state', state: 'district', district: 'city', city: 'area' } as const

export default async function Locations({ searchParams }: { searchParams: Promise<{ parent?: string }> }) {
  const t = await getT()
  const db = await adminDb()
  const wanted = (await searchParams).parent
  const parentId = wanted === undefined ? null : z.uuid().safeParse(wanted).data
  if (parentId === undefined) notFound()

  const query = db.from('locations').select('id, level, name_en, name_hi, slug, is_active, approval, parent_id')
  const { data: here, error } = await (parentId ? query.eq('id', parentId) : query.eq('level', 'country').order('sort_order').limit(1)).maybeSingle()
  if (error) throw new Error(error.message)
  if (!here || here.level === 'area') notFound()

  const trail: { id: string; name_en: string }[] = []
  for (let up = here.parent_id; up; ) {
    const { data } = await db.from('locations').select('id, name_en, parent_id').eq('id', up).single()
    if (!data) break
    trail.unshift(data)
    up = data.parent_id
  }
  const { data: rows, error: rowsError } = await db.from('locations').select('id, name_en, name_hi, slug, is_active, approval').eq('parent_id', here.id).neq('approval', 'merged').order('sort_order').order('name_en')
  if (rowsError) throw new Error(rowsError.message)
  const child = CHILD[here.level]

  const add = (
    <Sheet title={t(`admin.add.${child}`)} trigger={<Button>{t(`admin.add.${child}`)}</Button>}>
      <ActionForm action={createLocation} resetOnSuccess className="space-y-4">
        <input type="hidden" name="parent_id" value={here.id} />
        <input type="hidden" name="level" value={child} />
        <Field label={t('areas.nameEn')} name="name_en" required maxLength={100} />
        <Field label={t('areas.nameHi')} name="name_hi" maxLength={100} lang="hi" />
        <SubmitButton block size="lg">{t('common.add')}</SubmitButton>
      </ActionForm>
    </Sheet>
  )
  return (
    <>
      <nav aria-label={t('admin.path')} className="mb-2 flex flex-wrap items-center gap-1 text-base">
        {trail.map((p) => <span key={p.id} className="flex items-center gap-1"><Link className="inline-flex min-h-11 items-center text-accent-text" href={`/admin/locations?parent=${p.id}`}>{p.name_en}</Link><ChevronRight className="size-4" /></span>)}
        <span className="font-medium">{here.name_en}</span>
      </nav>
      <PageTitle title={here.name_en} help={t(`admin.level.${here.level}`)} action={<span className="flex flex-wrap gap-2"><Button asChild variant="secondary"><Link href="/admin/locations/import">{t('admin.import')}</Link></Button>{add}</span>} />
      {rows.length === 0 && <EmptyState title={t('admin.noChildren')} help={t('admin.noChildrenHelp')} />}
      <ul className="divide-y divide-line border-line">
        {rows.map((l) => (
          <li key={l.id} className="flex items-center gap-3 py-2">
            <Link href={child === 'area' ? `/admin/locations/${l.id}` : `/admin/locations?parent=${l.id}`} className="flex min-h-14 min-w-0 flex-1 flex-col justify-center leading-snug">
              <span className="flex flex-wrap items-center gap-2 font-semibold">{l.name_en}{l.name_hi && <span lang="hi" className="font-normal text-ink-soft">{l.name_hi}</span>}
                {!l.is_active && <Chip tone="danger">{t('areas.off')}</Chip>}{l.approval === 'pending' && <Chip tone="warning">{t('areas.pending')}</Chip>}</span>
              <span className="text-base text-ink-soft">/{l.slug}</span>
            </Link>
            <Button asChild variant="secondary" size="sm"><Link href={`/admin/locations/${l.id}`} aria-label={`${t('common.edit')}: ${l.name_en}`}>{t('common.edit')}</Link></Button>
          </li>
        ))}
      </ul>
    </>
  )
}
