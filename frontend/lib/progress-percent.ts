/** Whole-number completion percentage, 0 to 100. Returns 0 when there is nothing to complete. */
export function progressPercent(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((done / total) * 100)));
}
