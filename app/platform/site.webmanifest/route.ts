import { appManifest, manifestHeaders } from '@/lib/domain/manifest'
import { DEFAULT_ACCENT } from '@/lib/domain/theme'
import { platformName } from '@/lib/server/platform'
import { platformLook } from '@/lib/server/public'

/** The platform's own website as an app. */
export async function GET() {
  const look = await platformLook()
  return Response.json(appManifest({ name: await platformName(), start: '/', accent: look.accent ?? DEFAULT_ACCENT, icon: (size) => `/mark?size=${size}&v=${look.version}` }), { headers: manifestHeaders })
}
