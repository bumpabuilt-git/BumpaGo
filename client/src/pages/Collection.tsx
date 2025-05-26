import { useEffect } from "react";
import { useParams, useLocation } from "wouter";

export default function Collection() {
  const { qrCode } = useParams();
  const [, setLocation] = useLocation();

  // When component mounts, redirect to dashboard with QR code parameter
  useEffect(() => {
    if (qrCode) {
      setLocation(`/dashboard?qr=${qrCode}`);
    }
  }, [qrCode, setLocation]);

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