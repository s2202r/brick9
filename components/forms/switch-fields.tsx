'use client'
import { useState, type ReactNode } from 'react'
import { CheckField } from './field'

/** A tick that decides which fields are asked for. Hidden fields are not sent. */
export function SwitchFields({ name, label, startOn, on, off }: { name: string; label: string; startOn: boolean; on: ReactNode; off: ReactNode }) {
  const [ticked, setTicked] = useState(startOn)
  return (
    <div className="card space-y-4 p-5">
      <CheckField label={label} name={name} checked={ticked} onChange={(e) => setTicked(e.currentTarget.checked)} />
      {ticked ? on : off}
    </div>
  )
}
