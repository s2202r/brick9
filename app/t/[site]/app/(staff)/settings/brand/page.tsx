import { SceneForm } from '@/components/brand/scene-form'
import { MarkFields, SlidesEditor } from '@/components/brand/look-fields'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { PageTitle, PermissionDenied } from '@/components/ui/states'
import { HERO_MODELS } from '@/lib/domain/hero'
import { priceText } from '@/lib/domain/property'
import { staffPage } from '@/lib/server/access'
import { getT, pageTitle } from '@/lib/server/lang'
import { livePlots, siteInfo } from '@/lib/server/public'
import { getSite } from '@/lib/server/site'
import { HeroForm } from './hero-form'
import { addSlides, changeSlide, saveBrand, saveScene } from '@/lib/server/site-settings'

export const generateMetadata = pageTitle('nav.brand')

export default async function Brand({ params }: { params: Promise<{ site: string }> }) {
  const t = await getT()
  const site = await getSite((await params).site)
  const staff = await staffPage(site, ['owner'])
  if (!staff) return <PermissionDenied />
  const { data, error } = await staff.db.from('tenants').select('name, tagline, show_name, accent, scenery, logo_path, icon_path, hero_paths, hero_model, hero_plots').eq('id', site.tenantId).single()
  if (error) throw new Error(error.message)
  const [{ assetVersion, scene }, live] = await Promise.all([siteInfo(site.tenantId), livePlots(site.tenantId)])
  const listings = live.map((p) => ({ id: p.id, key: p.id, type: p.type, title: p.name ?? priceText(p, t), detail: `${p.code.toUpperCase()} · ${t(`type.${p.type}`)} · ${t.place(p.area)}`, code: p.code, frontM: p.frontM, depthM: p.depthM, sqm: p.sqm }))
  return (
    <>
      <PageTitle title={t('nav.brand')} help={t('look.help')} />
      <ActionForm key={`${data.logo_path}${data.icon_path}`} action={saveBrand} className="space-y-5">
        <Field label={t('look.name')} name="name" required minLength={2} maxLength={80} defaultValue={data.name} />
        <Field label={t('look.colour')} name="accent" type="color" required defaultValue={data.accent} hint={t('look.colourHelp')} />
        <MarkFields logo={data.logo_path && `/media/logo/480?v=${assetVersion}`} icon={data.icon_path && `/media/icon/480?v=${assetVersion}`} tagline={data.tagline} showName={data.show_name} />
        <SubmitButton block size="lg">{t('common.save')}</SubmitButton>
      </ActionForm>
      <SceneForm scene={scene} action={saveScene} />
      <HeroForm model={HERO_MODELS.find((m) => m === data.hero_model) ?? 'town'} picked={data.hero_plots.filter((id) => listings.some((p) => p.id === id))} listings={listings} photos={data.hero_paths.length > 0 ? { on: data.scenery === 'photo' } : null} />
      <SlidesEditor paths={data.hero_paths} version={assetVersion} add={addSlides} change={changeSlide} />
    </>
  )
}
