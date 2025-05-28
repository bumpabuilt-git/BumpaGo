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

  // Check if user needs email verification
  useEffect(() => {
    const checkEmailVerification = async () => {
      if (user?.uid) {
        try {
          const response = await fetch(`/api/users/${user.uid}`);
          if (response.ok) {
            const userData = await response.json();
            console.log('Email verification check - userData:', userData);
            console.log('Email validated:', userData.emailValidated);
            
            // If user exists and email is not validated, show verification dialog
            if (userData && userData.emailValidated === false) {
              setUserNeedsVerification(true);
              setShowEmailVerification(true);
            } else {
              setUserNeedsVerification(false);
              setShowEmailVerification(false);
            }
          }
        } catch (error) {
          console.error('Error checking email verification status:', error);
        }
      } else {
        setUserNeedsVerification(false);
        setShowEmailVerification(false);
      }
    };

    // Add a small delay for new users coming from onboarding to ensure data is ready
    const timer = setTimeout(checkEmailVerification, 500);
    return () => clearTimeout(timer);
  }, [user]);

  const handleEmailVerificationComplete = async () => {
    setShowEmailVerification(false);
    setUserNeedsVerification(false);
    
    // Check if user needs onboarding (new user without profiles)
    if (user?.uid) {
      try {
        const profilesResponse = await fetch(`/api/profiles/${user.uid}`);
        if (profilesResponse.ok) {
          const profiles = await profilesResponse.json();
          if (!profiles || profiles.length === 0) {
            // New user needs onboarding
            if (pendingItem) {
              setLocation(`/onboarding?qr=${pendingItem.qrCode}`);
            } else {
              setLocation("/onboarding");
            }
          } else {
            // Existing user goes to dashboard
            if (pendingItem) {
              setLocation(`/dashboard?qr=${pendingItem.qrCode}`);
            } else {
              setLocation("/dashboard");
            }
          }
        }
      } catch (error) {
        console.error('Error checking user profiles:', error);
        // Default to dashboard if there's an error
        setLocation("/dashboard");
      }
    }
  };

  return {
    showEmailVerification,
    userNeedsVerification,
    handleEmailVerificationComplete
  };
}