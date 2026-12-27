'use client'
import { useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'
import { ActionForm, SubmitButton } from '@/components/forms/action-form'
import { Field } from '@/components/forms/field'
import { billRupees, creditTotal } from '@/lib/domain/credit-total'
import { useT } from '@/lib/i18n/client'
import { buyCredits, creditsArrived, type Checkout } from '@/lib/server/account'

type Screen = { open: () => void }
declare global { interface Window { Razorpay?: new (options: object) => Screen } }

/** Loaded only when somebody pays. */
function paymentScreen(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((done, failed) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => done()
    script.onerror = () => { script.remove(); failed(new Error('no payment screen')) }
    document.head.append(script)
  })
}

export function BuyCredits({ pricePaise, gstBps, sameState }: { pricePaise: number; gstBps: number; sameState: boolean }) {
  const t = useT()
  const router = useRouter()
  const [n, setN] = useState('5')
  const [note, setNote] = useState<'waiting' | 'arrived' | 'late' | 'noScreen' | 'stopped' | null>(null)
  const count = /^\d+$/.test(n) ? Math.min(500, Number(n)) : 0
  const sum = creditTotal(count, pricePaise, gstBps, sameState)

  const wait = useCallback(async (payment: string) => {
    setNote('waiting')
    for (let i = 0; i < 30; i++) {
      if (await creditsArrived(payment).catch(() => false)) { setNote('arrived'); router.refresh(); return }
      await new Promise((r) => setTimeout(r, 2000))
    }
    setNote('late')
  }, [router])

  const pay = useCallback(async (state: { data?: unknown }) => {
    const c = state.data as Checkout
    setNote(null)
    try {
      await paymentScreen()
      new window.Razorpay!({
        key: c.key, order_id: c.order, amount: c.paise, currency: 'INR', name: c.title,
        // Only means "look now". Credits come from the signed message to our server.
        handler: () => void wait(c.payment),
        modal: { ondismiss: () => setNote('stopped') },
      }).open()
    } catch { setNote('noScreen') }
  }, [wait])

  return (
    <div>
      <ActionForm action={buyCredits} onDone={(s) => void pay(s)} className="space-y-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('credits.howMany')}>
          {['1', '5', '10', '25'].map((v) => <button key={v} type="button" aria-pressed={n === v} onClick={() => setN(v)} className="tnum press min-h-12 min-w-14 rounded-md border-2 border-line bg-surface px-4 text-lg font-bold aria-pressed:border-accent aria-pressed:bg-accent-soft">{v}</button>)}
        </div>
        <Field label={t('credits.howMany')} name="credits" type="number" inputMode="numeric" min={1} max={500} required value={n} onChange={(e) => setN(e.target.value)} />
        <dl className="tnum space-y-1 border-t border-line pt-3 text-lg">
          <div className="flex justify-between gap-4"><dt className="text-ink-soft">{count} × {billRupees(pricePaise)}</dt><dd>{billRupees(sum.net)}</dd></div>
          {gstBps > 0 && <div className="flex justify-between gap-4"><dt className="text-ink-soft">{t('credits.gst', { rate: gstBps / 100 })}</dt><dd>{billRupees(sum.tax)}</dd></div>}
          <div className="flex justify-between gap-4 text-xl font-bold"><dt>{t('credits.total')}</dt><dd>{billRupees(sum.total)}</dd></div>
        </dl>
        <SubmitButton block size="lg" aria-disabled={note === 'waiting' || undefined}>{t('credits.pay')}</SubmitButton>
      </ActionForm>
      {note && <p role="status" className={`mt-3 rounded-md px-4 py-3 font-medium ${note === 'arrived' ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}>{t(`credits.${note}`)}</p>}
    </div>
  )
}
