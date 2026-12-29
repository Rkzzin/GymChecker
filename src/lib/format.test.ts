import { describe, expect, it } from 'vitest';
import { DUE_STATUS, errorMessage, escapeLike, formatCurrency, parseMoney } from './format';

describe('formatCurrency', () => {
  it('formata em reais', () => {
    expect(formatCurrency(100).replace(/\s/g, ' ')).toBe('R$ 100,00');
    expect(formatCurrency('80.5').replace(/\s/g, ' ')).toBe('R$ 80,50');
  });
});

describe('parseMoney', () => {
  it('aceita vírgula ou ponto', () => {
    expect(parseMoney('100')).toBe(100);
    expect(parseMoney('99,90')).toBe(99.9);
    expect(parseMoney('99.90')).toBe(99.9);
  });
  it('lixo e negativo viram null', () => {
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('abc')).toBeNull();
    expect(parseMoney('-5')).toBeNull();
  });
});

describe('escapeLike', () => {
  it('escapa curingas do ilike', () => {
    expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
  });
  it('remove espaços nas pontas', () => {
    expect(escapeLike('  ana ')).toBe('ana');
  });
});

describe('errorMessage', () => {
  it('pega a mensagem de Error e de erro do Supabase', () => {
    expect(errorMessage(new Error('x'))).toBe('x');
    expect(errorMessage({ message: 'Esta aluna já foi renovada' })).toBe('Esta aluna já foi renovada');
  });
  it('erro de permissão vira mensagem de sessão', () => {
    expect(errorMessage({ message: 'permission denied for function renew_subscription' }))
      .toBe('Sua sessão expirou. Entre de novo.');
  });
  it('desconhecido tem fallback', () => {
    expect(errorMessage(undefined)).toBe('Algo deu errado. Tente de novo.');
  });
});

describe('DUE_STATUS', () => {
  it('cobre todos os status que a view devolve', () => {
    expect(Object.keys(DUE_STATUS).sort()).toEqual(['em_dia', 'inativa', 'sem_matricula', 'vencendo', 'vencida']);
  });
  it('vencendo e vencida chamam atenção (vermelho, como no sistema antigo)', () => {
    expect(DUE_STATUS.vencendo.urgent).toBe(true);
    expect(DUE_STATUS.vencida.urgent).toBe(true);
    expect(DUE_STATUS.em_dia.urgent).toBe(false);
  });
});
