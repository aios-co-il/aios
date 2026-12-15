// Which of a customer's Kapso numbers are connected.

/** A number Kapso reports as connected; a number without a status is kept. */
export function isConnected(number: { status: string | null }): boolean {
  return number.status === null || number.status.toUpperCase() === "CONNECTED";
}
