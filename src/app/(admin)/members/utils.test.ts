import { describe, expect, it } from 'vitest';
import { defaultPlanId } from './utils';

const plans = [
  { id: 'totalpass', name: 'Totalpass', price: 0, duration_days: 30 },
  { id: 'reativacao', name: 'Reativação', price: 80, duration_days: 30 },
  { id: 'mensal', name: 'Mensal', price: 100, duration_days: 30 },
  { id: 'trimestral', name: 'Trimestral', price: 270, duration_days: 90 },
];

describe('defaultPlanId', () => {
  it('usa o plano da última matrícula se ainda está ativo', () => {
    expect(defaultPlanId(plans, 'reativacao')).toBe('reativacao');
  });
  it('plano antigo desativado cai no Mensal', () => {
    expect(defaultPlanId(plans, 'promocao-ano-novo')).toBe('mensal');
  });
  it('aluna nova recebe o Mensal, não o mais barato', () => {
    expect(defaultPlanId(plans, null)).toBe('mensal');
  });
  it('sem Mensal, usa o primeiro', () => {
    expect(defaultPlanId(plans.filter((p) => p.id !== 'mensal'), null)).toBe('totalpass');
  });
  it('sem planos, vazio', () => {
    expect(defaultPlanId([], null)).toBe('');
  });
});
