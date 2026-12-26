'use client'
import { useCallback, useRef } from 'react'
import { goodProof } from '@/lib/domain/proof'

async function solve(ticket: string): Promise<string> {
  const text = new TextEncoder()
  for (let n = 0; n < 1e7; n++) {
    if (goodProof(new Uint8Array(await crypto.subtle.digest('SHA-256', text.encode(`${ticket}.${n}`))))) return String(n)
  }
  return ''
}

/** The small sum is done once, from the first touch of the form. */
export function useProof(ticket: string): () => Promise<string> {
  const proof = useRef<Promise<string> | null>(null)
  return useCallback(() => (proof.current ??= solve(ticket)), [ticket])
}

/** People never see the "website" box. Scripts that fill every field give themselves away. */
export const HumanFields = ({ ticket }: { ticket: string }) => (
  <>
    <input type="hidden" name="ticket" value={ticket} />
    <div aria-hidden className="absolute -left-[999rem] size-px overflow-hidden"><label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" /></label></div>
  </>
)
