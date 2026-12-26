const DAY = 24 * 60 * 60 * 1000;
export const RETRY_DAYS = 180;
const RETRY_AFTER_ERROR_DAYS = 7;

/** True when a wine without a score was never searched, or long enough ago. */
export function needsExpertSearch(searchedAt: Date | null, now: Date): boolean {
  return !searchedAt || now.getTime() - searchedAt.getTime() > RETRY_DAYS * DAY;
}

/**
 * The search date to record. One that broke (service down, key refused) is
 * dated back so that it runs again in a week, not in six months.
 */
export function searchDate(now: Date, failed: boolean): Date {
  return failed ? new Date(now.getTime() - (RETRY_DAYS - RETRY_AFTER_ERROR_DAYS) * DAY) : now;
}
