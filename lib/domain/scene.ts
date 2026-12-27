/** What lies around the 3D town, and the weather over it. The dealer picks them for the home page and for the top of the other pages; the database allows the same words. */
export const LANDS = ['city', 'mountains', 'peaks', 'valley', 'forest', 'desert'] as const
export const WEATHERS = ['clear', 'hot', 'dry', 'rain', 'mist', 'snow'] as const
export type Land = (typeof LANDS)[number]
export type Weather = (typeof WEATHERS)[number]
export type Place = { land: Land; weather: Weather }
/** `head` is null while the other pages follow the home page. */
export type SceneChoice = { home: Place; head: Place | null }

export const PLAIN: Place = { land: 'city', weather: 'clear' }
export const isLand = (x: unknown): x is Land => LANDS.includes(x as Land)
export const isWeather = (x: unknown): x is Weather => WEATHERS.includes(x as Weather)

/** Reads the form of the settings page. Null when something is not on the lists. */
export function readScene(form: FormData): SceneChoice | null {
  const place = (part: string): Place | null => {
    const [land, weather] = [form.get(`${part}-land`), form.get(`${part}-weather`)]
    return isLand(land) && isWeather(weather) ? { land, weather } : null
  }
  const home = place('home')
  const own = form.get('own') === 'on'
  const head = own ? place('head') : null
  return home && (!own || head) ? { home, head } : null
}
