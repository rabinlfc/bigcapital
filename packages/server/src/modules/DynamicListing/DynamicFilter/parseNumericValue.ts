/**
 * Parses amounts such as "1,250.00" or "$1,250.00". Returns null for non-numeric
 * values, since MySQL casts text to zero once compared to a number column.
 * @param {string | number} value
 * @returns {string | null}
 */
export const parseNumericValue = (value: string | number): string | null => {
  const parsed = String(value).replace(/[\s,$]/g, '');

  return /^-?(\d+\.?\d*|\.\d+)$/.test(parsed) ? parsed : null;
};
