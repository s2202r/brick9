import type { Group } from '@/lib/domain/property'
import type { Translate } from '@/lib/i18n'
import { cn } from '@/lib/utils'

/** One kind of property, chosen with one tap. Works without a script. */
export function TypePills({ groups, value, t, className }: { groups: Group[]; value: Group | null; t: Translate; className?: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{t('find.type')}</legend>
      <div className={cn('flex gap-2', className)}>
        {[null, ...groups].map((g) => (
          <label key={g ?? 'all'} className="press relative inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border border-line-strong/50 bg-surface px-4 font-semibold text-ink has-checked:border-accent has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent-text">
            <input type="radio" name="type" value={g ?? ''} defaultChecked={g === value} className="sr-only" />{t(g ? `group.${g}` : 'find.allTypes')}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
