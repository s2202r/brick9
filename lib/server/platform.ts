import 'server-only'
import { cache } from 'react'
import { z } from 'zod'
import { platformHost, serverPlatformName } from './env'
import { publicClient } from './site'

const shape = z.object({ name: z.string().nullable(), hosts: z.array(z.string()), main: z.string().nullable(), brokers: z.string().nullable() })
export type PlatformIdentity = z.infer<typeof shape>

/** The platform's name and addresses, as its admin set them. */
export const platformIdentity = cache(async (): Promise<PlatformIdentity> => {
  const { data, error } = await publicClient().rpc('platform_identity')
  if (error) throw new Error(`platform_identity failed: ${error.message}`)
  return shape.parse(data)
})

export const platformName = async () => (await platformIdentity()).name ?? serverPlatformName()
/** The address to show people. `platformHost()` is the server's first one, which always works. */
export const platformAddress = async () => (await platformIdentity()).main ?? platformHost()
export const isPlatformHost = async (host: string | null) => !!host && (host === platformHost() || (await platformIdentity()).hosts.includes(host))
