const AppError = require('../utils/AppError');

const MONTHLY_MESSAGE = 'The monthly download limit has been reached. Please try again next month.';
const DAILY_MESSAGE = "Today's download limit has been reached. Please try again tomorrow.";

/**
 * Server-wide budget for RapidAPI credits (estimated cost, not request count).
 *
 * - Daily and monthly counters (UTC) live in memory and reset when the server restarts.
 * - Restart-proof protection comes from RapidAPI itself: provider responses carry the plan's
 *   remaining quota (x-ratelimit-*-remaining). The latest value is kept and new paid calls are
 *   refused once it would fall below the configured reserve.
 * - Credits are reserved synchronously before the provider call, so concurrent requests can never
 *   exceed a limit (Node runs the check-and-add without interruption).
 */
function createCreditBudget({ dailyLimit, monthlyLimit, minRemaining, now = () => new Date() }) {
  let day = null;
  let month = null;
  let usedToday = 0;
  let usedThisMonth = 0;
  let providerRemaining = null; // latest quota reported by RapidAPI; null until the first response

  const roll = () => {
    const iso = now().toISOString();
    if (iso.slice(0, 10) !== day) {
      day = iso.slice(0, 10);
      usedToday = 0;
    }
    if (iso.slice(0, 7) !== month) {
      month = iso.slice(0, 7);
      usedThisMonth = 0;
    }
  };

  /** Reserves credits or throws a user-friendly 503. Returns a function that refunds the reservation. */
  function reserve(cost) {
    roll();
    if (providerRemaining !== null && providerRemaining - cost < minRemaining) {
      throw new AppError(MONTHLY_MESSAGE, 503, 'MONTHLY_LIMIT_REACHED');
    }
    if (monthlyLimit > 0 && usedThisMonth + cost > monthlyLimit) {
      throw new AppError(MONTHLY_MESSAGE, 503, 'MONTHLY_LIMIT_REACHED');
    }
    if (dailyLimit > 0 && usedToday + cost > dailyLimit) {
      throw new AppError(DAILY_MESSAGE, 503, 'DAILY_LIMIT_REACHED');
    }
    usedToday += cost;
    usedThisMonth += cost;
    // Assume the reservation is spent until the provider reports again.
    if (providerRemaining !== null) providerRemaining -= cost;
    const reservedDay = day;
    const reservedMonth = month;
    let refunded = false;
    return () => {
      if (refunded) return;
      refunded = true;
      roll();
      if (day === reservedDay) usedToday = Math.max(0, usedToday - cost);
      if (month === reservedMonth) usedThisMonth = Math.max(0, usedThisMonth - cost);
      if (providerRemaining !== null) providerRemaining += cost;
    };
  }

  /** Records the remaining quota from RapidAPI response headers (lowest quota value wins). */
  function recordProviderHeaders(headers) {
    if (!headers || typeof headers !== 'object') return;
    const entries = typeof headers.toJSON === 'function' ? Object.entries(headers.toJSON()) : Object.entries(headers);
    let lowest = null;
    for (const [name, value] of entries) {
      // Quota headers: x-ratelimit-requests-remaining, x-ratelimit-<unit>-remaining, and the free-plan
      // hard-limit header. The plain per-window x-ratelimit-remaining (rate limit, not quota) is ignored.
      if (!/^x-rate-?limit-[a-z0-9-]+-remaining$/i.test(name)) continue;
      const n = Number(value);
      if (Number.isFinite(n) && (lowest === null || n < lowest)) lowest = n;
    }
    if (lowest !== null) providerRemaining = lowest;
  }

  const snapshot = () => {
    roll();
    return { usedToday, usedThisMonth, providerRemaining };
  };

  return { reserve, recordProviderHeaders, snapshot };
}

/** Errors that prove the provider was never reached, so no credits were spent. */
const NOT_CHARGED = new Set(['PROVIDER_NOT_CONFIGURED', 'PROVIDER_UNREACHABLE']);
const wasNotCharged = (error) => NOT_CHARGED.has(error?.code);

module.exports = { createCreditBudget, wasNotCharged };
