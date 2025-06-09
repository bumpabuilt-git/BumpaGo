import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, onAuthStateChanged } from "firebase/auth";
import { auth, signUpUser, signInUser, signOutUser } from "@/lib/firebase";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signUp: (email: string, password: string, dateOfBirth?: string, qrCode?: string, zipCode?: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Wait for Firebase to restore authentication state
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      console.log("Auth state changed:", user ? "User logged in" : "No user");
      setUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const signUp = async (email: string, password: string, dateOfBirth?: string, qrCode?: string, zipCode?: string) => {
    try {
      // Use the QR code passed as parameter, or fallback to URL
      const urlParams = new URLSearchParams(window.location.search);
      const qrFromUrl = urlParams.get('qr');
      const finalQRCode = qrCode || qrFromUrl; // Use parameter first, then URL
      console.log("AuthContext: QR code from parameter:", qrCode);
      console.log("AuthContext: QR code from URL:", qrFromUrl);
      console.log("AuthContext: Final QR code used:", finalQRCode);
      console.log("AuthContext: Full URL search params:", window.location.search);
      
      // First check if a user with this email already exists (guest user completing account)
      const checkResponse = await fetch('/api/users/check-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });
      
      if (checkResponse.ok) {
        const checkData = await checkResponse.json();
        
        if (checkData.exists && checkData.user && checkData.user.status === 'new') {
          // This is a guest user completing their account - create Firebase account and update existing record
          console.log("AuthContext: Guest user found, creating Firebase account and updating record");
          
          const userCredential = await signUpUser(email, password);
          
          await fetch(`/api/users/${checkData.user.id}`, {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              firebaseUid: userCredential.user.uid,
              status: 'active',
              dateOfBirth: dateOfBirth || "",
              zipcode: zipCode || "",
            }),
          });
          
          console.log("AuthContext: Guest user account completed successfully");
        } else if (checkData.exists) {
          // User already exists with active status - this shouldn't happen in normal flow
          throw new Error("An account with this email already exists. Please sign in instead.");
        } else {
          // New user - create Firebase account and user document
          console.log("AuthContext: New user, creating Firebase account and user document");
          
          const userCredential = await signUpUser(email, password);
          
          // Capture referral code from URL
          const referralCode = urlParams.get('ref');
          console.log("AuthContext: Referral code from URL:", referralCode);
          
          const userData = {
            firebaseUid: userCredential.user.uid,
            firstName: "", // Will be filled during onboarding
            lastName: "", // Will be filled during onboarding
            email: userCredential.user.email || email,
            dateOfBirth: dateOfBirth || "", // Date of birth from signup form
            zipcode: zipCode || "", // Zipcode from signup form
            qrCode: finalQRCode || undefined, // Include QR code if present
            referralCode: referralCode || undefined, // Include referral code if present
          };
          
          console.log("AuthContext: Creating new user document:", JSON.stringify(userData, null, 2));
          
          await fetch("/api/users", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(userData),
          });
        }
      } else {
        throw new Error("Failed to check existing user status");
      }
    } catch (error) {
      console.error("Error signing up:", error);
      throw error;
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      // Clear localStorage before signing in
      localStorage.removeItem('selectedUserId');
      localStorage.removeItem('selectedProfileId');
      localStorage.removeItem('guestCollections');
      
      await signInUser(email, password);
    } catch (error) {
      console.error("Error signing in:", error);
      throw error;
    }
  };

  const signOut = async () => {
    try {
      // Clear localStorage when signing out
      localStorage.removeItem('selectedUserId');
      localStorage.removeItem('selectedProfileId');
      localStorage.removeItem('guestCollections');
      
      await signOutUser();
    } catch (error) {
      console.error("Error signing out:", error);
      throw error;
    }
  };

  const value = {
    user,
    loading,
    signUp,
    signIn,
    signOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
