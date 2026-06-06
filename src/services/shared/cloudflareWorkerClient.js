const DEFAULT_TIMEOUT_MS = 8000;
const WORKER_DOWN_STATUSES = new Set([404, 502]);

export function createWorkerUnavailableError(message, details = {}) {
  const err = new Error(message);
  err.name = "WorkerUnavailableError";
  err.isWorkerUnavailable = true;
  err.status = details.status ?? null;
  err.code = details.code ?? "WORKER_UNAVAILABLE";
  return err;
}

export function isWorkerDownStatus(status) {
  return WORKER_DOWN_STATUSES.has(Number(status));
}

export function isWorkerUnavailableError(error) {
  return Boolean(error?.isWorkerUnavailable);
}

/**
 * Executes a fetch to Cloudflare Worker with exponential backoff + jitter.
 * On final failure, throws a WorkerUnavailableError.
 */
export async function fetchCloudflareWorker(url, options = {}) {
  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    workerName = "Cloudflare Worker",
    allowStatuses = [],
    maxRetries = 3,
    ...fetchOptions
  } = options;

  let attempt = 0;

  const runAttempt = async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    if (fetchOptions.signal) {
      fetchOptions.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }

    // Generate unique Request ID for tracing
    const requestId = `req-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const headers = {
      ...fetchOptions.headers,
      "X-Request-ID": requestId,
    };

    try {
      const response = await fetch(url, {
        ...fetchOptions,
        headers,
        signal: controller.signal,
      });

      const status = Number(response.status);

      // Explicitly check for invalid subscriptions (HTTP 410 Gone)
      if (status === 410) {
        const err = new Error(`Subscription has expired or is gone (HTTP 410).`);
        err.status = 410;
        err.code = "SUBSCRIPTION_GONE";
        throw err;
      }

      if (!allowStatuses.includes(status) && isWorkerDownStatus(status)) {
        throw createWorkerUnavailableError(
          `${workerName} returned service error (${status}).`,
          { status, code: "WORKER_DOWN" }
        );
      }

      return response;
    } catch (err) {
      if (err.status === 410) throw err; // propagate 410 immediately

      if (err.name === "AbortError") {
        throw createWorkerUnavailableError(
          `${workerName} timed out after ${timeoutMs}ms.`,
          { code: "WORKER_TIMEOUT" }
        );
      }

      if (err instanceof TypeError) {
        throw createWorkerUnavailableError(
          `${workerName} is unreachable (network error).`,
          { code: "WORKER_NETWORK" }
        );
      }

      throw err;
    } finally {
      clearTimeout(timeoutId);
    }
  };

  while (true) {
    try {
      return await runAttempt();
    } catch (err) {
      attempt++;
      if (attempt >= maxRetries || err.status === 410) {
        throw err;
      }
      // Exponential backoff with random jitter: (2^attempt * 1000ms) + random jitter (0-500ms)
      const backoff = Math.pow(2, attempt) * 1000 + Math.random() * 500;
      console.warn(`[Push] Attempt ${attempt} failed. Retrying in ${Math.round(backoff)}ms... Error:`, err.message);
      await new Promise(resolve => setTimeout(resolve, backoff));
    }
  }
}
