import { Model, type ModelName } from '@/components/art/model'
import type { Translate } from '@/lib/i18n'

const STEPS = [['land', 'build-1'], ['build', 'build-2'], ['work', 'build-3'], ['deal', 'build-4'], ['care', 'build-4']] as const satisfies readonly (readonly [string, ModelName])[]

/**
 * The same piece of land five times. Scrolling builds the house on it, with CSS alone (`.story` in globals.css). Where the browser cannot do that, or the visitor wants no movement, the five stand side by side.
 */
export const Story = ({ t }: { t: Translate }) => (
  <section className="story" aria-labelledby="story">
    <div className="story-stage">
      <div aria-hidden className="story-night" />
      <h2 id="story" className="story-title px-4 text-4xl leading-[1.05] font-extrabold lg:text-6xl">{t('market.story.title')}</h2>
      <ol className="story-steps">
        {STEPS.map(([key, name], i) => (
          <li key={key}>
            <div className="story-picture"><Model name={name} night={i === 4 ? true : undefined} className="size-full" /></div>
            <div className="story-words card rounded-xl p-5 lg:p-7">
              <p aria-hidden className="tnum mb-2 flex items-center gap-1.5 text-base font-bold text-accent-text">{i + 1}<span className="flex flex-1 gap-1">{STEPS.map(([x], n) => <i key={x} className={`h-1 flex-1 rounded-full ${n <= i ? 'bg-accent' : 'bg-line'}`} />)}</span></p>
              <h3 className="text-2xl leading-tight font-extrabold lg:text-3xl">{t(`market.story.${key}`)}</h3>
              <p className="mt-2 text-lg leading-snug text-ink-soft">{t(`market.story.${key}Text`)}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  </section>
)
