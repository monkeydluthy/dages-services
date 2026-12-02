// Internal-traffic flag for GA4. Our own visits (Anthony's devices, Joe signed
// in to the admin) are marked so they stay out of the reports.
//
// GA4's "Internal Traffic" data filter matches the traffic_type parameter.
// The inline snippet in index.html reads the flag before the first page view
// and sends traffic_type: 'internal' for a flagged device. A device is flagged
// by one visit to any page with ?internal=1 (?internal=0 removes it), or by
// signing in at /admin/login (markInternalTraffic below).
//
// The flag lives in this browser's localStorage: clearing site data or using a
// new device or a private window turns it off without notice. Re-flag with
// ?internal=1.
//
// INTERNAL_FLAG_KEY is repeated in index.html (that script runs before this
// bundle loads); internalTraffic.test.js fails if the two drift apart.

export const INTERNAL_FLAG_KEY = 'dages_internal_traffic'
export const INTERNAL_TRAFFIC_TYPE = 'internal'

// What ?internal=… asks for: 'set', 'clear', or null (leave the flag as it is).
export function flagChange(search) {
  let value = null
  try {
    value = new URLSearchParams(search || '').get('internal')
  } catch {
    return null
  }
  if (value === '1') return 'set'
  if (value === '0') return 'clear'
  return null
}

export function isInternalTraffic(storage = globalThis.localStorage) {
  try {
    return storage.getItem(INTERNAL_FLAG_KEY) === '1'
  } catch {
    return false
  }
}

// Called after a successful admin sign-in: flags this device from now on and
// marks the rest of this page load, whose config call has already run.
export function markInternalTraffic(
  storage = globalThis.localStorage,
  gtag = globalThis.gtag,
) {
  try {
    storage.setItem(INTERNAL_FLAG_KEY, '1')
  } catch {
    // storage blocked: this page load is still marked below
  }
  if (typeof gtag === 'function') gtag('set', { traffic_type: INTERNAL_TRAFFIC_TYPE })
}
