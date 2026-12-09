/**
 * Shared display text for values that are missing. Used instead of a dash so every empty
 * field reads the same way across the app.
 */
export const EMPTY_VALUE = 'Not recorded';

/**
 * Display form of a stored unit (UI fix wave 2): "Kg" reads "kg", "Units" reads "units" and
 * "Liters" reads "litres" (Indian English). Pass the quantity to get "1 unit" and "1 litre".
 * Values stay as stored in the API and in CSV files; only the screen text changes.
 */
export function formatUnit(unit: string | null | undefined, quantity?: number | null): string {
  const key = (unit ?? '').trim().toLowerCase();
  const one = quantity === 1;
  if (key === 'kg' || key === 'kgs') return 'kg';
  if (key === 'units' || key === 'unit') return one ? 'unit' : 'units';
  if (key === 'liters' || key === 'litres' || key === 'liter' || key === 'litre') return one ? 'litre' : 'litres';
  return key;
}

/** "150 kg", "1 unit", "12 litres". A missing quantity reads as 0. */
export function formatQuantity(quantity: number | null | undefined, unit: string | null | undefined): string {
  const qty = quantity ?? 0;
  return `${qty} ${formatUnit(unit, qty)}`.trim();
}
