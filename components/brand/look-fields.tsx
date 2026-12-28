import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field } from '@/components/forms/field'
import { FileField } from '@/components/forms/file-field'
import type { ActionState } from '@/lib/server/result'
import { MAX_SLIDES, pictureName } from '@/lib/domain/slides'
import { getT } from '@/lib/server/lang'

type Action = (state: ActionState, form: FormData) => Promise<ActionState>
const PICTURES = 'image/png,image/jpeg,image/webp'

/** Logo, the line under it and the tab icon, inside a form. "icon" is the address of the uploaded icon, if there is one. */
export async function MarkFields({ logo, icon, tagline, showName }: { logo: string | null; icon: string | null; tagline: string; showName: boolean }) {
  const t = await getT()
  return (
    <>
      {logo && <div className="card flex items-center gap-4 p-4"><img src={logo} alt={t('look.logo')} className="h-14 w-auto max-w-40 object-contain" /><CheckField name="noLogo" label={t('look.noLogo')} /></div>}
      <FileField label={t('look.logo')} name="logo" accept={PICTURES} />
      <div><CheckField name="showName" defaultChecked={showName} label={t('look.showName')} /><p className="text-ink-soft">{t('look.showNameHelp')}</p></div>
      <Field label={t('look.tagline')} name="tagline" maxLength={60} defaultValue={tagline} hint={t('look.taglineHelp')} />
      {icon && <div className="card flex items-center gap-4 p-4"><img src={icon} alt={t('look.icon')} className="size-14 rounded-md object-contain" /><CheckField name="noIcon" label={t('look.noIcon')} /></div>}
      <FileField label={t('look.icon')} name="icon" accept={PICTURES} hint={t('look.iconHelp')} />
    </>
  )
}

/** The home page photos, in the order they are shown. */
export async function SlidesEditor({ paths, version, add, change }: { paths: string[]; version: number; add: Action; change: Action }) {
  const t = await getT()
  return (
    <section className="card mt-8 p-5">
      <h2 className="text-xl font-bold">{t('look.slides')}</h2>
      <p className="mt-1 text-ink-soft">{t('look.slidesHelp', { n: MAX_SLIDES })}</p>
      {paths.length > 0 && (
        <ol className="mt-4 grid gap-4 sm:grid-cols-2">
          {paths.map((path, i) => {
            const slide = <input type="hidden" name="slide" value={pictureName(path)} />
            return (
              <li key={path}>
                <img src={`/media/hero-${i + 1}/480?v=${version}`} alt={t('look.slide', { n: i + 1 })} className="aspect-video w-full rounded-md object-cover" />
                <div className="flex flex-wrap items-center justify-between gap-x-3">
                  {i === 0 ? <p className="text-ink-soft">{t('look.slideFirst')}</p> : <ActionForm action={change}>{slide}<input type="hidden" name="change" value="first" /><SubmitButton variant="quiet" size="sm" aria-label={`${t('look.makeFirst')}: ${i + 1}`}>{t('look.makeFirst')}</SubmitButton></ActionForm>}
                  <ActionForm action={change} confirm={t('plots.removePhotoConfirm')}>{slide}<input type="hidden" name="change" value="remove" /><SubmitButton variant="quiet" size="sm" aria-label={`${t('common.remove')}: ${t('look.slide', { n: i + 1 })}`}>{t('common.remove')}</SubmitButton></ActionForm>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      {paths.length < MAX_SLIDES && (
        <ActionForm key={paths.length} action={add} className="mt-4 space-y-4">
          <FileField label={t('look.addSlides')} name="slides" accept={PICTURES} multiple hint={t('look.heroHelp')} />
          <SubmitButton block variant="secondary">{t('look.uploadSlides')}</SubmitButton>
        </ActionForm>
      )}
    </section>
  )
}
