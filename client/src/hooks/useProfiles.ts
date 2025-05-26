import { useQuery } from "@tanstack/react-query";
import type { Profile } from "@/types";

export function useProfiles(firebaseUid?: string) {
  return useQuery<Profile>({
    queryKey: ["/api/profiles", firebaseUid],
    queryFn: () => fetch(`/api/profiles/${firebaseUid}`).then(res => res.json()),
    enabled: !!firebaseUid,
  });
}
