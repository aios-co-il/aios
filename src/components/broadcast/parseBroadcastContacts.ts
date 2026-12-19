/** CSV contacts use the same simple comma-separated name, phone and email fields. */
export function parseBroadcastContacts(csv: string) {
  return csv
    .split("\n")
    .map((line) => {
      const [name, phone, email] = line.split(",").map((cell) => cell?.trim());
      return { name, phone, email };
    })
    .filter((row) => row.phone || row.email);
}
