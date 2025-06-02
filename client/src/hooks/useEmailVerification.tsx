import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLocation } from 'wouter';
import { useQRCode } from '@/contexts/QRCodeContext';

export function useEmailVerification() {
  const [showEmailVerification, setShowEmailVerification] = useState(false);
  const [userNeedsVerification, setUserNeedsVerification] = useState(false);
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { pendingItem } = useQRCode();

  // Email verification is disabled - all users are automatically validated
  useEffect(() => {
    if (user?.uid) {
      console.log('Email verification disabled - all users auto-validated');
      setUserNeedsVerification(false);
      setShowEmailVerification(false);
    }
  }, [user]);

  const handleEmailVerificationComplete = async () => {
    setShowEmailVerification(false);
    setUserNeedsVerification(false);
    
    // Check if user needs onboarding (new user without profiles)
    if (user?.uid) {
      try {
        const profilesResponse = await fetch(`/api/profiles/by-firebase/${user.uid}`);
        if (profilesResponse.ok) {
          const profiles = await profilesResponse.json();
          if (!profiles || profiles.length === 0) {
            // New user needs onboarding
            // Check for QR code from URL or context
            const urlParams = new URLSearchParams(window.location.search);
            const qrFromUrl = urlParams.get('qr');
            const qrCode = qrFromUrl || pendingItem?.qrCode;
            
            if (qrCode) {
              setLocation(`/onboarding?qr=${qrCode}`);
            } else {
              setLocation("/onboarding");
            }
          } else {
            // Existing user goes to dashboard
            // Check for QR code from URL or context
            const urlParams = new URLSearchParams(window.location.search);
            const qrFromUrl = urlParams.get('qr');
            const qrCode = qrFromUrl || pendingItem?.qrCode;
            
            if (qrCode) {
              setLocation(`/dashboard?qr=${qrCode}`);
            } else {
              setLocation("/dashboard");
            }
          }
        }
      } catch (error) {
        console.error('Error checking user profiles:', error);
        setLocation("/dashboard");
      }
    }
  };

  return {
    showEmailVerification,
    userNeedsVerification,
    handleEmailVerificationComplete,
  };
}