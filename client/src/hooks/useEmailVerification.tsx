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
          // Check for expired verification link parameter
          const urlParams = new URLSearchParams(window.location.search);
          const expiredFromUrl = urlParams.get('expired');
          
          if (expiredFromUrl === 'true') {
            // Handle expired link - automatically send new verification email
            console.log('Expired link detected, sending new verification email for user:', user.uid);
            try {
              const qrCode = urlParams.get('qr');
              console.log('Sending verification email with QR code:', qrCode);
              const verificationResponse = await fetch('/api/auth/send-validation-code', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ 
                  firebaseUid: user.uid,
                  qrCode: qrCode 
                }),
              });
              
              console.log('Verification email response status:', verificationResponse.status);
              if (verificationResponse.ok) {
                const responseData = await verificationResponse.json();
                console.log('Verification email response data:', responseData);
                
                // Clear expired parameter from URL
                const newUrl = window.location.pathname + (qrCode ? `?qr=${qrCode}` : '');
                window.history.replaceState({}, '', newUrl);
                
                // Show success toast
                const { toast } = await import('@/hooks/use-toast');
                toast({
                  title: "New Verification Email Sent",
                  description: "We've sent you a new verification email. Please check your inbox and click the link to continue.",
                  variant: "default",
                });
                
                // Show verification dialog
                setUserNeedsVerification(true);
                setShowEmailVerification(true);
                return;
              } else {
                const errorData = await verificationResponse.text();
                console.error('Failed to send verification email:', errorData);
              }
            } catch (error) {
              console.error('Error handling expired verification link:', error);
            }
          }

          // First check if user has profiles - if they do, they've already been through verification
          const profilesResponse = await fetch(`/api/profiles/by-firebase/${user.uid}`);
          if (profilesResponse.ok) {
            const profiles = await profilesResponse.json();
            if (profiles && profiles.length > 0) {
              console.log('User has profiles - skipping email verification');
              setUserNeedsVerification(false);
              setShowEmailVerification(false);
              return;
            }
          }
          
          // If no profiles, check email verification status
          const response = await fetch(`/api/users/${user.uid}`);
          if (response.ok) {
            const userData = await response.json();
            console.log('Email verification check - userData:', userData);
            console.log('Email validated:', userData.emailValidated);
            
            // Only show verification if user exists and email is explicitly false (not true or null)
            if (userData && userData.emailValidated === false) {
              console.log('User needs email verification - showing dialog');
              setUserNeedsVerification(true);
              setShowEmailVerification(true);
            } else {
              console.log('User email already verified or validation not needed');
              setUserNeedsVerification(false);
              setShowEmailVerification(false);
            }
          }
        } catch (error) {
          console.error('Error checking email verification status:', error);
          // On error, don't show verification dialog
          setUserNeedsVerification(false);
          setShowEmailVerification(false);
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