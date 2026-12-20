import { NextResponse, type NextRequest } from "next/server";

/**
 * Garante bloqueio HTTP 404 real na borda para rotas internas `/dev/*` em produção,
 * impedindo exposição do Design Lab mesmo com streaming do App Router.
 */
export function middleware(request: NextRequest) {
  if (
    process.env.NODE_ENV === "production" &&
    request.nextUrl.pathname.startsWith("/dev")
  ) {
    return new NextResponse("Not Found", {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/dev/:path*"],
};
