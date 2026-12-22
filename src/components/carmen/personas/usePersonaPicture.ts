import { useQuery } from "@tanstack/react-query";
import { useOptionalTenant } from "@/contexts/TenantContext";
import {
  signProfileImage,
  signedProfileImageQueryOptions,
} from "@/lib/profileAvatars";

/** A link to show a character picture of the current org, or null while none. */
export function usePersonaPicture(path: string | null | undefined) {
  const tenantId = useOptionalTenant()?.currentTenantId;
  const query = useQuery({
    queryKey: ["carmen-persona-picture", tenantId, path],
    enabled: !!tenantId && !!path,
    ...signedProfileImageQueryOptions(),
    queryFn: () => signProfileImage(tenantId ?? "", path),
  });
  return path ? (query.data ?? null) : null;
}
