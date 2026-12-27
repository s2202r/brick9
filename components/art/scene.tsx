'use client'
import { createContext, useContext, type ReactNode } from 'react'
import { PLAIN, type Place, type SceneChoice } from '@/lib/domain/scene'

const Context = createContext<SceneChoice>({ home: PLAIN, head: null })
/** Which land and weather this website stands in, for everything drawn below. */
export const SceneProvider = ({ scene, children }: { scene: SceneChoice; children: ReactNode }) => <Context value={scene}>{children}</Context>
export function usePlace(part: 'home' | 'head'): Place {
  const scene = useContext(Context)
  return (part === 'head' && scene.head) || scene.home
}

/** A part of a page under that sky. The colours come from globals.css by these two attributes, and the 3D town inside reads them too. */
export function Air({ part, place, as: Tag = 'section', className, children }: { part: 'home' | 'head'; place?: Place; as?: 'section' | 'div'; className?: string; children: ReactNode }) {
  const own = usePlace(part)
  const { land, weather } = place ?? own
  return <Tag data-land={land} data-weather={weather} className={className}>{children}</Tag>
}
