/**
 * AGASOBANUYE257 Cloudflare Worker
 * Static asset delivery + public browser configuration.
 * Secrets (service-role, ImageKit private, TMDB) must never be returned here.
 */
function publicConfig(env) {
  return {
    supabaseUrl: env.SUPABASE_URL || "https://owpmwujpvtdfbcagffcm.supabase.co",
    supabaseAnonKey: env.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im93cG13dWpwdnRkZmJjYWdmZmNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1ODQwNzYsImV4cCI6MjExMTE2MDA3Nn0.O8GQltDMfxlKCRhZrLx1Gx7pmK0XBkpn9bnMwcly78w",
    imagekitPublicKey: env.IMAGEKIT_PUBLIC_KEY || "public_1gmRyLQokgyIrmapaNRIj716h6w=",
    imagekitUrlEndpoint: env.IMAGEKIT_URL_ENDPOINT || "https://ik.imagekit.io/pw7jzqgkso"
  };
}

function applySecurityAndCacheHeaders(response, pathname, requestUrl) {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()");
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  headers.set("X-Permitted-Cross-Domain-Policies", "none");
  headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  headers.set("Content-Security-Policy", [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self' https:",
    "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://unpkg.com https://static.cloudflareinsights.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https: wss://owpmwujpvtdfbcagffcm.supabase.co https://owpmwujpvtdfbcagffcm.supabase.co https://ik.imagekit.io https://upload.imagekit.io",
    "worker-src 'self' blob:",
    "media-src 'self' blob: https:",
    "frame-src https:",
    "upgrade-insecure-requests"
  ].join("; "));

  if (pathname === "/supabase-config.js") {
    headers.set("Cache-Control", "no-store");
  } else if (/\.(?:html?)$/i.test(pathname) || pathname === "/") {
    headers.set("Cache-Control", "no-cache, max-age=0, must-revalidate");
  } else if (/\.(?:css|js|mjs|json|webmanifest)$/i.test(pathname)) {
    const versioned = requestUrl ? new URL(requestUrl).searchParams.has("v") : false;
    headers.set("Cache-Control", versioned
      ? "public, max-age=31536000, s-maxage=31536000, immutable"
      : "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800");
  } else if (/\.(?:avif|webp|png|jpe?g|gif|svg|ico|woff2?|ttf|otf)$/i.test(pathname)) {
    headers.set("Cache-Control", "public, max-age=2592000, s-maxage=31536000, stale-while-revalidate=2592000");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/supabase-config.js") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return new Response("Method not allowed", {
          status: 405,
          headers: { "Allow": "GET, HEAD", "Cache-Control": "no-store" }
        });
      }
      const config = publicConfig(env);
      const responseBody = "window.AGASOBANUYE257_CONFIG = " +
        JSON.stringify(config).replace(/</g, "\\u003c") + ";";
      const response = new Response(request.method === "HEAD" ? null : responseBody, {
        status: 200,
        headers: {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff"
        }
      });
      return applySecurityAndCacheHeaders(response, url.pathname, request.url);
    }

    // Public read-only catalogue at /admin; management remains behind Supabase admin auth.
    if (url.pathname === "/admin" || url.pathname === "/admin/") {
      const target = new URL("/admin/catalog.html" + url.search, url.origin);
      const response = await env.ASSETS.fetch(new Request(target.toString(), request));
      return applySecurityAndCacheHeaders(response, "/admin/catalog.html", request.url);
    }
    if (url.pathname === "/admin/login" || url.pathname === "/admin/login/") {
      const target = new URL("/admin/index.html" + url.search, url.origin);
      const response = await env.ASSETS.fetch(new Request(target.toString(), request));
      return applySecurityAndCacheHeaders(response, "/admin/index.html", request.url);
    }
    if (url.pathname === "/admin/dashboard") {
      const target = new URL("/admin/dashboard.html" + url.search, url.origin);
      const response = await env.ASSETS.fetch(new Request(target.toString(), request));
      return applySecurityAndCacheHeaders(response, "/admin/dashboard.html", request.url);
    }
    if (url.pathname === "/admin.html") {
      return Response.redirect(new URL("/admin/", url.origin), 302);
    }

    const response = await env.ASSETS.fetch(request);
    return applySecurityAndCacheHeaders(response, url.pathname);
  }
};
