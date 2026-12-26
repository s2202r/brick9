'use client'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field, SelectField, TextField } from '@/components/forms/field'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { type MessageKey } from '@/lib/i18n'
import { useT } from '@/lib/i18n/client'
import { importLocations } from '@/lib/server/admin'

type Row = { row: number; city: string | null; area: string | null; status: 'new' | 'duplicate' | 'error'; error: string | null; creates: string[] }
type Result = { committed: boolean; errors: number; rows: Row[]; csv: string }

const tone = { new: 'success', duplicate: 'neutral', error: 'danger' } as const

export function ImportForm({ countries }: { countries: { id: string; name: string }[] }) {
  const t = useT()
  const [result, setResult] = useState<Result | null>(null)
  const [country, setCountry] = useState(countries[0]?.id ?? '')
  const show = useCallback((state: { data?: unknown }) => setResult(state.data as Result), [])

  if (result?.committed) {
    return (
      <div className="space-y-4">
        <p role="status" className="text-xl font-semibold text-success">{t('import.done', { n: result.rows.filter((r) => r.status === 'new').length })}</p>
        <Button variant="secondary" onClick={() => setResult(null)}>{t('import.again')}</Button>
      </div>
    )
  }
  if (result) {
    const fresh = result.rows.filter((r) => r.status === 'new').length
    return (
      <div className="space-y-4">
        <p role="status" className="text-lg font-semibold">{t('import.summary', { fresh, duplicate: result.rows.length - fresh - result.errors, errors: result.errors })}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-line-strong"><tr>{(['import.row', 'level.area', 'level.city', 'import.result'] as const).map((k) => <th key={k} className="py-2 pr-4 font-medium">{t(k)}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {result.rows.map((r) => {
                const problem = `import.error.${r.error}`
                const reason: MessageKey = t.has(problem) ? problem : 'error.bad_value'
                return (
                  <tr key={r.row}>
                    <td className="tnum py-2 pr-4">{r.row}</td><td className="py-2 pr-4 font-medium">{r.area}</td><td className="py-2 pr-4">{r.city}</td>
                    <td className="py-2"><Chip tone={tone[r.status]}>{t(`import.status.${r.status}`)}</Chip>
                      {r.status === 'error' && <span className="ml-2 text-danger">{t(reason)}</span>}
                      {r.creates.length > 1 && <span className="ml-2 text-ink-soft">{t('import.creates', { list: r.creates.map((l) => t(`level.${l}` as MessageKey)).join(', ') })}</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <ActionForm action={importLocations} onDone={show} className="flex flex-wrap gap-2">
          <input type="hidden" name="country" value={country} />
          <input type="hidden" name="csv" value={result.csv} />
          <input type="hidden" name="commit" value="true" />
          <SubmitButton disabled={result.errors > 0 || fresh === 0}>{t('import.save', { n: fresh })}</SubmitButton>
          <Button variant="secondary" onClick={() => setResult(null)}>{t('common.back')}</Button>
        </ActionForm>
        {result.errors > 0 && <p className="text-danger">{t('import.fixFirst')}</p>}
      </div>
    )
  }
  return (
    <ActionForm action={importLocations} onDone={show} className="space-y-4">
      <SelectField label={t('level.country')} name="country" value={country} onChange={(e) => setCountry(e.target.value)}>{countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</SelectField>
      <Field label={t('import.file')} name="file" type="file" accept=".csv,text/csv" className="[&_input]:py-2.5" />
      <TextField label={t('import.paste')} name="csv" rows={6} spellCheck={false} placeholder="state,state_hi,district,district_hi,city,city_hi,area,area_hi,lat,lng" hint={t('import.columns')} />
      <SubmitButton>{t('import.check')}</SubmitButton>
    </ActionForm>
  )
}
