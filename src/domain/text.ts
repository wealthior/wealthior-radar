/**
 * Descriptions and release names are other people's text. Characters that
 * cannot be seen but change how a line reads have no business in a ranking:
 * control characters, and the marks that reorder text from right to left,
 * which can make a name read as something it is not.
 */
const UNSEEN =
  // biome-ignore lint/suspicious/noControlCharactersInRegex: these are the characters to remove
  /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufeff]/g;

/** One line of plain text, cut to a number of characters. Anything but a string is empty. */
export function plainText(value: unknown, length: number): string {
  if (typeof value !== 'string') return '';
  const line = value.replace(UNSEEN, ' ').replace(/\s+/g, ' ').trim();
  const characters = [...line];
  return characters.length <= length ? line : characters.slice(0, length).join('').trimEnd();
}
