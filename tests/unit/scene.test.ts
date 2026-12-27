import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { readScene } from '@/lib/domain/scene'

const form = (values: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(values)) f.set(k, v); return f }

it('reads the land and the weather, and refuses what is not on the lists', () => {
  const home = { 'home-land': 'mountains', 'home-weather': 'snow' }
  expect(readScene(form(home))).toEqual({ home: { land: 'mountains', weather: 'snow' }, head: null })
  // Without the tick the other pages follow the home page, whatever else the form holds.
  expect(readScene(form({ ...home, 'head-land': 'desert', 'head-weather': 'hot' }))?.head).toBeNull()
  expect(readScene(form({ ...home, own: 'on', 'head-land': 'desert', 'head-weather': 'hot' }))?.head).toEqual({ land: 'desert', weather: 'hot' })
  expect(readScene(form({ ...home, own: 'on', 'head-land': 'desert' }))).toBeNull()
  expect(readScene(form({ 'home-land': 'moon', 'home-weather': 'snow' }))).toBeNull()
})

it('says dealer, never the other word, in every language', () => {
  const texts = ['messages', 'content/policies'].flatMap((dir) => readdirSync(dir).map((f) => [f, JSON.stringify(Object.values(JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as object))] as const))
  for (const [file, text] of texts) expect(text, file).not.toMatch(/broker|ब्रोकर|ਬ੍ਰੋਕਰ|બ્રોકર|दलाल|ਦਲਾਲ|દલાલ/i)
})
