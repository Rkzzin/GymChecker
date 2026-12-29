import { describe, expect, it } from 'vitest';
import { addDaysISO, formatDateBR, monthRange, todayISO } from './dates';

describe('formatDateBR', () => {
  it('formata data do banco sem cair no fuso (bug do new Date em UTC)', () => {
    expect(formatDateBR('2027-01-21')).toBe('21/01/2027');
  });
  it('aceita timestamp e usa só a parte da data', () => {
    expect(formatDateBR('2026-12-18T00:00:00+00:00')).toBe('18/12/2026');
  });
  it('vazio vira traço', () => {
    expect(formatDateBR(null)).toBe('-');
    expect(formatDateBR('')).toBe('-');
  });
});

describe('todayISO', () => {
  it('usa o fuso de São Paulo, não UTC', () => {
    // 30/12 01:30 UTC ainda é 29/12 22:30 em São Paulo
    expect(todayISO(new Date('2026-12-30T01:30:00Z'))).toBe('2026-12-29');
    expect(todayISO(new Date('2026-12-30T03:30:00Z'))).toBe('2026-12-30');
  });
});

describe('addDaysISO', () => {
  it('soma dias atravessando mês e ano', () => {
    expect(addDaysISO('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDaysISO('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('monthRange', () => {
  it('dezembro vira o ano', () => {
    expect(monthRange(2026, 12)).toEqual({ start: '2026-12-01', end: '2027-01-01' });
  });
  it('mês com zero à esquerda', () => {
    expect(monthRange(2026, 3)).toEqual({ start: '2026-03-01', end: '2026-04-01' });
  });
});
