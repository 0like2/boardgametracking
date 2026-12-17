export function sameOrigin(request: Request): boolean {
  // Next normalizes loopback URLs to localhost, even when the browser uses 127.0.0.1.
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  return request.headers.get("origin") === `${url.protocol}//${host}`;
}
