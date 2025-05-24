import { useQuery } from "@tanstack/react-query";
import type { Collection } from "@/types";

export function useCollections(profileId?: number) {
  return useQuery<Collection[]>({
    queryKey: ["/api/collections", profileId],
    queryFn: () => fetch(`/api/collections/${profileId}`).then(res => res.json()),
    enabled: !!profileId,
  });
}
