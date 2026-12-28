import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { Model } from './model'
import { Air } from './scene'
import { Skyline } from './skyline'

/** The door of the app: the town, drawn so it opens at once, and a card in front of it to log in, sign up or accept an invitation. */
export const EntryScene = ({ children, corner, inside }: { children: ReactNode; corner?: ReactNode; /** On a page that has its own header. */ inside?: boolean }) => (
  <Air part="home" className={cn('sky relative isolate flex flex-col overflow-hidden px-3 pb-6 lg:justify-center lg:py-10', inside ? 'min-h-[calc(100svh-4.5rem)]' : 'min-h-dvh')}>
    <Skyline name="door" part="home" className="absolute inset-x-0 bottom-0 h-60 w-full overflow-visible lg:h-96" />
    <Model name="villa" className="float absolute bottom-10 left-[max(1rem,calc((100vw-84rem)/2))] h-[min(38rem,72svh)] w-auto max-w-[56%] max-lg:hidden" />
    {corner && <div className="absolute top-4 right-4 z-10 flex gap-2">{corner}</div>}
    <div className="pointer-events-none relative min-h-[9rem] flex-1 lg:absolute lg:inset-0"><Model name="villa" className="absolute inset-x-0 top-6 mx-auto h-[calc(100%-2rem)] max-h-72 w-auto lg:hidden" /></div>
    <div className="relative z-10 mx-auto w-full max-w-7xl lg:px-8"><div className="card lit rise mx-auto w-full max-w-md rounded-xl p-6 shadow-lift sm:p-8 lg:mr-0">{children}</div></div>
  </Air>
)
