/** A finished round is a success without graded questions, or with half of its first tries right. */
export function isEarnedResult(correct: number, total: number): boolean {
  return total <= 0 || correct / total >= 0.5;
}
