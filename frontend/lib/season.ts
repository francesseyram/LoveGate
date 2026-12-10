/**
 * Christmas on LoveGate: 1 December to 6 January (Epiphany), Accra time, which
 * is UTC. Date-based so the decorations come down on their own.
 */
export function isChristmasSeason(now = new Date()): boolean {
  const month = now.getUTCMonth();
  return month === 11 || (month === 0 && now.getUTCDate() <= 6);
}
