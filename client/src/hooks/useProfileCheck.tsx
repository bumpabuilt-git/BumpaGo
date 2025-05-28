import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useLocation } from 'wouter';
import { useQRCode } from '@/contexts/QRCodeContext';

export function useProfileCheck() {
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [checkingProfiles, setCheckingProfiles] = useState(false);
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { pendingItem } = useQRCode();

  useEffect(() => {
    const checkUserProfiles = async () => {
      if (user?.uid) {
        setCheckingProfiles(true);
        try {
          // First check if user information is complete
          const userResponse = await fetch(`/api/users/${user.uid}`);
          let needsUserInfo = false;
          
          if (userResponse.ok) {
            const userData = await userResponse.json();
            needsUserInfo = !userData.firstName?.trim() || !userData.lastName?.trim() || !userData.zipcode?.trim();
            console.log('User info check - needs info:', needsUserInfo);
          }

          const profilesResponse = await fetch(`/api/profiles/by-firebase/${user.uid}`);
          if (profilesResponse.ok) {
            const profiles = await profilesResponse.json();
            console.log('Profile check - found profiles:', profiles?.length || 0);
            
            if (!profiles || profiles.length === 0) {
              // User has no profiles, needs onboarding
              console.log('No profiles found - redirecting to onboarding');
              setNeedsOnboarding(true);
              
              // Check for QR code from URL or context
              const urlParams = new URLSearchParams(window.location.search);
              const qrFromUrl = urlParams.get('qr');
              const qrCode = qrFromUrl || pendingItem?.qrCode;
              
              if (qrCode) {
                console.log('Redirecting to onboarding with QR:', qrCode);
                setLocation(`/onboarding?qr=${qrCode}`);
              } else {
                console.log('Redirecting to onboarding');
                setLocation("/onboarding");
              }
            } else if (needsUserInfo) {
              // User has profiles but missing user info, send to onboarding for user info update
              console.log('User info incomplete - redirecting to onboarding for user update');
              setNeedsOnboarding(true);
              setLocation("/onboarding");
            } else {
              console.log('Profiles found and user info complete, user can stay on dashboard');
              setNeedsOnboarding(false);
            }
          } else if (profilesResponse.status === 404) {
            // 404 means no user or no profiles found - this is expected for new users
            console.log('No user or profiles found (404) - redirecting to onboarding');
            setNeedsOnboarding(true);
            if (pendingItem) {
              console.log('Redirecting to onboarding with QR:', pendingItem.qrCode);
              setLocation(`/onboarding?qr=${pendingItem.qrCode}`);
            } else {
              console.log('Redirecting to onboarding');
              setLocation("/onboarding");
            }
          } else {
            console.log('Profile check failed with status:', profilesResponse.status);
            setNeedsOnboarding(false);
          }
        } catch (error) {
          console.error('Error checking user profiles:', error);
          setNeedsOnboarding(false);
        } finally {
          setCheckingProfiles(false);
        }
      } else {
        setNeedsOnboarding(false);
        setCheckingProfiles(false);
      }
    };

    // Add a small delay to ensure email verification has completed
    const timer = setTimeout(checkUserProfiles, 800);
    return () => clearTimeout(timer);
  }, [user, setLocation, pendingItem]);

  return {
    needsOnboarding,
    checkingProfiles
  };
}