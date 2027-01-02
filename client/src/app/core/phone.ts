export function phoneKey(raw: string | null | undefined): string {
  let digits = (raw ?? '').replace(/\D/g, '');
  if (digits.startsWith('0066')) digits = digits.slice(4);
  else if (digits.startsWith('66') && digits.length >= 11) digits = digits.slice(2);
  if (digits.length === 9 && '689'.includes(digits[0] ?? '')) digits = `0${digits}`;
  return digits;
}

export function samePhone(left: string | null | undefined, right: string | null | undefined): boolean {
  const a = phoneKey(left);
  const b = phoneKey(right);
  return a.length > 0 && a === b;
}
