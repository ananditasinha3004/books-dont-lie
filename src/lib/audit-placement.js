export const auditStartOptions = [0, 1, 2];
export function auditStartFromFlags(flags) {
  const stored = (flags >> 4) & 7;
  return stored ? stored - 1 : 2;
}
export function auditStartFlag(value) {
  if (!auditStartOptions.includes(value))
    throw Error("Invalid audit placement");
  return (value + 1) << 4;
}
