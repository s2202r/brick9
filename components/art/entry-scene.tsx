import type { ReactNode } from 'react'
import { EMPTY_CITY } from '@/lib/domain/property'
import { cn } from '@/lib/utils'
import { Air } from './scene'
import { Town } from './town'

/** The door of the app: the 3D town, and a card in front of it to log in, sign up or accept an invitation. */
export const EntryScene = ({ children, corner, inside }: { children: ReactNode; corner?: ReactNode; /** On a page that has its own header. */ inside?: boolean }) => (
  <Air part="home" className={cn('sky relative isolate flex flex-col overflow-hidden px-3 pb-6 lg:justify-center lg:py-10', inside ? 'min-h-[calc(100svh-4.5rem)]' : 'min-h-dvh')}>
    <Town items={EMPTY_CITY} className="absolute inset-0" />
    {corner && <div className="absolute top-4 right-4 z-10 flex gap-2">{corner}</div>}
    <div data-town-gap="left" className="pointer-events-none min-h-[13rem] flex-1 lg:absolute lg:inset-0" />
    <div className="relative z-10 mx-auto w-full max-w-7xl lg:px-8"><div className="card lit rise mx-auto w-full max-w-md rounded-xl p-6 shadow-lift sm:p-8 lg:mr-0">{children}</div></div>
  </Air>
)
