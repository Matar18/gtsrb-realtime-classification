import { describe, expect, it } from 'vitest';
import { formatDate, formatDecimal, formatEntier, formatPourcentage } from './format';

describe('formatPourcentage', () => {
  it('formate une fraction en pourcentage à la française', () => {
    expect(formatPourcentage(0.98)).toBe('98,0 %');
  });

  it('accepte un nombre de décimales personnalisé', () => {
    expect(formatPourcentage(0.333, 0)).toBe('33 %');
  });
});

describe('formatDecimal', () => {
  it('utilise la virgule décimale française', () => {
    expect(formatDecimal(0.3, 2)).toBe('0,30');
  });

  it('arrondit sans décimale quand demandé', () => {
    expect(formatDecimal(11.5, 0)).toBe('12');
  });
});

describe('formatEntier', () => {
  it('sépare les milliers avec un espace insécable', () => {
    expect(formatEntier(1234)).toBe('1 234');
  });
});

describe('formatDate', () => {
  it('formate au format dd/MM/yy HH:mm:ss', () => {
    const iso = new Date(2026, 7, 13, 20, 7, 22).toISOString();
    expect(formatDate(iso)).toBe('13/08/26 20:07:22');
  });
});
