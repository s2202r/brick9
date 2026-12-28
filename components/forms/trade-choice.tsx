import { useId } from 'react'

/** Tick the trades a business does. */
export function TradeChoice({ label, hint, trades, chosen = [] }: { label: string; hint?: string; trades: { id: string; label: string }[]; chosen?: string[] }) {
  const id = useId()
  return (
    <fieldset aria-describedby={hint ? id : undefined}>
      <legend className="font-medium">{label}</legend>
      {hint && <p id={id} className="mt-1 text-ink-soft">{hint}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        {trades.map((x) => (
          <label key={x.id} className="press inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border-2 border-line bg-surface px-4 font-medium has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
            <input type="checkbox" name="trades" value={x.id} defaultChecked={chosen.includes(x.id)} className="size-5 accent-accent" />{x.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** One answer out of a few, each with a line that explains it. */
export function KindChoice<K extends string>({ label, name, options, value, onChange }: { label: string; name: string; options: { value: K; label: string; help: string }[]; value: K; onChange?: (k: K) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 font-medium">{label}</legend>
      <div className="grid gap-2.5">
        {options.map((o) => (
          <label key={o.value} className="flex min-h-14 cursor-pointer items-start gap-3 rounded-md border-2 border-line bg-surface p-3.5 leading-snug has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2">
            <input type="radio" name={name} value={o.value} {...(onChange ? { checked: o.value === value, onChange: () => onChange(o.value) } : { defaultChecked: o.value === value })} className="mt-0.5 size-5 shrink-0 accent-accent" />
            <span><span className="block font-semibold">{o.label}</span><span className="block text-ink-soft">{o.help}</span></span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
