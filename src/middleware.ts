import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Known malicious user-agents and vulnerability scanner bots
const BLOCKED_USER_AGENTS = [
  /sqlmap/i,
  /nikto/i,
  /acunetix/i,
  /nmap/i,
  /masscan/i,
  /havij/i,
  /dirbuster/i,
  /gobuster/i,
  /wpscan/i,
  /burpcollaborator/i,
  /nessus/i,
  /qualys/i,
  /openvas/i,
];

// Dangerous attack signatures in URL paths or query strings
const MALICIOUS_PATTERNS = [
  /(\.\.\/|\.\.\\)/, // Directory / Path Traversal
  /(<script|%3Cscript)/i, // Basic XSS attempt
  /(union\s+select|select\s+.*\s+from)/i, // SQL injection
  /(etc\/passwd|win\.ini|boot\.ini)/i, // Sensitive file probing
  /(\.git|\.env|\.bak|\.config)$/i, // Sensitive file exposure attempts
];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const userAgent = request.headers.get("user-agent") || "";
  const clientIp =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";

  // 1. Block known penetration-testing and exploitation scanner bots
  for (const botPattern of BLOCKED_USER_AGENTS) {
    if (botPattern.test(userAgent)) {
      console.warn(`[WAF Block] Blocked scanner user-agent "${userAgent}" from IP ${clientIp}`);
      return new NextResponse(
        JSON.stringify({ error: "Access Denied: Malicious scanner bot detected by Web Application Firewall" }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  // 2. Block path traversal and SQLi / XSS probes in query parameters & URL paths
  let fullTarget = `${pathname}${search}`;
  try {
    fullTarget = decodeURIComponent(fullTarget);
  } catch {
    // Keep unencoded fallback if URI is malformed
  }
  for (const pattern of MALICIOUS_PATTERNS) {
    if (pattern.test(fullTarget)) {
      console.warn(`[WAF Block] Attack pattern "${pattern}" detected in request from IP ${clientIp}: ${pathname}`);
      return new NextResponse(
        JSON.stringify({ error: "Forbidden: Malicious payload signature detected" }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }
  }

  // 3. Prevent cross-site request forgery (CSRF) on critical API mutations
  if (
    request.method === "POST" ||
    request.method === "PUT" ||
    request.method === "DELETE"
  ) {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");

    if (origin && host) {
      const originHost = origin.replace(/^https?:\/\//, "").split(":")[0];
      const targetHost = host.split(":")[0];

      // Allow same-host origin or local development
      const isAllowed =
        originHost === targetHost ||
        originHost.endsWith(".vercel.app") ||
        targetHost === "localhost" ||
        originHost === "localhost";

      if (!isAllowed) {
        console.warn(`[WAF Block] Cross-origin mutation request blocked: origin=${originHost}, host=${targetHost}`);
        return new NextResponse(
          JSON.stringify({ error: "Access Denied: Cross-Origin Request Blocked" }),
          { status: 403, headers: { "Content-Type": "application/json" } }
        );
      }
    }
  }

  return NextResponse.next();
}

// Apply middleware to all routes except Next.js static bundles and images
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
