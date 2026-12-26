import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { cache } from 'react'
import type { Database } from './database.types'
import { publishableKey, secretKey, supabaseUrl } from './env'

/** No domain attribute, so each tenant's hostname keeps its own login. Not readable by page scripts. */
export const cookieOptions = {
  path: '/',
  sameSite: 'lax' as const,
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production' && process.env.LOCAL_BUILD !== '1',
}

/** Acts as the logged-in person. Row Level Security applies. */
export const sessionClient = cache(async () => {
  const jar = await cookies()
  return createServerClient<Database>(supabaseUrl(), publishableKey(), {
    cookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options)
        } catch {
          // Pages cannot set cookies; proxy.ts has already refreshed the session.
        }
      },
    },
  })
})

/** Skips Row Level Security. Only for a server module calling its own database functions (login, limits, buyer, booking, public, domains), and for public.ts to fetch a picture the database has just allowed. Never add a table query. */
export const serviceClient = () => createClient<Database>(supabaseUrl(), secretKey(), { auth: { persistSession: false, autoRefreshToken: false } })
