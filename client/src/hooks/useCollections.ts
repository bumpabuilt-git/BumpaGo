import { useQuery } from "@tanstack/react-query";
import type { Collection } from "@/types";

export function useCollections(profileId?: number) {
  return useQuery<Collection[]>({
    queryKey: ["/api/collections", profileId],
    enabled: !!profileId,
  });
}
