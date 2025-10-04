import { Switch, Route, useLocation } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { lazy } from "react";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./contexts/AuthContext";
import { QRCodeProvider } from "./contexts/QRCodeContext";

import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import AuthAction from "@/pages/AuthAction";
import NewDashboard from "@/pages/NewDashboard";
import Collection from "@/pages/Collection";
import Moderation from "@/pages/Moderation";
import Raffle from "@/pages/Raffle";
import PrintMap from "@/pages/PrintMap";
import Admin from "@/pages/Admin";
import ManageLocations from "@/pages/ManageLocations";
import ManageUsers from "@/pages/ManageUsers";
import ManageItems from "@/pages/ManageItems";
import ManageHunts from "@/pages/ManageHunts";
import ManageRewards from "@/pages/ManageRewards";
import RewardQRManager from "@/pages/RewardQRManager";
import ContentEditor from "@/pages/ContentEditor";
import EmailTest from "@/pages/EmailTest";
import AdminReferrals from "@/pages/AdminReferrals";
import CollectionValidation from "@/pages/CollectionValidation";
import GrandPrizeSelection from "@/pages/GrandPrizeSelection";
import Reports from "@/pages/Reports";
import DataCleanup from "@/pages/DataCleanup";
import CollectionModeration from "@/pages/CollectionModeration";
import RaffleEntryModeration from "@/pages/RaffleEntryModeration";
import ManageMenuLinks from "@/pages/ManageMenuLinks";
import ShopifySync from "@/pages/ShopifySync";
import Partners from "@/pages/admin/Partners";
import KlaviyoTest from "@/pages/KlaviyoTest";
import CollectorMap from "@/pages/CollectorMap";
import LeaderboardManagement from "@/pages/LeaderboardManagement";
import RedeemRewards from "@/pages/RedeemRewards";
import TermsOfService from "@/pages/TermsOfService";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import { Preferences } from "@/pages/Preferences";
import BusinessPartnership from "@/pages/BusinessPartnership";
import YourRewards from "@/pages/YourRewards";
import NotFound from "@/pages/not-found";
import { useAuth } from "@/contexts/AuthContext";
import { useQRCode } from "@/contexts/QRCodeContext";
import PasswordResetDialog from "@/components/PasswordResetDialog";
import EmailVerificationDialog from "@/components/EmailVerificationDialog";
import MetaTags from "@/components/MetaTags";
import { usePasswordReset } from "@/hooks/usePasswordReset";
import { useEmailVerification } from "@/hooks/useEmailVerification";
import { useProfileCheck } from "@/hooks/useProfileCheck";
import { useHeartbeat } from "@/hooks/useHeartbeat";
import { useEffect } from "react";

// Protected Route wrapper component
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (!user) {
      // If we're on a collection route, preserve the QR code in the redirect
      if (location.startsWith('/collect/')) {
        const qrCode = location.split('/collect/')[1];
        setLocation(`/?qr=${qrCode}`);
      } else {
        setLocation("/");
      }
    }
  }, [user, setLocation, location]);

  if (!user) {
    return null; // Return nothing while redirecting
  }

  return <>{children}</>;
}

