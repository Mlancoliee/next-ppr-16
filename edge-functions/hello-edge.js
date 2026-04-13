export default function onRequest(context) {
  const {geo} = context;

  return new Response(JSON.stringify({
    message: 'Hello Edge!',
    requesturl: context.request.url,
    geo: geo,
  }), {
    headers: {
      'Content-Type': 'application/json',
        "x-geo-edge": JSON.stringify(request.eo?.geo) || "unknown",
  "x-geo-edge-context-eo": JSON.stringify(context.eo?.geo) || "unknown",
  "x-geo-edge-context": JSON.stringify(context.geo) || "unknown",
    },
  })
}