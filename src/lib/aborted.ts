/**
 * The client went away (closed the app, moved on, or the server is restarting for a deploy):
 * the request was cancelled, nothing failed. Such errors are not logged as server errors.
 */
export function isAbort(error: unknown): boolean {
  if (error == null || typeof error !== "object") return false;
  if ("name" in error && error.name === "AbortError") return true;
  return "cause" in error && error.cause !== error && isAbort(error.cause);
}

/** 499: the client closed the request (nginx's convention); nobody reads this response. */
export function abortedResponse() {
  return new Response(null, { status: 499 });
}