function Router() {
  const { loading, user } = useAuth();
  const { showPasswordReset, handlePasswordResetComplete } = usePasswordReset();
  const { showEmailVerification, handleEmailVerificationComplete } = useEmailVerification();
  const { needsOnboarding, checkingProfiles } = useProfileCheck();
  const { setPendingQRCode, setPendingItem, pendingItem } = useQRCode();
  const [location, setLocation] = useLocation();
  
  // Initialize heartbeat system for logged-in users
  useHeartbeat();

  // Check for QR code, email verification, and redirect in URL when app loads
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const qrFromUrl = urlParams.get('qr');
    const verified = urlParams.get('verified');
    const redirect = urlParams.get('redirect');
    
    console.log("App.tsx: URL check - current URL:", window.location.href);
    console.log("App.tsx: URL check - QR from URL:", qrFromUrl);
    console.log("App.tsx: URL check - verified param:", verified);
    console.log("App.tsx: URL check - redirect param:", redirect);
    
    // Handle email verification - just clear the parameter, the redirect already happened
    if (verified === 'true') {
      console.log("App.tsx: Email verification completed, clearing verification parameter");
      // Clear the verification parameter from URL
      const newUrl = new URL(window.location.href);
      newUrl.searchParams.delete('verified');
      window.history.replaceState({}, '', newUrl.toString());
    }
    
    // Handle redirect parameter for non-authenticated users
    if (redirect && !user) {
      console.log("App.tsx: Found redirect parameter for non-authenticated user, storing for post-login:", redirect);
      localStorage.setItem('pendingRedirect', redirect);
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

  // When user logs in, handle pending redirects (preferences page from unsubscribe link) or QR codes
  useEffect(() => {
    if (user) {
      const pendingRedirect = localStorage.getItem('pendingRedirect');
      
      if (pendingRedirect) {
        console.log("App: User logged in with pending redirect, navigating to:", pendingRedirect);
        localStorage.removeItem('pendingRedirect');
        // Clear redirect parameter from URL
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.delete('redirect');
        window.history.replaceState({}, '', newUrl.toString());
        // Navigate to the intended page using SPA navigation
        setLocation(`/${pendingRedirect}`);
      } else if (location !== '/') {
        // Use the original pending QR code (with reward suffix if applicable) instead of the item's base QR code
        const originalQrCode = localStorage.getItem('pendingQrCode');
        const fallbackQrCode = pendingItem?.qrCode;
        const qrCodeToUse = originalQrCode || fallbackQrCode;
        
        if (qrCodeToUse) {
          console.log("App: User logged in with pending QR code, navigating to home:", qrCodeToUse);
          console.log("App: Using original QR code from localStorage:", originalQrCode, "fallback:", fallbackQrCode);
          // Navigate using SPA navigation instead of hard reload
          setLocation(`/?qr=${qrCodeToUse}`);
        }
      } else {
        console.log("App: User logged in but already on home page, no navigation needed");
      }
    }
  }, [user, pendingItem, location, setLocation]);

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
    <>
      <MetaTags />
      <Switch>

      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/auth-action" component={AuthAction} />
      <Route path="/preferences" component={Preferences} />
      <Route path="/partners" component={BusinessPartnership} />
      <Route path="/your-rewards">
        <ProtectedRoute>
          <YourRewards />
        </ProtectedRoute>
      </Route>
      <Route path="/" component={NewDashboard} />
      <Route path="/dashboard" component={NewDashboard} />
      <Route path="/collect/:qrCode" component={Collection} />
      <Route path="/moderation">
        <ProtectedRoute>
          <Moderation />
        </ProtectedRoute>
      </Route>
      <Route path="/raffle">
        <ProtectedRoute>
          <Raffle />
        </ProtectedRoute>
      </Route>
      <Route path="/print-map">
        <ProtectedRoute>
          <PrintMap />
        </ProtectedRoute>
      </Route>
      <Route path="/admin">
        <ProtectedRoute>
          <Admin />
        </ProtectedRoute>
      </Route>
      <Route path="/admin-tools">
        <ProtectedRoute>
          <Admin />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/locations">
        <ProtectedRoute>
          <ManageLocations />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/users">
        <ProtectedRoute>
          <ManageUsers />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/items">
        <ProtectedRoute>
          <ManageItems />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/rewards">
        <ProtectedRoute>
          <ManageRewards />
        </ProtectedRoute>
      </Route>
      <Route path="/rewards-manager">
        <ProtectedRoute>
          <RewardQRManager />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/collections">
        <ProtectedRoute>
          <ManageHunts />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/content">
        <ProtectedRoute>
          <ContentEditor />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/content-editor">
        <ProtectedRoute>
          <ContentEditor />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/email-test">
        <ProtectedRoute>
          <EmailTest />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/referrals">
        <ProtectedRoute>
          <AdminReferrals />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/collection-validation">
        <ProtectedRoute>
          <CollectionValidation />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/grand-prize-selection">
        <ProtectedRoute>
          <GrandPrizeSelection />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/reports">
        <ProtectedRoute>
          <Reports />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/data-cleanup">
        <ProtectedRoute>
          <DataCleanup />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/collection-moderation">
        <ProtectedRoute>
          <CollectionModeration />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/raffle-moderation">
        <ProtectedRoute>
          <RaffleEntryModeration />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/menu-links">
        <ProtectedRoute>
          <ManageMenuLinks />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/shopify">
        <ProtectedRoute>
          <ShopifySync />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/partners">
        <ProtectedRoute>
          <Partners />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/klaviyo">
        <ProtectedRoute>
          <KlaviyoTest />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/collector-map">
        <ProtectedRoute>
          <CollectorMap />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/leaderboard">
        <ProtectedRoute>
          <LeaderboardManagement />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/redeem-rewards">
        <ProtectedRoute>
          <RedeemRewards />
        </ProtectedRoute>
      </Route>
      <Route path="/terms-of-service" component={TermsOfService} />
      <Route path="/privacy-policy" component={PrivacyPolicy} />
      <Route path="/" component={NewDashboard} />
      <Route component={NotFound} />
    </Switch>
    </>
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
