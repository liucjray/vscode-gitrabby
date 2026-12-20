/** 1 = forwards (F7), -1 = backwards (Shift+F7). */
export type Direction = 1 | -1;

/**
 * VS Code's next/previous change commands wrap around. A cursor that did not
 * move further in the requested direction means there were no changes left.
 */
export function reachedEnd(direction: Direction, beforeLine: number, afterLine: number): boolean {
  return direction === 1 ? afterLine <= beforeLine : afterLine >= beforeLine;
}
