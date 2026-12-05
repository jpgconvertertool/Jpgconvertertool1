// 301 www.jpgconvertertool.com to the apex, on every request.
// Runs before static assets are served; non-www requests pass through untouched.
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.hostname === 'www.jpgconvertertool.com') {
    url.hostname = 'jpgconvertertool.com';
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
}
