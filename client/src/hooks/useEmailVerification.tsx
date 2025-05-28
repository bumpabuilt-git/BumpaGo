import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';

export function useEmailVerification() {
  const [showEmailVerification, setShowEmailVerification] = useState(false);
  const [userNeedsVerification, setUserNeedsVerification] = useState(false);
  const { user } = useAuth();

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

  const handleEmailVerificationComplete = () => {
    setShowEmailVerification(false);
    setUserNeedsVerification(false);
  };

  return {
    showEmailVerification,
    userNeedsVerification,
    handleEmailVerificationComplete
  };
}