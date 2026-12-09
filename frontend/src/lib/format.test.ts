import { describe, expect, it } from 'vitest';
import { EMPTY_VALUE, formatQuantity, formatUnit } from './format';
import { expiryInWords } from '../strings/status';

describe('unit and quantity display (UI fix wave 2)', () => {
  it('shows stored units in Indian English, lower case', () => {
    expect(formatUnit('Kg')).toBe('kg');
    expect(formatUnit('Units')).toBe('units');
    expect(formatUnit('Liters')).toBe('litres');
    expect(formatUnit('Units', 1)).toBe('unit');
    expect(formatUnit('Liters', 1)).toBe('litre');
    expect(formatUnit('Kg', 1)).toBe('kg');
    expect(formatUnit(undefined)).toBe('');
  });

  it('joins a quantity and its unit', () => {
    expect(formatQuantity(150, 'Kg')).toBe('150 kg');
    expect(formatQuantity(1, 'Units')).toBe('1 unit');
    expect(formatQuantity(12, 'Liters')).toBe('12 litres');
    expect(formatQuantity(undefined, 'Kg')).toBe('0 kg');
    expect(formatQuantity(5, undefined)).toBe('5');
  });
});

describe('expiryInWords (UI fix wave 2)', () => {
  it('words the server day count without working out any freshness tier', () => {
    expect(expiryInWords(12, 'READY')).toBe('12 days left');
    expect(expiryInWords(1, 'URGENT')).toBe('1 day left');
    expect(expiryInWords(0, 'URGENT')).toBe('Expires today');
    expect(expiryInWords(-3, 'EXPIRED')).toBe('Expired 3 days ago');
    expect(expiryInWords(-1, 'DISPATCHED')).toBe('Expired 1 day ago');
    expect(expiryInWords(null, 'EXCEPTION')).toBe(EMPTY_VALUE);
  });
});
