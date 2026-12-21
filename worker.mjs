const files = __FILES__;
const headers = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy":
    "default-src 'self'; connect-src 'self' https://raw.githubusercontent.com https://services.nvd.nist.gov https://polisia.kz; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'",
};
export default {
  async fetch(request) {
    if (!["GET", "HEAD"].includes(request.method))
      return new Response(null, { status: 405 });
    let path = new URL(request.url).pathname;
    if (Object.hasOwn(files, path)) {
      let [type, body] = files[path];
      if (path === "/catalog.bin")
        body = Uint8Array.fromBase64
          ? Uint8Array.fromBase64(body)
          : decode(body);
      return new Response(body, {
        headers: {
          ...headers,
          "Content-Type": type,
          "Cache-Control": "public,max-age=120",
        },
      });
    }
    return new Response(null, { status: 404 });
  },
};
function decode(encoded) {
  let bin = atob(encoded),
    out = new Uint8Array(bin.length);
  for (let i = 0; i < out.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
