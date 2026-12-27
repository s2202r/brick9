'use client'
import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import type { ReactNode } from 'react'
import { useT } from '@/lib/i18n/client'

/** Slides up from the bottom on every size; on wide screens it is a narrow sheet in the middle. */
export function Sheet({ trigger, title, children, open, onOpenChange }: { trigger?: ReactNode; title: string; children: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  const t = useT()
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-[#000]/45" />
        <Dialog.Content aria-describedby={undefined} className="sheet-in fixed inset-x-0 bottom-0 z-40 mx-auto max-h-[90dvh] max-w-xl overflow-y-auto rounded-t-xl bg-ground px-4 pt-3 pb-safe shadow-lift">
          <span aria-hidden className="mx-auto mb-1 block h-1.5 w-11 rounded-full bg-line-strong/50" />
          <div className="mb-4 flex items-center justify-between gap-4">
            <Dialog.Title className="wide text-2xl leading-tight font-bold">{title}</Dialog.Title>
            <Dialog.Close className="grid size-11 shrink-0 place-items-center rounded-full bg-sunken" aria-label={t('common.close')}><X /></Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
