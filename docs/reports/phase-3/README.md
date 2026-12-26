# Phase 3: speed and accessibility

Lab results from 26 December 2026: production build, local sample data, Lighthouse's mobile setting (slow 4G and a slowed processor, both simulated). Each page was measured three times; the table shows the middle value. A real phone on a real network is a separate check.

| Page | Performance | Accessibility | LCP (target under 2.5 s) | CLS (target under 0.1) | Blocking time |
| --- | --- | --- | --- | --- | --- |
| Home | 99 | 100 | 0.8 s | 0.012 | 132 ms |
| City list | 98 | 100 | 0.8 s | 0.002 | 155 ms |
| Plot | 99 | 100 | 0.8 s | 0.003 | 143 ms |
| Booking | 99 | 100 | 0.6 s | 0.007 | 118 ms |

The full reports are the `.html` files here. Download one and open it in a browser.

**The SEO score is low on purpose.** Sample sites tell search engines to stay away, because their plots are not real. The booking page is always kept out of search.

**Sample plots have no photos.** A plot with large photos will load more slowly than this.

## Accessibility

axe (WCAG 2.0, 2.1 and 2.2, A and AA) found no violations on 12 public pages and 23 team and admin pages, each in light and dark. The public pages, and the team pages tried, also fit a 360 px phone in all five other languages.

Automated tools find only part of the problems. Nobody has yet tried the site with a screen reader.

To repeat: `npm run build`, then `npm run test:e2e -- --trace off`.
