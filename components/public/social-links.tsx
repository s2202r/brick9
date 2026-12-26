import { SOCIAL, socialName, type Social } from '@/lib/domain/social'

/** Our own simple drawings of the marks; the icon set has none. */
const MARKS: Record<Social, React.ReactNode> = {
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.2" cy="6.8" r="0.6" fill="currentColor" /></>,
  facebook: <path d="M17 3h-3a4 4 0 0 0-4 4v3H7v4h3v7h4v-7h3l1-4h-4V7.5a.5.5 0 0 1 .5-.5H17z" />,
  youtube: <><rect x="2" y="5" width="20" height="14" rx="4" /><path d="m10 9 5 3-5 3z" fill="currentColor" /></>,
  x: <path d="m4 4 16 16M20 4 4 20" />,
  linkedin: <><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 11v6M8 7.5v.01M12 17v-6m0 3a2.5 2.5 0 0 1 5 0v3" /></>,
}

export function SocialLinks({ links, label }: { links: Partial<Record<Social, string>>; label: string }) {
  const shown = SOCIAL.filter((s) => links[s])
  if (shown.length === 0) return null
  return (
    <ul aria-label={label} className="mt-5 flex flex-wrap gap-2.5">
      {shown.map((s) => (
        <li key={s}><a href={links[s]} target="_blank" rel="noopener noreferrer me" aria-label={socialName(s)} title={socialName(s)} className="press grid size-11 place-items-center rounded-full border border-on-night-soft/50 text-on-night hover:border-on-night">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{MARKS[s]}</svg>
        </a></li>
      ))}
    </ul>
  )
}
