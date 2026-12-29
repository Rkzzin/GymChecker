export const LOGIN_PATH = '/';
export const HOME_PATH = '/members';

/**
 * Para onde redirecionar, ou null para seguir.
 * Fail-closed: tudo que não é a tela de login exige sessão válida.
 */
export function authRedirect(pathname: string, isAuthenticated: boolean): string | null {
  const isLogin = pathname === LOGIN_PATH;
  if (!isAuthenticated) return isLogin ? null : LOGIN_PATH;
  return isLogin ? HOME_PATH : null;
}
