import { Switch, Route } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { lazy } from "react";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./contexts/AuthContext";
import { QRCodeProvider } from "./contexts/QRCodeContext";
import Login from "@/pages/Login";
import Onboarding from "@/pages/Onboarding";
import Dashboard from "@/pages/Dashboard";
import Collection from "@/pages/Collection";
import Moderation from "@/pages/Moderation";
import Raffle from "@/pages/Raffle";
import PrintMap from "@/pages/PrintMap";
import Admin from "@/pages/Admin";
import ManageLocations from "@/pages/ManageLocations";
import ManageUsers from "@/pages/ManageUsers";
import ManageItems from "@/pages/ManageItems";
import ManageHunts from "@/pages/ManageHunts";
import EmailTest from "@/pages/EmailTest";
import TermsOfService from "@/pages/TermsOfService";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import NotFound from "@/pages/not-found";
import { useAuth } from "@/contexts/AuthContext";
import { useQRCode } from "@/contexts/QRCodeContext";
import PasswordResetDialog from "@/components/PasswordResetDialog";
import EmailVerificationDialog from "@/components/EmailVerificationDialog";
import { usePasswordReset } from "@/hooks/usePasswordReset";
import { useEmailVerification } from "@/hooks/useEmailVerification";
import { useProfileCheck } from "@/hooks/useProfileCheck";
import { useEffect } from "react";

function Router() {
  const { loading, user } = useAuth();
  const { showPasswordReset, handlePasswordResetComplete } = usePasswordReset();
  const { showEmailVerification, handleEmailVerificationComplete } = useEmailVerification();
  const { needsOnboarding, checkingProfiles } = useProfileCheck();
  const { setPendingQRCode, setPendingItem, pendingItem } = useQRCode();

  // Check for QR code and email verification redirect in URL when app loads
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const qrFromUrl = urlParams.get('qr');
    const verified = urlParams.get('verified');
    const redirectTo = urlParams.get('redirect');
    
    // Handle email verification redirect
    if (verified === 'true' && redirectTo && user) {
      console.log("App.tsx: Email verified, redirecting to:", redirectTo);
      // Clear the verification parameters from URL
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('verified');
      newUrl.searchParams.delete('redirect');
      
      // Redirect to the appropriate page
      if (redirectTo === 'onboarding') {
        if (qrFromUrl) {
          window.location.href = `/onboarding?qr=${qrFromUrl}`;
        } else {
          window.location.href = '/onboarding';
        }
      } else if (redirectTo === 'dashboard') {
        if (qrFromUrl) {
          window.location.href = `/dashboard?qr=${qrFromUrl}`;
        } else {
          window.location.href = '/dashboard';
        }
      }
      return;
    }
    
    // Handle QR codes for both authenticated and non-authenticated users
    if (qrFromUrl && !user) {
      console.log("App.tsx: Found QR code for non-authenticated user, storing in localStorage:", qrFromUrl);
      // Store QR code in localStorage for Dashboard to process after authentication
      localStorage.setItem('pendingQrCode', qrFromUrl);
      setPendingQRCode(qrFromUrl);
      
      // Fetch item information to show on login screen
      const fetchItemInfo = async () => {
        try {
          const response = await fetch(`/api/items/by-qr/${qrFromUrl}`);
          if (response.ok) {
            const item = await response.json();
            setPendingItem(item);
          }
        } catch (error) {
          console.error("Error fetching item info for QR code:", error);
        }
      };
      
      fetchItemInfo();
      
      // Keep QR parameter in URL - don't clear it
    } else if (qrFromUrl && user) {
      console.log("App.tsx: Found QR code for authenticated user, storing for Dashboard:", qrFromUrl);
      // Store in localStorage so Dashboard can process it
      localStorage.setItem('pendingQrCode', qrFromUrl);
      // Keep QR parameter in URL - don't clear it
    }
  }, [user, setPendingQRCode, setPendingItem]);

  // When user logs in and we have a pending QR code, redirect to dashboard with QR
  useEffect(() => {
    if (user && pendingItem?.qrCode && window.location.pathname !== '/dashboard') {
      console.log("App: User logged in with pending QR code, redirecting to dashboard:", pendingItem.qrCode);
      window.location.href = `/dashboard?qr=${pendingItem.qrCode}`;
    }
  }, [user, pendingItem]);

  // Clear QR context when user logs out
  useEffect(() => {
    if (!user) {
      console.log("App: User logged out, clearing QR context");
      setPendingQRCode(null);
      setPendingItem(null);
      localStorage.removeItem('pendingQrCode');
    }
  }, [user, setPendingQRCode, setPendingItem]);

  // Skip profile checking loading screen if we have a QR code - go directly to dashboard
  const urlParams = new URLSearchParams(window.location.search);
  const hasQRCode = urlParams.has('qr');
  
  if (loading || (checkingProfiles && !hasQRCode)) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">
            {loading ? "Loading..." : "Checking your profile..."}
          </p>
        </div>
      </div>
    );
  }

  // Show password reset dialog for authenticated users who need to reset their password
  if (user && showPasswordReset) {
    return (
      <>
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900" />
        <PasswordResetDialog
          isOpen={showPasswordReset}
          onComplete={handlePasswordResetComplete}
        />
      </>
    );
  }

  // Show email verification dialog for authenticated users who need to verify their email
  if (user && showEmailVerification) {
    return (
      <>
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900" />
        <EmailVerificationDialog
          isOpen={showEmailVerification}
          onVerificationComplete={handleEmailVerificationComplete}
        />
      </>
    );
  }

  return (
    <Switch>
      <Route path="/" component={Login} />
      <Route path="/login" component={Login} />
      <Route path="/onboarding" component={Onboarding} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/collect/:qrCode" component={Collection} />
      <Route path="/moderation" component={Moderation} />
      <Route path="/raffle" component={Raffle} />
      <Route path="/print-map" component={PrintMap} />
      <Route path="/admin" component={Admin} />
      <Route path="/admin-tools" component={Admin} />
      <Route path="/admin/locations" component={ManageLocations} />
      <Route path="/admin/users" component={ManageUsers} />
      <Route path="/admin/items" component={ManageItems} />
      <Route path="/admin/collections" component={ManageHunts} />
      <Route path="/admin/email-test" component={EmailTest} />
      <Route path="/terms-of-service" component={TermsOfService} />
      <Route path="/privacy-policy" component={PrivacyPolicy} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <QRCodeProvider>
          <TooltipProvider>
            <Toaster />
            <Router />
          </TooltipProvider>
        </QRCodeProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
