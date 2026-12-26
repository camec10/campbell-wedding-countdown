// Pure rate-limit rules for the name lookup (WS-RS-1). Time is in unix seconds.
//   * at most 10 lookups per minute per visitor
//   * after 30 failed lookups within an hour from one visitor, that visitor pauses for an hour
//   * at most 300 lookups per hour across the whole site
export const LIMITS = { perMinute: 10, failuresPerHour: 30, pauseSeconds: 3600, siteWidePerHour: 300 };
export const RETENTION_SECONDS = 7200;

// visitorAttempts: [{ at, ok }] from this visitor; siteAttempts: [{ at }] from everyone (this visitor included).
// Returns { allowed: true } or { allowed: false, retryAfter } (seconds, at least 1).
export function decide(visitorAttempts, siteAttempts, now, limits = LIMITS) {
  const wait = [];

  const failures = visitorAttempts.filter(a => !a.ok && a.at > now - RETENTION_SECONDS).map(a => a.at).sort((a, b) => a - b);
  const n = limits.failuresPerHour;
  let pausedUntil = 0;
  for (let i = n - 1; i < failures.length; i++) {
    if (failures[i] - failures[i - n + 1] < 3600) pausedUntil = Math.max(pausedUntil, failures[i] + limits.pauseSeconds);
  }
  if (pausedUntil > now) wait.push(pausedUntil - now);

  const lastMinute = visitorAttempts.map(a => a.at).filter(t => t > now - 60).sort((a, b) => a - b);
  if (lastMinute.length >= limits.perMinute) wait.push(lastMinute[lastMinute.length - limits.perMinute] + 60 - now);

  const lastHour = siteAttempts.filter(a => a.at > now - 3600).sort((a, b) => a.at - b.at);
  if (limits.siteFailuresPerHour === undefined) {
    if (lastHour.length >= limits.siteWidePerHour) wait.push(lastHour[lastHour.length - limits.siteWidePerHour].at + 3600 - now);
  } else {
    // Site-wide guard that cannot shut everyone out: only wrong tries count toward it. Once it is reached, a visitor with no wrong
    // tries of their own in the last hour still gets a share of a small reserve (siteReservePerHour extra tries an hour in all).
    const wrong = lastHour.filter(a => !a.ok);
    if (wrong.length >= limits.siteFailuresPerHour) {
      const limit = limits.siteFailuresPerHour + limits.siteReservePerHour;
      const mineWrong = visitorAttempts.some(a => !a.ok && a.at > now - 3600);
      if (mineWrong) wait.push(wrong[wrong.length - limits.siteFailuresPerHour].at + 3600 - now);
      else if (lastHour.length >= limit) wait.push(lastHour[lastHour.length - limit].at + 3600 - now);
    }
  }

  return wait.length ? { allowed: false, retryAfter: Math.max(1, Math.ceil(Math.max(...wait))) } : { allowed: true };
}
