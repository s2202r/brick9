'use client'
import Link from 'next/link'
import type { ComponentProps } from 'react'
import { COLOURS, keepTry, readTry } from '@/lib/client/try-site'
import type { BusinessKind } from '@/lib/domain/trades'

/** Leads to sign-up and remembers in this tab what kind of business it was for. */
export const StartLink = ({ kind, ...props }: { kind: BusinessKind } & Omit<ComponentProps<typeof Link>, 'href' | 'onClick'>) =>
  <Link href="/signup" onClick={() => keepTry({ ...(readTry() ?? { name: '', accent: COLOURS[0] }), kind })} {...props} />
