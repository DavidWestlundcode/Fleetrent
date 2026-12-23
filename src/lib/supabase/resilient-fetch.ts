// A request to Supabase occasionally never gets an answer: the connection is up, but no response
// ever arrives. fetch() has no time limit of its own, so a single such request used to leave the
// app on "Laddar FleetOS…" forever (seen 2026-12-23, roughly 1 in 20 new connections).
//
// Only requests that are safe to repeat get a limit. Other writes are passed through untouched:
// giving up on one says nothing about whether the database already carried it out.

const READ_LIMITS_MS = [5000, 10000];
const REFRESH_LIMIT_MS = 6000;

export class SupabaseTimeoutError extends Error {
  constructor(ms: number) {
    super(`Supabase did not answer within ${ms} ms`);
    // Not "AbortError": postgrest-js retries network errors but treats an abort as final.
    this.name = 'SupabaseTimeoutError';
  }
}

/** The limit covers the wait for the response to start, never the download of a large one. */
async function fetchWithLimit(input: RequestInfo | URL, init: RequestInit | undefined, ms: number): Promise<Response> {
  const controller = new AbortController();
  const outer = init?.signal;
  const forwardAbort = () => controller.abort(outer?.reason);
  if (outer?.aborted) forwardAbort();
  else outer?.addEventListener('abort', forwardAbort, { once: true });

  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, ms);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (e) {
    if (timedOut && !outer?.aborted) throw new SupabaseTimeoutError(ms);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export const resilientFetch: typeof fetch = async (input, init) => {
  const isRequest = typeof Request !== 'undefined' && input instanceof Request;
  const method = (init?.method ?? (isRequest ? input.method : 'GET')).toUpperCase();
  const url = isRequest ? input.url : String(input);

  if (method === 'GET' || method === 'HEAD') {
    for (const ms of READ_LIMITS_MS.slice(0, -1)) {
      try {
        return await fetchWithLimit(input, init, ms);
      } catch (e) {
        if (!(e instanceof SupabaseTimeoutError)) throw e;
      }
    }
    return fetchWithLimit(input, init, READ_LIMITS_MS[READ_LIMITS_MS.length - 1]);
  }

  // auth-js retries a failed session refresh itself, and Supabase accepts the same refresh token
  // again within 10 seconds, so this one is safe to give up on. It has to stay below that.
  if (url.includes('/auth/v1/token') && url.includes('grant_type=refresh_token')) {
    return fetchWithLimit(input, init, REFRESH_LIMIT_MS);
  }

  return fetch(input, init);
};

/** True when the database never gave a proper answer, as opposed to answering "no such row". */
export function isConnectionFailure(res: { error: unknown; status: number }): boolean {
  return !!res.error && (res.status === 0 || res.status >= 500);
}
