import { cn } from '@/lib/utils'

/** The first letter of up to two names. Whole letters, so that Hindi vowels stay attached. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const letters = name.trim().split(/\s+/).slice(0, 2).map((w) => [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(w)][0]?.segment.toUpperCase()).join('')
  return <span aria-hidden className={cn('grid size-12 shrink-0 place-items-center rounded-md bg-accent-soft font-bold text-accent-text', className)}>{letters}</span>
}
