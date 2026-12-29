import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { authRedirect } from './auth-redirect';
import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from './env';

// Padrão oficial do @supabase/ssr para Next 16 (proxy.ts):
// renova o token e valida a sessão com getClaims() (nunca getSession() no servidor).
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });

  // Não colocar nada entre createServerClient e getClaims (ver doc do Supabase).
  const { data, error } = await supabase.auth.getClaims();
  const isAuthenticated = !error && Boolean(data?.claims?.sub);

  const target = authRedirect(request.nextUrl.pathname, isAuthenticated);
  if (!target) return response;

  const url = request.nextUrl.clone();
  url.pathname = target;
  url.search = '';
  const redirect = NextResponse.redirect(url);
  // Leva junto os cookies renovados e os headers anti-cache.
  response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  for (const header of ['cache-control', 'expires', 'pragma']) {
    const value = response.headers.get(header);
    if (value) redirect.headers.set(header, value);
  }
  return redirect;
}
