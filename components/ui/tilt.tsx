'use client'
import { useEffect } from 'react'

/** Cards with `lift` turn a little towards the mouse, and the model on them comes forward. One listener for the whole page; never on a touch screen or where less movement is wanted. */
export function Tilt() {
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return
    let card: HTMLElement | null = null
    let frame = 0
    const rest = () => { card?.style.removeProperty('--rx'); card?.style.removeProperty('--ry'); card = null }
    const move = (e: PointerEvent) => {
      const next = (e.target as Element).closest?.<HTMLElement>('.lift') ?? null
      if (next !== card) { rest(); card = next }
      if (!next) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (card !== next) return
        const b = next.getBoundingClientRect()
        next.style.setProperty('--ry', ((e.clientX - b.left) / b.width - 0.5).toFixed(3))
        next.style.setProperty('--rx', ((e.clientY - b.top) / b.height - 0.5).toFixed(3))
      })
    }
    document.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', rest)
    return () => { cancelAnimationFrame(frame); rest(); document.removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', rest) }
  }, [])
  return null
}
