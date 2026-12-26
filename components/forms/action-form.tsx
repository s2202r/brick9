'use client'
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type ComponentProps, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { isNetworkError } from '@/lib/domain/offline'
import { useT } from '@/lib/i18n/client'
import { cn } from '@/lib/utils'

type State = { ok: boolean; message?: string; data?: unknown } | null
type FormAction = (previous: State, form: FormData) => Promise<State>

const Pending = createContext(false)

/** A server action with its result shown beside it. Input is kept when the server refuses it. */
export function ActionForm({ action, children, className, resetOnSuccess, onDone, confirm: question }: {
  action: FormAction
  children: ReactNode
  className?: string
  resetOnSuccess?: boolean
  onDone?: (state: NonNullable<State>) => void
  confirm?: string
}) {
  const t = useT()
  // Without this, a lost connection would replace the whole screen, and what was typed with it.
  const [state, dispatch, pending] = useActionState(async (before: State, data: FormData): Promise<State> => {
    try {
      return await action(before, data)
    } catch (error) {
      if (isNetworkError(error)) return { ok: false, message: t('offline.notSaved') }
      throw error
    }
  }, null)
  const form = useRef<HTMLFormElement>(null)
  const handled = useRef<State>(null)
  useEffect(() => {
    if (!state || handled.current === state) return
    handled.current = state
    if (state.ok && resetOnSuccess) form.current?.reset()
    if (state.ok) onDone?.(state)
  }, [state, resetOnSuccess, onDone])

  return (
    <form
      ref={form}
      action={dispatch}
      className={className}
      onSubmit={(event) => {
        event.preventDefault()
        if (pending || (question && !window.confirm(question))) return
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter)
        startTransition(() => dispatch(data))
      }}
    >
      <Pending value={pending}>{children}</Pending>
      <p role={state && !state.ok ? 'alert' : 'status'} className={cn('text-base font-medium', state?.message ? 'mt-2' : 'sr-only', state?.ok ? 'text-success' : 'text-danger')}>
        {state?.message}
      </p>
    </form>
  )
}

export function SubmitButton(props: ComponentProps<typeof Button>) {
  const pending = useContext(Pending)
  return <Button {...props} type="submit" aria-disabled={pending || props['aria-disabled']} />
}
