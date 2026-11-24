/** Russian count agreement, including 11–14 and compound counts like 101. */
export function russianPlural(count, forms) {
  const n = Math.abs(Math.trunc(count));
  if (n % 100 >= 11 && n % 100 <= 14) return forms[2];
  if (n % 10 === 1) return forms[0];
  if (n % 10 >= 2 && n % 10 <= 4) return forms[1];
  return forms[2];
}
