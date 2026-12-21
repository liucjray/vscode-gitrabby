import { BlameLine } from './git/blameService';

const DAY = 86_400;

export function formatDate(time: number, now = new Date()): string {
  if (!time) {
    return '';
  }
  const date = new Date(time * 1000);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / (DAY * 1000));
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
}

/** Fixed-width "date  author" label, so every line reserves the same column. */
export function label(line: BlameLine, now = new Date(), dateWidth = 11, nameWidth = 10): string {
  const date = line.uncommitted ? '' : formatDate(line.time, now);
  // Only the first word of a name such as "Topias Tsui" is shown.
  const name = line.uncommitted ? 'You' : (line.author.trim().split(/\s+/)[0] ?? '');
  const cut = (text: string, width: number) =>
    (text.length > width ? text.slice(0, width - 1) + '…' : text).padEnd(width, ' ');
  return (cut(date, dateWidth) + cut(name, nameWidth)).replace(/ /g, '\u00a0');
}

/**
 * Editor line height in px, following VS Code's rule for `editor.lineHeight`:
 * 0 is automatic, below 8 is a multiple of the font size, otherwise pixels.
 */
export function lineHeightPx(fontSize: number, setting: number, platform = process.platform): number {
  const size = fontSize > 0 ? fontSize : 14;
  if (setting <= 0) {
    return Math.round((platform === 'darwin' ? 1.5 : 1.35) * size);
  }
  return Math.round(setting < 8 ? setting * size : setting);
}

const STOPS = [
  [0x4a, 0x35, 0x35], // oldest: dull red
  [0x3a, 0x43, 0x50], // middle: blue-grey
  [0x3a, 0x4d, 0x3a], // newest: green
];

/** 0 = oldest commit in the file, 1 = newest. */
export function heatColor(position: number): string {
  const t = Math.min(1, Math.max(0, position)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(t));
  const f = t - i;
  const mix = STOPS[i].map((from, k) => Math.round(from + (STOPS[i + 1][k] - from) * f));
  return `#${mix.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function heatPositions(lines: readonly BlameLine[]): Map<string, number> {
  const times = new Map<string, number>();
  lines.forEach((l) => times.set(l.oid, l.uncommitted ? Number.MAX_SAFE_INTEGER : l.time));
  const ordered = Array.from(times.entries()).sort((a, b) => a[1] - b[1]);
  const positions = new Map<string, number>();
  ordered.forEach(([oid], i) => positions.set(oid, ordered.length === 1 ? 1 : i / (ordered.length - 1)));
  return positions;
}
