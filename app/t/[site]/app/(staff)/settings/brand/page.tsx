import { MarkFields, SlidesEditor } from '@/components/brand/look-fields'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField } from '@/components/forms/field'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { addSlides, changeSlide, saveBrand } from '@/lib/server/site-settings'

export const generateMetadata = pageTitle('nav.brand')

export default async function Brand({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('tenants').select('name, accent, scenery, logo_path, icon_path, hero_paths').eq('id', site.tenantId).single()
  if (error) throw new Error(error.message)
  const { assetVersion } = await siteInfo(site.tenantId)
  return (
    <>
      <PageTitle title={t('nav.brand')} help={t('look.help')} />
      <ActionForm key={`${data.logo_path}${data.icon_path}${data.scenery}`} action={saveBrand} className="space-y-5">
        <Field label={t('look.name')} name="name" required minLength={2} maxLength={80} defaultValue={data.name} />
        <Field label={t('look.colour')} name="accent" type="color" required defaultValue={data.accent} hint={t('look.colourHelp')} />
        <MarkFields logo={data.logo_path && `/media/logo/480?v=${assetVersion}`} icon={data.icon_path && `/media/icon/480?v=${assetVersion}`} />
        <SelectField label={t('look.scene')} name="scenery" defaultValue={data.scenery} hint={t('look.sceneHelp')}>{(['hills', 'plains', 'city', 'photo'] as const).map((s) => <option key={s} value={s}>{t(`look.scene.${s}`)}</option>)}</SelectField>
        <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
      </ActionForm>
      <SlidesEditor paths={data.hero_paths} version={assetVersion} add={addSlides} change={changeSlide} />
    </>
  )
}
