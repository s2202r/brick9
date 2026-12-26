'use client'
import { useCallback, useState, type ComponentProps, type ReactNode } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { toast } from '@/components/ui/toast'
import { Sheet } from '@/components/ui/sheet'

/** A form in a bottom sheet that closes itself once the server has saved it. */
export function FormSheet({ title, trigger, action, submit, children }: { title: string; trigger: ReactNode; action: ComponentProps<typeof ActionForm>['action']; submit: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const close = useCallback((state: { message?: string }) => { setOpen(false); if (state.message) toast(state.message) }, [])
  return (
    <Sheet title={title} trigger={trigger} open={open} onOpenChange={setOpen}>
      <ActionForm action={action} onDone={close} className="space-y-4">
        {children}
        <SubmitButton block size="lg">{submit}</SubmitButton>
      </ActionForm>
    </Sheet>
  )
}
