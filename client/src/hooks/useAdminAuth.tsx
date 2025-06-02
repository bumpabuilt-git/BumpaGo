import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";

export function useAdminAuth() {
  const { user, loading: authLoading } = useAuth();

  const { data: userData, isLoading: userDataLoading } = useQuery({
    queryKey: ["/api/users", user?.uid],
    queryFn: () => fetch(`/api/users/by-firebase/${user?.uid}`).then(res => res.json()),
    enabled: !!user?.uid,
  });

  const isAdmin = userData?.roles?.includes("admin") || false;
  const isModerator = userData?.roles?.includes("moderator") || false;
  const isAdminOrModerator = isAdmin || isModerator;
  const loading = authLoading || userDataLoading;

  return {
    user,
    userData,
    isAdmin,
    isModerator,
    isAdminOrModerator,
    loading,
    isAuthenticated: !!user,
  };
}