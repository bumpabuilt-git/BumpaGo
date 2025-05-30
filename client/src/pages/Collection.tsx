import { useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";

export default function Collection() {
  const { qrCode } = useParams();
  const [, setLocation] = useLocation();
  const { user, loading } = useAuth();

  // When component mounts, redirect based on authentication status
  useEffect(() => {
    if (loading) return; // Wait for auth to load
    
    if (qrCode) {
      console.log("Collection: Processing QR code:", qrCode);
      if (user) {
        // User is authenticated, redirect to dashboard
        console.log("Collection: User authenticated, redirecting to dashboard with QR:", qrCode);
        setLocation(`/dashboard?qr=${qrCode}`);
      } else {
        // User is not authenticated, redirect to login with QR code
        const redirectUrl = `/login?qr=${qrCode}`;
        console.log("Collection: User not authenticated, redirecting to login with QR:", qrCode);
        console.log("Collection: Redirect URL:", redirectUrl);
        console.log("Collection: Current URL before redirect:", window.location.href);
        window.location.href = redirectUrl;
      }
    }
  }, [qrCode, user, loading, setLocation]);

  // Return a simple loading state while redirecting
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
        <p className="text-gray-600">Redirecting...</p>
      </div>
    </div>
  );
}