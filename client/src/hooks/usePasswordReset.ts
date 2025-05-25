import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";

interface User {
  id: number;
  firebaseUid: string;
  firstName: string;
  lastName: string;
  email: string;
  zipcode: string;
  roles: string[];
  status: string;
  requiresPasswordReset: boolean;
  createdAt: Date;
}

export function usePasswordReset() {
  const { user } = useAuth();
  const [showPasswordReset, setShowPasswordReset] = useState(false);

  // Fetch user data to check if password reset is required
  const { data: userData } = useQuery({
    queryKey: ["/api/users", user?.uid],
    queryFn: async () => {
      if (!user?.uid) return null;
      
      const response = await fetch(`/api/users/${user.uid}`, {
        credentials: "include",
      });
      
      if (!response.ok) return null;
      return response.json() as User;
    },
    enabled: !!user?.uid,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    console.log("Password reset check - userData:", userData);
    console.log("Requires password reset:", userData?.requiresPasswordReset);
    if (userData?.requiresPasswordReset) {
      console.log("Setting showPasswordReset to true");
      setShowPasswordReset(true);
    }
  }, [userData]);

  const handlePasswordResetComplete = () => {
    setShowPasswordReset(false);
  };

  return {
    showPasswordReset,
    handlePasswordResetComplete,
    requiresPasswordReset: userData?.requiresPasswordReset || false,
  };
}