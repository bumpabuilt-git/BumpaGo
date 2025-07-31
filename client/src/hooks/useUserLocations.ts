import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";

interface Location {
  id: number;
  locationId: string;
  name: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  owners: number[];
  locationImageUrl?: string | null;
  logoUrl?: string | null;
  website?: string | null;
  phoneNumber?: string | null;
  facebookHandle?: string | null;
  instagramHandle?: string | null;
  lastUpdated: Date;
}

export function useUserLocations() {
  const { user } = useAuth();

  // Get current user data to get their user ID
  const { data: currentUser } = useQuery({
    queryKey: [`/api/users/by-firebase/${user?.uid}`],
    enabled: !!user?.uid,
  });

  // Get user's owned locations
  const { data: ownedLocations = [], isLoading, error } = useQuery<Location[]>({
    queryKey: [`/api/users/${currentUser?.id}/locations`],
    enabled: !!currentUser?.id,
    queryFn: async () => {
      const response = await fetch(`/api/users/${currentUser.id}/locations`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch owned locations");
      return response.json();
    },
  });

  return {
    ownedLocations,
    hasOwnedLocations: ownedLocations.length > 0,
    isLoading,
    error,
  };
}