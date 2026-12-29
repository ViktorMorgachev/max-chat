import { expect, test } from 'vitest';
import { normalizePhone } from './phone';

test.each([
  ['+7 (999) 123-45-67', '79991234567'],
  ['8 999 123 45 67', '79991234567'],
  ['+996 555 123 456', '996555123456'],
  ['+81 90 1234 5678', '819012345678'],
  ['12345', null],
  ['', null],
])('%s → %s', (input, expected) => expect(normalizePhone(input)).toBe(expected));
