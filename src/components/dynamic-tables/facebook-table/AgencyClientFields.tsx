import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FacebookTableForm } from "./useFacebookTableForm";

interface Props {
  form: FacebookTableForm;
  clientRequired: boolean;
}

/** The optional agency and, once one is chosen, the client to assign. */
export function AgencyClientFields({ form, clientRequired }: Props) {
  const { agencyId, clientId, clientSearch } = form;
  return (
    <>
      <div className="space-y-2">
        <Label>שיוך לסוכנות (אופציונלי)</Label>
        <Select
          value={agencyId || "__none__"}
          onValueChange={(value) =>
            form.setAgencyId(value === "__none__" ? "" : value)
          }
        >
          <SelectTrigger>
            <SelectValue placeholder="ללא שיוך" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">ללא שיוך</SelectItem>
            {form.agencies.map((agency) => (
              <SelectItem key={agency.id} value={agency.id}>
                {agency.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {agencyId && (
        <div className="space-y-2">
          <Label>
            {clientRequired ? "שיוך ללקוח" : "שיוך ללקוח (אופציונלי)"}
          </Label>
          <Input
            value={clientSearch}
            onChange={(event) => form.setClientSearch(event.target.value)}
            placeholder="חפש לקוח..."
          />
          <Select
            value={clientId || "__none__"}
            onValueChange={(value) =>
              form.setClientId(value === "__none__" ? "" : value)
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="ללא שיוך" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">ללא שיוך</SelectItem>
              {form.clients
                .filter((client) =>
                  client.name
                    ?.toLowerCase()
                    .includes(clientSearch.toLowerCase()),
                )
                .map((client) => (
                  <SelectItem key={client.id} value={client.id}>
                    {client.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      )}
    </>
  );
}
