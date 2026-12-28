import { SceneForm } from '@/components/brand/scene-form'
import { MarkFields, SlidesEditor } from '@/components/brand/look-fields'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { PageTitle } from '@/components/ui/states'
import { DEFAULT_ACCENT } from '@/lib/domain/theme'
import { adminDb } from '@/lib/server/admin-reads'
import { getT, pageTitle } from '@/lib/server/lang'
import { addPlatformSlides, changePlatformSlide, savePlatformBrand, savePlatformScene } from '@/lib/server/platform-admin'
import { platformLook } from '@/lib/server/public'

export const generateMetadata = pageTitle('admin.look')

export default async function PlatformBrand() {
  await adminDb()
  const [t, look] = [await getT(), await platformLook()]
  return (
    <>
      <PageTitle title={t('admin.look')} help={t('admin.lookHelp')} />
      <ActionForm key={`${look.logo}${look.icon}`} action={savePlatformBrand} className="space-y-5">
        <Field label={t('look.colour')} name="accent" type="color" required defaultValue={look.accent ?? DEFAULT_ACCENT} hint={t('look.colourHelp')} />
        <MarkFields logo={look.logo && `/media/logo/480?v=${look.version}`} icon={look.icon && `/media/icon/480?v=${look.version}`} tagline={look.tagline} showName={look.showName} />
        <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
      </ActionForm>
      <SceneForm scene={look.scene} action={savePlatformScene} />
      <SlidesEditor paths={look.slides} version={look.version} add={addPlatformSlides} change={changePlatformSlide} />
    </>
  )
}
