'use client'
import { ChevronRight, Menu } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { ModeButton } from '@/components/ui/mode'
import { Sheet } from '@/components/ui/sheet'
import { useT } from '@/lib/i18n/client'

/** The header's links on a phone. */
export function NavSheet({ links, className }: { links: { href: string; label: string }[]; className?: string }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <Sheet title={t('common.menu')} open={open} onOpenChange={setOpen} trigger={<button type="button" aria-label={t('common.menu')} className={`press grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-ink ${className ?? ''}`}><Menu className="size-5" aria-hidden /></button>}>
      <ul className="panel mb-2">{links.map((l) => <li key={l.href}><Link href={l.href} onClick={() => setOpen(false)} className="flex min-h-14 items-center justify-between gap-4 text-lg font-semibold">{l.label}<ChevronRight className="text-ink-soft" aria-hidden /></Link></li>)}</ul>
      <ModeButton words className="mb-4 w-full" />
    </Sheet>
  )
}
