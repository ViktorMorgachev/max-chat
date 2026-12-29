/** Приводит номер к виду «код страны + номер», только цифры. null, если номер неполный. */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  // В России номер часто пишут через 8. Если есть «+», код страны уже указан.
  const phone =
    digits.length === 11 && digits.startsWith('8') && !input.trim().startsWith('+') ? `7${digits.slice(1)}` : digits;
  return phone.length >= 11 && phone.length <= 15 ? phone : null;
}
