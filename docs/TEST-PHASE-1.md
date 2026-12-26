# Phase 1: what to test by hand

Do this on a phone if you can. Numbers and addresses are in [SETUP.md](SETUP.md).

1. **Design.** Open `/design/plot`. The red boundary draws itself once. Tap "Visit mein jodein": the second outline fills in. Open `/design/today`, then switch the phone to dark mode.
2. **Two brands.** Open tenant A and tenant B. Name, colour and scenery differ, and neither mentions the other.
3. **Login.** Log in on A as the owner (9000000011). Open B: you are asked to log in again.
4. **Two roles.** Log in as 9000000021 on A: no Team menu. Log in with the same number on B: Team is there.
5. **Invite.** As A's owner, go to Team, "Invite karein", for 9000000031. Open the link in another browser and join. Open the same link with 9000000032: refused.
6. **New place.** As platform admin, add a state, district, city and area. As A's owner, go to Areas, add that city and area, then make a draft plot in it.
7. **Missing area.** As A's owner, use "Naya area maangein". It works at once. As platform admin, open Requests and merge it into an existing area. A's plot moves with it.
8. **CSV.** Import a file with one repeated row and one row with an empty city. The preview shows both, and nothing is saved until the errors are fixed.
9. **Sunlight and size.** Read the plot page outdoors, and try the phone's largest text setting.

Expected gaps: no publishing, leads, visits or commission (Phase 2); no public plot pages (Phase 3); Hinglish only (Phase 4).
