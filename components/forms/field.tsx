import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

const control = 'min-h-12 w-full rounded-md border border-line-strong/70 bg-surface px-4 text-[1.0625rem] text-ink placeholder:text-ink-soft'

type Common = { label: string; hint?: ReactNode; className?: string }

export function Field({ label, hint, className, ...props }: Common & ComponentProps<'input'>) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={cn(control, props.type === 'number' && 'tnum')} {...props} />
      {hint && <p id={`${id}-hint`} className="mt-1 text-base text-ink-soft">{hint}</p>}
    </div>
  )
}

export function SelectField({ label, hint, className, children, ...props }: Common & ComponentProps<'select'>) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      <select id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={control} {...props}>{children}</select>
      {hint && <p id={`${id}-hint`} className="mt-1 text-base text-ink-soft">{hint}</p>}
    </div>
  )
}

export function TextField({ label, hint, className, ...props }: Common & ComponentProps<'textarea'>) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      <textarea id={id} rows={4} aria-describedby={hint ? `${id}-hint` : undefined} className={cn(control, 'py-2')} {...props} />
      {hint && <p id={`${id}-hint`} className="mt-1 text-base text-ink-soft">{hint}</p>}
    </div>
  )
}

export function CheckField({ label, className, ...props }: { label: ReactNode; className?: string } & ComponentProps<'input'>) {
  return (
    <label className={cn('flex min-h-11 items-center gap-3 font-medium', className)}>
      <input type="checkbox" className="size-6 shrink-0 accent-accent" {...props} />
      <span>{label}</span>
    </label>
  )
}
