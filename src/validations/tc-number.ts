/** T.C. kimlik / yabancı kimlik numarası sağlaması (son iki hane kontrol hanesidir). */
export function isValidTcNumber(value: string): boolean {
  if (!/^[1-9]\d{10}$/.test(value)) return false;
  const d = [...value].map(Number);
  const odd = d[0] + d[2] + d[4] + d[6] + d[8];
  const even = d[1] + d[3] + d[5] + d[7];
  return (
    (((odd * 7 - even) % 10) + 10) % 10 === d[9] &&
    d.slice(0, 10).reduce((sum, digit) => sum + digit, 0) % 10 === d[10]
  );
}
