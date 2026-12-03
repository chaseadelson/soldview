/**
 * middleware.ts — refreshes the Supabase auth session on every page
 * request so server components always see a valid (or correctly absent)
 * session. All logic lives in lib/supabase/middleware.ts.
 *
 * Runs on pages and API routes; static assets, images and the favicon
 * are excluded via the matcher below.
 */

import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimisation)
     * - favicon.ico
     * - image files (svg, png, jpg, jpeg, gif, webp)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
