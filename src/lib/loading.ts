// Loading indicators only for slow loads (2026-11-17): nothing before `loadingDelayMs`, so that a fast load goes
// straight from the old screen to the new one; once shown, an indicator stays at least `loadingMinMs`, so that it
// does not flash for a few milliseconds when the data arrives just after it. The router uses the same values for
// the skeletons of the pages (defaultPendingMs / defaultPendingMinMs, src/router.tsx), and useDelayedLoading for
// the rest.
export const loadingDelayMs = 500
export const loadingMinMs = 400
