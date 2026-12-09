/** Answers that will not change on a retry: refused, ended, missing, signed out, bad input. */
const FINAL =
  /access denied|LIVE ended|not found|unauthori[sz]ed|forbidden|not permitted|required|invalid/i;

function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/** True for an answer that will not change (ended, refused, missing), never for a busy moment. */
export function isFinalError(error: unknown) {
  return FINAL.test(errorText(error));
}

/**
 * Every read (page loaders included, which otherwise try once) retries twice with a short
 * backoff, so a phone waking up or a busy moment on the server does not fail the page.
 */
export function shouldRetryQuery(failures: number, error: unknown) {
  return failures < 2 && !FINAL.test(errorText(error));
}

export function queryRetryDelay(attempt: number) {
  return Math.min(600 * 2 ** attempt, 3000);
}
