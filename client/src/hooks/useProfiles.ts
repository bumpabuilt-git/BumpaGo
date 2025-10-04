import { useQuery } from "@tanstack/react-query";
import type { Profile } from "@/types";

export function useProfiles(firebaseUid?: string) {
  return useQuery<Profile[]>({
    queryKey: [`/api/profiles/by-firebase/${firebaseUid}`],
    queryFn: () => fetch(`/api/profiles/by-firebase/${firebaseUid}`).then(res => res.json()),
    enabled: !!firebaseUid,
    staleTime: 30 * 1000, // Cache for 30 seconds
    // Removed 2-second polling - profiles are invalidated when mutations occur
  });
}
