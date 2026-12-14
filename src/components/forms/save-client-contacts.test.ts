import { describe, expect, it, vi } from "vitest";
import { saveClientContacts } from "./save-client-contacts";

const contacts = [
  { contact_name: "Dana", phone: "050", email: "", role: "" },
  { contact_name: "Avi", phone: "", email: "a@example.test", role: "CEO" },
];

function client(error: { message: string } | null) {
  const insert = vi.fn().mockResolvedValue({ error });
  return { sb: { from: vi.fn(() => ({ insert })) }, insert };
}

describe("saveClientContacts", () => {
  it("returns every name when the insert is refused (e.g. RLS)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { sb } = client({ message: "new row violates row-level security" });
    await expect(
      saveClientContacts(sb as never, {
        tenantId: "tenant-1",
        clientId: "client-1",
        contacts,
      }),
    ).resolves.toEqual(["Dana", "Avi"]);
  });

  it("returns no names and stamps the tenant when the insert succeeds", async () => {
    const { sb, insert } = client(null);
    await expect(
      saveClientContacts(sb as never, {
        tenantId: "tenant-1",
        clientId: "client-1",
        contacts,
      }),
    ).resolves.toEqual([]);
    expect(insert.mock.calls[0][0][0]).toMatchObject({
      client_id: "client-1",
      tenant_id: "tenant-1",
      contact_name: "Dana",
      email: null,
    });
  });

  it("skips the insert when there are no contacts", async () => {
    const { sb } = client(null);
    await expect(
      saveClientContacts(sb as never, {
        tenantId: "tenant-1",
        clientId: "client-1",
        contacts: [],
      }),
    ).resolves.toEqual([]);
    expect(sb.from).not.toHaveBeenCalled();
  });
});
