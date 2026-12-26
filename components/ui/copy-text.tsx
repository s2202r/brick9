'use client'
import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { useT } from '@/lib/i18n/client'

export function CopyText({ text }: { text: string }) {
  const t = useT()
  const [done, setDone] = useState(false)
  return (
    <button type="button" className="grid size-11 place-items-center rounded-md bg-surface" aria-label={`${t(done ? 'domain.copied' : 'domain.copy')}: ${text}`}
      onClick={() => { void navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500) }, () => {}) }}>
      {done ? <Check className="size-5 text-success" /> : <Copy className="size-5" />}
    </button>
  )
}
