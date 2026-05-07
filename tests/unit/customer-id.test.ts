import { describe, it, expect } from 'vitest';
import { normalizeCustomerId, formatCustomerId } from '../../src/customer-id.js';

describe('customer-id', () => {
  describe('normalizeCustomerId', () => {
    it('strips dashes from formatted id', () => {
      expect(normalizeCustomerId('123-456-7890')).toBe('1234567890');
    });

    it('returns unformatted id unchanged', () => {
      expect(normalizeCustomerId('1234567890')).toBe('1234567890');
    });

    it('strips whitespace', () => {
      expect(normalizeCustomerId(' 123-456-7890 ')).toBe('1234567890');
    });

    it('throws on non-10-digit input', () => {
      expect(() => normalizeCustomerId('123')).toThrow(/10 digits/);
      expect(() => normalizeCustomerId('abcdefghij')).toThrow(/10 digits/);
    });
  });

  describe('formatCustomerId', () => {
    it('formats raw id with dashes', () => {
      expect(formatCustomerId('1234567890')).toBe('123-456-7890');
    });

    it('formats already-formatted id by re-formatting', () => {
      expect(formatCustomerId('123-456-7890')).toBe('123-456-7890');
    });

    it('throws on invalid input', () => {
      expect(() => formatCustomerId('123')).toThrow(/10 digits/);
    });
  });
});
