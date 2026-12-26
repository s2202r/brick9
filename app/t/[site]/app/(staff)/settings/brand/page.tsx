import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { CheckField, Field, SelectField } from '@/components/forms/field'
import { FileField } from '@/components/forms/file-field'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { saveBrand } from '@/lib/server/site-settings'

export const generateMetadata = pageTitle('nav.brand')

export default async function Brand({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('tenants').select('name, accent, scenery, logo_path, hero_path').eq('id', site.tenantId).single()
  if (error) throw new Error(error.message)
  const { assetVersion } = await siteInfo(site.tenantId)
  return (
    <>
      <PageTitle title={t('nav.brand')} help={t('look.help')} />
      <ActionForm key={`${data.logo_path}${data.hero_path}`} action={saveBrand} className="space-y-5">
        <Field label={t('look.name')} name="name" required minLength={2} maxLength={80} defaultValue={data.name} />
        <Field label={t('look.colour')} name="accent" type="color" required defaultValue={data.accent} hint={t('look.colourHelp')} />
        {data.logo_path && <div className="card flex items-center gap-4 p-4"><img src={`/media/logo/480?v=${assetVersion}`} alt={t('look.logo')} className="h-14 w-auto max-w-40 object-contain" /><CheckField name="noLogo" label={t('look.noLogo')} /></div>}
        <FileField label={t('look.logo')} name="logo" accept="image/png,image/jpeg,image/webp" />
        <SelectField label={t('look.scene')} name="scenery" defaultValue={data.scenery} hint={t('look.sceneHelp')}>{(['hills', 'plains', 'city', 'photo'] as const).map((s) => <option key={s} value={s}>{t(`look.scene.${s}`)}</option>)}</SelectField>
        {data.hero_path && <img src={`/media/hero/960?v=${assetVersion}`} alt={t('look.hero')} className="aspect-[16/9] w-full rounded-lg object-cover" />}
        <FileField label={t('look.hero')} name="hero" accept="image/jpeg,image/png,image/webp" hint={t('look.heroHelp')} />
        <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
      </ActionForm>
    </>
  )
}
