import { describe, expect, it } from 'vitest';
import { authRedirect } from './auth-redirect';

describe('authRedirect (fail-closed)', () => {
  it('sem sessão, qualquer rota do painel vai para o login', () => {
    for (const path of ['/members', '/dashboard', '/payments', '/plans', '/memberships', '/qualquer-coisa', '/api/x']) {
      expect(authRedirect(path, false)).toBe('/');
    }
  });
  it('sem sessão, o login abre normalmente', () => {
    expect(authRedirect('/', false)).toBeNull();
  });
  it('com sessão, o login manda direto para Membros', () => {
    expect(authRedirect('/', true)).toBe('/members');
  });
  it('com sessão, o painel abre', () => {
    expect(authRedirect('/members', true)).toBeNull();
    expect(authRedirect('/dashboard', true)).toBeNull();
  });
});
