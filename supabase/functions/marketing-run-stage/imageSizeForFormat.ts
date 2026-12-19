/** Choose the existing image dimensions for the marketing format. */
export function imageSizeForFormat(format: unknown): string {
  switch (format) {
    case "9:16":
    case "4:5":
      return "1024x1536";
    case "16:9":
      return "1536x1024";
    case "1:1":
    default:
      return "1024x1024";
  }
}
