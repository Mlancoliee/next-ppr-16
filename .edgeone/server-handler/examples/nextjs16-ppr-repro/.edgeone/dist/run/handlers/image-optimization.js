
      var require = await (async () => {
        var { createRequire } = await import("node:module");
        return createRequire(import.meta.url);
      })();
    
import "../../esm-chunks/chunk-6BT4RYQJ.js";

// src/run/handlers/image-optimization.ts
function getHeader(request, name) {
  const headers = request.headers;
  if (typeof headers.get === "function") {
    return headers.get(name);
  }
  return headers[name.toLowerCase()] ?? null;
}
function handleImageOptimization(request) {
  const url = new URL("http://localhost" + request.url);
  if (!url.pathname.endsWith("/_next/image")) {
    return null;
  }
  const imageUrl = url.searchParams.get("url");
  const width = url.searchParams.get("w");
  const quality = url.searchParams.get("q") || "75";
  if (!imageUrl) {
    return null;
  }
  const decodedUrl = decodeURIComponent(imageUrl);
  const ext = decodedUrl.split("?")[0].split("#")[0].split(".").pop()?.toLowerCase();
  if (["svg", "gif", "ico"].includes(ext || "")) {
    return null;
  }
  let originalUrl;
  if (decodedUrl.startsWith("http://") || decodedUrl.startsWith("https://")) {
    originalUrl = decodedUrl;
  } else {
    const host = getHeader(request, "host") || "localhost";
    const proto = getHeader(request, "x-forwarded-proto") || "https";
    originalUrl = `${proto}://${host}${decodedUrl}`;
  }
  const mogrParams = [];
  if (width) mogrParams.push(`thumbnail/${width}x`);
  mogrParams.push(`quality/${quality}`);
  const accept = getHeader(request, "accept") || "";
  if (accept.includes("image/webp")) mogrParams.push("format/webp");
  const sep = originalUrl.includes("?") ? "&" : "?";
  const redirectUrl = `${originalUrl}${sep}imageMogr2/${mogrParams.join("/")}`;
  return new Response(null, {
    status: 302,
    headers: {
      "Location": redirectUrl,
      "Cache-Control": "public, max-age=86400, s-maxage=604800"
    }
  });
}
export {
  handleImageOptimization
};
