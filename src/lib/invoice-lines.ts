import type { InvoiceLine } from './api';

export type LineGroup = { key: string; title?: string; notes: string[]; lines: InvoiceLine[] };

/**
 * The invoice lines a person reads, grouped under their section headings.
 *
 * Why (lead, 2026-12-18 14:40): only lines whose `display_type` is
 * `product` are the goods sold; `line_section` and `line_note` are headings
 * and notes the person typed; every other type (tax, payment term,
 * rounding...) is a balancing line the server adds and is never shown.
 * Order is the server's. A heading with nothing under it is left out.
 */
export function lineGroups(lines: InvoiceLine[] = []): LineGroup[] {
  const groups: LineGroup[] = [];
  let current: LineGroup | undefined;
  const open = (key: string, title?: string) => {
    current = { key, title, notes: [], lines: [] };
    groups.push(current);
    return current;
  };
  for (const line of lines) {
    const text = line.name?.trim();
    switch (line.display_type) {
      case 'line_section':
        open(`section-${line.id}`, text || undefined);
        break;
      case 'line_note':
        if (text) (current ?? open('start')).notes.push(text);
        break;
      case 'product':
        (current ?? open('start')).lines.push(line);
        break;
      default:
        break;
    }
  }
  return groups.filter(group => group.lines.length || group.notes.length);
}

/** A line's discount is a percentage (lead); nothing shows when there is none. */
export function lineDiscount(line: Pick<InvoiceLine, 'discount'>) {
  const value = Number(line.discount ?? 0);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}
