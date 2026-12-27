import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export const buttonStyles = cva(
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-md px-5 text-center text-[1rem] leading-tight font-semibold transition-[background-color,box-shadow,transform,opacity] duration-150 select-none active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55 [&_svg]:size-5 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-on-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_10px_24px_-12px_var(--accent)] hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.22),0_14px_30px_-8px_var(--accent)]',
        secondary: 'border border-line-strong/45 bg-surface text-ink shadow-soft',
        quiet: 'px-3 text-accent-text',
        inverse: 'bg-surface text-ink shadow-soft',
        danger: 'border border-danger bg-surface text-danger',
      },
      size: { md: '', lg: 'min-h-14 text-lg', sm: 'min-h-11 px-4 text-base' },
      block: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

type Props = ComponentProps<'button'> & VariantProps<typeof buttonStyles> & { asChild?: boolean }

export function Button({ className, variant, size, block, asChild, type, ...props }: Props) {
  const Comp = asChild ? Slot.Root : 'button'
  return <Comp type={asChild ? undefined : (type ?? 'button')} className={cn(buttonStyles({ variant, size, block }), className)} {...props} />
}
