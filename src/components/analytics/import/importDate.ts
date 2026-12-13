const DATE_FORMATS = [
  /(\d{4})-(\d{2})-(\d{2})/, // 2024-01-01
  /(\d{2})\/(\d{2})\/(\d{4})/, // 01/01/2024
  /(\d{2})\/(\d{2})\/(\d{2})/, // 01/01/24
];

/** The local day a GA export date names, or undefined when unreadable. */
export function parseImportDate(text: string): Date | undefined {
  for (const fmt of DATE_FORMATS) {
    const match = text.match(fmt);
    if (match) {
      if (fmt === DATE_FORMATS[0]) {
        return new Date(
          parseInt(match[1]),
          parseInt(match[2]) - 1,
          parseInt(match[3]),
        );
      }
      if (fmt === DATE_FORMATS[1]) {
        return new Date(
          parseInt(match[3]),
          parseInt(match[2]) - 1,
          parseInt(match[1]),
        );
      }
      const year = parseInt(match[3]) + 2000;
      return new Date(year, parseInt(match[2]) - 1, parseInt(match[1]));
    }
  }
  return undefined;
}
