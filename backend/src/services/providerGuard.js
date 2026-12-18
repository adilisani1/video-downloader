const AppError = require('../utils/AppError');

/**
 * Reliability guard around paid provider calls (one guard per platform):
 *
 * - Limited retries: only errors marked `retryable` (documented transient failures), at most
 *   `maxAttempts` in total, with exponential backoff. Bot checks, private/unavailable videos,
 *   quota limits and timeouts are never retried.
 * - Credits: every attempt reserves its own credits through `reserve(cost)`; the refund only
 *   applies when the provider was provably not charged (decided by `wasNotCharged`).
 * - Circuit breaker: after `failureThreshold` consecutive provider-side failures the platform is
 *   paused for `cooldownMs`. While open, requests fail fast without any paid call. After the
 *   cooldown a single trial request is let through (half-open); success closes the breaker.
 *
 * User-side outcomes (private, not found, age-restricted, bad link) do not count as failures.
 */
const PROVIDER_FAILURE_CODES = new Set([
  'PROVIDER_ERROR',
  'PROVIDER_TEMPORARY',
  'PROVIDER_UNREACHABLE',
  'PROVIDER_TIMEOUT',
  'PROVIDER_BLOCKED',
  'MALFORMED_PROVIDER_RESPONSE',
]);

const sleepDefault = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function createProviderGuard({
  name,
  reserve,
  wasNotCharged,
  maxAttempts = 2,
  baseDelayMs = 1000,
  failureThreshold = 3,
  cooldownMs = 60 * 1000,
  now = Date.now,
  sleep = sleepDefault,
  log = () => {},
}) {
  let consecutiveFailures = 0;
  let openUntil = 0;
  let trialInFlight = false;

  function state() {
    if (openUntil === 0) return 'closed';
    return now() < openUntil ? 'open' : 'half-open';
  }

  function onSuccess() {
    if (openUntil !== 0) log('breaker-closed', { platform: name });
    consecutiveFailures = 0;
    openUntil = 0;
  }

  function onFailure(error) {
    if (!PROVIDER_FAILURE_CODES.has(error?.code)) {
      // The provider answered properly (e.g. private video): it is healthy.
      onSuccess();
      return;
    }
    consecutiveFailures += 1;
    if (state() === 'half-open' || consecutiveFailures >= failureThreshold) {
      openUntil = now() + cooldownMs;
      log('breaker-open', { platform: name, failures: consecutiveFailures, cooldownMs, lastCode: error.code });
    }
  }

  /** Runs `attempt()` (one paid provider call) under the retry, credit and breaker rules. */
  async function run(cost, attempt) {
    const current = state();
    if (current === 'open' || (current === 'half-open' && trialInFlight)) {
      throw new AppError(
        'This platform is having temporary problems. Please try again in a minute.',
        503,
        'PROVIDER_PAUSED'
      );
    }
    const isTrial = current === 'half-open';
    if (isTrial) trialInFlight = true;

    try {
      for (let n = 1; ; n += 1) {
        const refund = reserve(cost); // throws a friendly 503 when a credit limit is reached
        try {
          const value = await attempt();
          onSuccess();
          return value;
        } catch (error) {
          if (wasNotCharged(error)) refund();
          const canRetry = error?.retryable === true && n < maxAttempts && !isTrial;
          log('attempt-failed', { platform: name, attempt: n, code: error?.code ?? null, retrying: canRetry });
          if (!canRetry) {
            onFailure(error);
            throw error;
          }
          await sleep(baseDelayMs * 2 ** (n - 1));
        }
      }
    } finally {
      if (isTrial) trialInFlight = false;
    }
  }

  return { run, state };
}

module.exports = { createProviderGuard, PROVIDER_FAILURE_CODES };
