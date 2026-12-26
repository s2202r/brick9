# Phase 2, first half: what to test by hand

Numbers and addresses are in [SETUP.md](SETUP.md). Run `npm run db:reset` first, or `npx supabase db push` on a test site.

1. **Make a plot.** As A's owner, open Plots, "Plot jodein", fill the size and rate, save. The plot page lists what is still missing.
2. **Papers.** Fill "Zameen aur RERA". Add a document under "Layout approval" and "Title papers". "Publish karein" appears only after both.
3. **Photo.** Add a photo taken on your phone.
4. **Exact place.** Stand outside, tap "Exact jagah", then "Main abhi plot par hoon".
5. **Seller.** Add a seller name. Publish.
6. **What an agent sees.** Log in as the agent (9000000013) and open the plot. No seller, no exact place, no papers.
7. **First come, first served.** As the agent, add a lead. Log in as 9000000021 on A and add the same number: "pehle se registered hai", with no hint whose it is. The owner's Aaj page shows an alert.
8. **Company lead.** As the manager (9000000012), add a lead, then "Agent chunein". The agent sees only the last 3 digits, until they tap "Phone karein". That tap goes into the history.
9. **Take a lead back.** As the owner, give an agent's own lead to someone else. It asks for a reason. The manager cannot do this at all.
10. **Next call.** Set "Agla phone" to a time today. It shows on that person's Aaj page, red once late.

Not built yet: visits, buyer links, check-in, deals, commission, installing the app.
