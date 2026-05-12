# VoltBoxd build plan

## Goal
Create a clean, modern "Letterboxd for energy drinks" site using `rank.json` as the base dataset, with simple login/signup and image support.

## Phases
1. **Foundation & UI shell**
   - Build a modern single-page interface with hero, stats, filters, and drink cards.
   - Load and normalize ranking data from `rank.json`.
2. **Core ranking experience**
   - Add search, brand filtering, and sorting.
   - Compute overview metrics (count, average rating, top brand).
   - Show a top-picks section.
3. **Auth and user contributions**
   - Implement localStorage-based signup/login/logout.
   - Gate posting features behind authentication.
   - Let logged-in users add their own drink ratings.
4. **Image strategy**
   - Auto-attempt web images for each drink via query URL.
   - Allow users to submit a direct image URL.
   - Fallback to branded placeholder image when remote loading fails.
5. **Ship**
   - Initialize git repo, commit files, and push with `gh`.
6. **Post-launch enhancement**
   - Add a "My fridge" favorites feature per logged-in user.
   - Add `start.sh` with automatic free-port selection for VPS-safe startup.

## Notes
- Auth is intentionally lightweight (browser-local) for simple setup.
- User-submitted entries persist in localStorage and merge with the base dataset on load.
