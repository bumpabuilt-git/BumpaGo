import { useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";

export default function Collection() {
  const { qrCode } = useParams();
  const [, setLocation] = useLocation();
  const { user, loading } = useAuth();

  // When component mounts, redirect to home page with QR code
  useEffect(() => {
    if (loading) return; // Wait for auth to load
    
    if (qrCode) {
      console.log("Collection: Processing QR code:", qrCode);
      // Always redirect to home page with QR code, regardless of auth status
      console.log("Collection: Redirecting to home with QR:", qrCode);
      setLocation(`/?qr=${qrCode}`);
    }
  }, [qrCode, loading, setLocation]);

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