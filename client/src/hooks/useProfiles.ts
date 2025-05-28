import { useQuery } from "@tanstack/react-query";
import type { Profile } from "@/types";

export function useProfiles(firebaseUid?: string) {
  return useQuery<Profile[]>({
    queryKey: [`/api/profiles/by-firebase/${firebaseUid}`],
    queryFn: () => fetch(`/api/profiles/by-firebase/${firebaseUid}`).then(res => res.json()),
    enabled: !!firebaseUid,
    refetchInterval: 2000, // Refetch every 2 seconds to catch new profiles after onboarding
    refetchIntervalInBackground: false,
  });
}
