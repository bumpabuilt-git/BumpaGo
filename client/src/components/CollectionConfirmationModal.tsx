import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogOverlay, DialogPortal } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, Search, User, Plus, Clock, HelpCircle, MapPin, Mail, ArrowLeft, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { useQRCode } from "@/contexts/QRCodeContext";
import { Location, Item, Profile, Collection, Hunt } from "@shared/schema";
import bumpaBuiltLogo from "@assets/bumpa built toolbox only.png";
import { createUserWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import ManageHunters from "@/components/ManageHunters";
import { getEndOfDayET, isDateInFuture } from "@/lib/dateUtils";

// Countdown component for scheduled items
function CountdownTimer({ scheduledReleaseDate }: { scheduledReleaseDate: any }) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: false });

  useEffect(() => {
    if (!scheduledReleaseDate) return;

    // Handle Firebase Timestamp conversion
    let targetDate: Date;
    if (scheduledReleaseDate._seconds) {
      targetDate = new Date(scheduledReleaseDate._seconds * 1000);
    } else {
      targetDate = new Date(scheduledReleaseDate);
    }

    const calculateTimeLeft = () => {
      // Get current time in Eastern Time
      const now = new Date();
      const easternNow = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
      
      // Convert target date to Eastern Time for comparison
      const easternTarget = new Date(targetDate.toLocaleString("en-US", {timeZone: "America/New_York"}));
      
      const difference = easternTarget.getTime() - easternNow.getTime();

      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
        // Use sessionStorage to prevent multiple refreshes
        const refreshKey = `refresh_${scheduledReleaseDate._seconds || targetDate.getTime()}`;
        if (!sessionStorage.getItem(refreshKey)) {
          sessionStorage.setItem(refreshKey, 'true');
          window.location.reload();
        }
        return;
      }

      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((difference % (1000 * 60)) / 1000);

      setTimeLeft({ days, hours, minutes, seconds, isExpired: false });
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [scheduledReleaseDate]);

  if (timeLeft.isExpired) {
    return null;
  }

  return (
    <div className="text-center">
      <div className="text-sm font-bold text-black mb-1">Coming Soon!</div>
      <div className="text-sm text-black font-medium">
        {timeLeft.days > 0 && `${timeLeft.days}d `}
        {String(timeLeft.hours).padStart(2, '0')}:
        {String(timeLeft.minutes).padStart(2, '0')}:
        {String(timeLeft.seconds).padStart(2, '0')}
      </div>
    </div>
  );
}

interface CollectionConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: Item | null;
  location: Location | null;
  profileId: number;
  profiles: Profile[];
  onCollect: (profileId: number, withPhoto: boolean) => void;
  onCameraCapture: () => void;
  onProfileChange: (profileId: number) => void;
  isCollecting: boolean;
  fromQRScan?: boolean; // New prop to indicate if modal was opened from QR scan
  isPreviewMode?: boolean; // New prop to show scheduled items in released state
}

export default function CollectionConfirmationModal({
  isOpen,
  onClose,
  item,
  location,
  profileId,
  profiles,
  onCollect,
  onCameraCapture,
  onProfileChange,
  isCollecting,
  fromQRScan = false,
  isPreviewMode = false
}: CollectionConfirmationModalProps) {
  const [showCamera, setShowCamera] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [selectedProfileId, setSelectedProfileId] = useState(profileId);
  const [showManageCollectors, setShowManageCollectors] = useState(false);
  const [guestEmail, setGuestEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [showEmailTooltip, setShowEmailTooltip] = useState(false);
  const [showAgeVerification, setShowAgeVerification] = useState(false);
  const [birthMonth, setBirthMonth] = useState("");
  const [birthDay, setBirthDay] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [ageError, setAgeError] = useState("");
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  
  // Find the selected profile for button text
  const selectedProfile = Array.isArray(profiles) ? profiles.find(profile => profile.id === selectedProfileId) : null;
  const [showCollectorInfo, setShowCollectorInfo] = useState(false);
  const [collectorFirstName, setCollectorFirstName] = useState("");
  const [collectorLastInitial, setCollectorLastInitial] = useState("");
  const [collectorError, setCollectorError] = useState("");
  const [showPasswordCreation, setShowPasswordCreation] = useState(false);
  const [showPasswordLogin, setShowPasswordLogin] = useState(false);
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [showResetSent, setShowResetSent] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [isCreatingAccount, setIsCreatingAccount] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [zipCode, setZipCode] = useState("");
  const [isSubmittingGuestCollection, setIsSubmittingGuestCollection] = useState(false);
  const justAuthenticatedRef = useRef(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { clearPendingData } = useQRCode();

  // Email validation function
  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  // Handle email input change
  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const email = e.target.value;
    setGuestEmail(email);
    
    if (email && !validateEmail(email)) {
      setEmailError("Please enter a valid email address");
    } else {
      setEmailError("");
    }
  };

  // Age validation function
  const validateAge = (month: string, day: string, year: string) => {
    if (!month || !day || !year) return false;
    
    const birthDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
    const today = new Date();
    const age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      return age - 1 >= 13;
    }
    return age >= 13;
  };

  // Password validation function
  const validatePasswords = () => {
    if (!password || !passwordConfirmation) {
      setPasswordError("Both password fields are required");
      return false;
    }
    if (password.length < 6) {
      setPasswordError("Password must be at least 6 characters long");
      return false;
    }
    if (password !== passwordConfirmation) {
      setPasswordError("Passwords do not match");
      return false;
    }
    setPasswordError("");
    return true;
  };

  // Handle password creation for returning guest users
  const handlePasswordCreation = async () => {
    if (!validatePasswords()) {
      return;
    }

    setIsCreatingAccount(true);
    setPasswordError("");

    try {
      // Store QR code in localStorage before authentication
      const urlParams = new URLSearchParams(window.location.search);
      const qrFromUrl = urlParams.get('qr');
      if (qrFromUrl) {
        localStorage.setItem('pendingQRCode', qrFromUrl);
        console.log("CollectionConfirmationModal: Stored QR code from URL in localStorage before creating account:", qrFromUrl);
      }

      // Create Firebase authentication account
      const userCredential = await createUserWithEmailAndPassword(auth, guestEmail, password);
      const firebaseUser = userCredential.user;

      // Update user status to "active" in the backend
      const response = await fetch('/api/users/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: guestEmail,
          firebaseUid: firebaseUser.uid,
          zipcode: zipCode
        })
      });

      if (!response.ok) {
        throw new Error('Failed to activate user account');
      }

      toast({
        title: "Account Created!",
        description: "Your account has been set up successfully.",
      });

      // Hide the password creation form and let the modal transition to authenticated state
      // The user state will update automatically and show the profile selector
      console.log("User account created successfully - keeping modal open");
      justAuthenticatedRef.current = true;
      setShowPasswordCreation(false);
      setPassword("");
      setPasswordConfirmation("");
      setPasswordError("");

    } catch (error: any) {
      console.error("Error creating account:", error);
      setPasswordError(error.message || "Failed to create account. Please try again.");
    } finally {
      setIsCreatingAccount(false);
    }
  };

  // Handle password login for returning users
  const handlePasswordLogin = async () => {
    if (!password.trim()) {
      setPasswordError("Please enter your password");
      return;
    }

    setIsLoggingIn(true);
    setPasswordError("");

    try {
      const { signInWithEmailAndPassword } = await import("firebase/auth");
      const { auth } = await import("../lib/firebase");

      // Store QR code in localStorage before authentication
      const urlParams = new URLSearchParams(window.location.search);
      const qrFromUrl = urlParams.get('qr');
      if (qrFromUrl) {
        localStorage.setItem('pendingQRCode', qrFromUrl);
        console.log("CollectionConfirmationModal: Stored QR code from URL in localStorage before login:", qrFromUrl);
      }

      // Sign in the user with Firebase
      await signInWithEmailAndPassword(auth, guestEmail, password);

      toast({
        title: "Logged In!",
        description: "Welcome back! You're now logged in.",
      });

      // Hide the login form and let the modal transition to authenticated state
      // The user state will update automatically and show the profile selector
      console.log("User logged in successfully - keeping modal open");
      justAuthenticatedRef.current = true;
      setShowPasswordLogin(false);
      setPassword("");
      setPasswordError("");

    } catch (error: any) {
      console.error("Error logging in:", error);
      if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
        setPasswordError("Incorrect password. Please try again.");
      } else if (error.code === 'auth/user-not-found') {
        setPasswordError("No account found with this email.");
      } else {
        setPasswordError(error.message || "Failed to log in. Please try again.");
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Handle password reset
  const handlePasswordReset = async () => {
    if (!guestEmail || !validateEmail(guestEmail)) {
      setPasswordError("Please provide a valid email address");
      return;
    }

    setIsSendingReset(true);
    setPasswordError("");

    try {
      await sendPasswordResetEmail(auth, guestEmail);
      
      toast({
        title: "Password Reset Sent",
        description: "Check your email for instructions to reset your password.",
      });

      // Show success screen
      setShowResetSent(true);
      setShowPasswordReset(false);
      
    } catch (error: any) {
      console.error("Error sending password reset:", error);
      if (error.code === 'auth/user-not-found') {
        setPasswordError("No account found with this email address.");
      } else if (error.code === 'auth/invalid-email') {
        setPasswordError("Please enter a valid email address.");
      } else {
        setPasswordError(error.message || "Failed to send reset email. Please try again.");
      }
    } finally {
      setIsSendingReset(false);
    }
  };

  // Handle email checking and age verification
  const handleEmailSubmit = async () => {
    if (!guestEmail || !validateEmail(guestEmail)) {
      setEmailError("Please enter a valid email address");
      return;
    }

    setIsCheckingEmail(true);
    try {
      const response = await fetch("/api/users/check-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: guestEmail }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.exists) {
          // Check if user has "new" status (returning guest user)
          if (data.user && data.user.status === "new") {
            console.log("Returning guest user found, showing password creation");
            setShowPasswordCreation(true);
          } else {
            // User exists with active status, show password login
            console.log("Active user exists, showing password login");
            setShowPasswordLogin(true);
          }
        } else {
          // User doesn't exist, show age verification
          console.log("User doesn't exist, showing age verification");
          setShowAgeVerification(true);
        }
      } else {
        throw new Error("Failed to check email");
      }
    } catch (error) {
      console.error("Error checking email:", error);
      toast({
        title: "Error",
        description: "Failed to verify email. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsCheckingEmail(false);
    }
  };

  // Handle age verification and show collector info form
  const handleAgeVerification = () => {
    if (!validateAge(birthMonth, birthDay, birthYear)) {
      setAgeError("You must be 13 years or older to collect items");
      return;
    }
    
    setAgeError("");
    console.log("Age verified, showing collector info form");
    setShowCollectorInfo(true);
  };

  // Handle collector info validation and proceed with guest collection
  const handleCollectorInfo = async () => {
    if (!collectorFirstName.trim()) {
      setCollectorError("Please enter a first name");
      return;
    }
    if (!collectorLastInitial.trim()) {
      setCollectorError("Please enter a last initial");
      return;
    }
    
    if (isSubmittingGuestCollection) {
      return; // Prevent duplicate submissions
    }
    
    setCollectorError("");
    setIsSubmittingGuestCollection(true);
    console.log("Collector info validated, creating guest user and collection");
    
    try {
      // Capture referral code from URL parameters
      const urlParams = new URLSearchParams(window.location.search);
      const referralCode = urlParams.get('ref');
      
      const guestCollectionData = {
        email: guestEmail,
        birthMonth,
        birthDay,
        birthYear,
        collectorFirstName,
        collectorLastInitial,
        itemId: item?.id,
        referralCode: referralCode || undefined
      };

      console.log("Creating guest collection with data:", guestCollectionData);

      const response = await fetch('/api/collections/guest', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(guestCollectionData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create collection');
      }

      const result = await response.json();
      console.log("Guest collection created successfully:", result);
      
      // Store guest collection data in localStorage for dashboard display
      const guestCollections = JSON.parse(localStorage.getItem('guestCollections') || '[]');
      const newGuestCollection = {
        itemId: item?.id,
        itemName: item?.name,
        itemImageUrl: item?.imageUrl,
        collectorName: `${collectorFirstName} ${collectorLastInitial}`,
        collectedAt: new Date().toISOString(),
        userId: result.userId,
        profileId: result.profileId,
        collectionId: result.collectionId
      };
      guestCollections.push(newGuestCollection);
      localStorage.setItem('guestCollections', JSON.stringify(guestCollections));
      
      // Invalidate all relevant queries to refresh the dashboard in real-time
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/collections'] });
      queryClient.invalidateQueries({ queryKey: ['/api/profiles/all'] });
      
      // Show success message
      toast({
        title: "Item collected!",
        description: `Successfully collected ${item?.name} for ${collectorFirstName} ${collectorLastInitial}.`,
      });
      
      // Close the modal
      window.location.href = "/";
      
    } catch (error: any) {
      console.error("Error creating guest collection:", error);
      
      // Handle rate limiting error specifically
      if (error.message && error.message.includes("Please wait before submitting again")) {
        setCollectorError("Please wait a moment before trying again. We're processing your previous submission.");
      } else {
        setCollectorError("Failed to collect item. Please try again.");
      }
    } finally {
      setIsSubmittingGuestCollection(false);
    }
  };

  // Get all items to calculate global collection count
  const { data: allItems = [] } = useQuery<Item[]>({
    queryKey: ['/api/admin/items'],
    enabled: !!item
  });

  // Get all collections to calculate global collection count
  const { data: allCollections = [] } = useQuery<Collection[]>({
    queryKey: ['/api/admin/collections'],
    enabled: !!item
  });

  // Get hunt data to show hunt name in banner (using same endpoint as dashboard)
  const { data: allHunts = [], isLoading: huntsLoading } = useQuery<Hunt[]>({
    queryKey: ['/api/admin/hunts']
  });

  // Find the hunt for this specific item using the item's huntId
  const itemHunt = allHunts.find((hunt: Hunt) => hunt.id === item?.huntId);
  
  // Get the hunt name - use the specific item's hunt, not any "active" hunt
  // Show loading state if hunts are still loading, otherwise show hunt name or fallback
  const huntName = huntsLoading ? "Loading..." : (itemHunt?.name || "Unknown");

  // Check hunt date status
  const checkHuntDateStatus = () => {
    if (!itemHunt) return { isValid: true, message: "" };
    
    const now = new Date();
    
    // Check if hunt has started (if startDate exists)
    if (itemHunt.startDate) {
      // Parse start date the same way as ManageHunts to avoid timezone issues
      const dateStr = typeof itemHunt.startDate === 'string' && itemHunt.startDate.includes('T') ? itemHunt.startDate.split('T')[0] : itemHunt.startDate;
      const [year, month, day] = String(dateStr).split('-');
      const startDate = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
      
      if (now < startDate) {
        return {
          isValid: false,
          message: "Collection Not Started",
          description: `This collection begins on ${startDate.toLocaleDateString('en-US', { 
            month: 'long', 
            day: 'numeric', 
            year: 'numeric' 
          })}`
        };
      }
    }
    
    // Check if hunt has ended (if endDate exists)
    if (itemHunt.endDate) {
      // Use the 11:59 PM ET logic from dateUtils
      if (!isDateInFuture(itemHunt.endDate)) {
        const endDate = getEndOfDayET(itemHunt.endDate);
        return {
          isValid: false,
          message: "Collection Ended",
          description: `This collection ended on ${endDate?.toLocaleDateString('en-US', { 
            timeZone: 'America/New_York',
            month: 'long', 
            day: 'numeric', 
            year: 'numeric' 
          }) || 'Unknown date'}`
        };
      }
    }
    
    return { isValid: true, message: "" };
  };

  const huntDateStatus = checkHuntDateStatus();

  // Check if collection button should be enabled - include hunt date validation
  const isCollectionEnabled = huntDateStatus.isValid && (user || (guestEmail && validateEmail(guestEmail) && !emailError));
  const isAgeVerificationEnabled = birthMonth && birthDay && birthYear && validateAge(birthMonth, birthDay, birthYear);
  const isCollectorInfoEnabled = collectorFirstName.trim() && collectorLastInitial.trim();

  // Calculate global collection count for this item
  const globalCollectionCount = item && allCollections.length > 0 ? 
    allCollections.filter((collection: Collection) => 
      collection.itemId === item.id && collection.photoStatus === 'approved'
    ).length : 0;

  // Get the current item to check if it exists
  const currentItem = allItems.length > 0 ? 
    allItems.find((i: Item) => i.id === item?.id) : null;

  // Get the location for this item
  const { data: allLocations = [] } = useQuery<Location[]>({
    queryKey: ['/api/locations'],
    enabled: !!currentItem
  });
  
  const currentLocation = currentItem && allLocations.length > 0 ? 
    allLocations.find((loc: Location) => loc.id === currentItem.locationId) : null;

  // Check if current user has any collections (for first-time tooltip)
  const userCollections = Array.isArray(allCollections) && Array.isArray(profiles) && allCollections.some((collection: Collection) => {
    return profiles.some((profile: Profile) => profile.id === collection.profileId);
  });

  const userHasAnyCollections = Array.isArray(allCollections) && Array.isArray(profiles) && allCollections.some((collection: Collection) => {
    return profiles.some((profile: Profile) => profile.id === collection.profileId);
  });

  // Check if the currently selected profile has already collected this item
  const hasCollectedItem = Array.isArray(allCollections) && allCollections.some((collection: Collection) => {
    return collection.profileId === selectedProfileId && collection.itemId === item?.id;
  });

  // Sync selectedProfileId with the prop only when modal opens or profiles change
  useEffect(() => {
    if (isOpen && profileId) {
      setSelectedProfileId(profileId);
    }
  }, [isOpen, profileId, profiles]);

  // Initialize selectedProfileId when profiles load
  useEffect(() => {
    if (isOpen && Array.isArray(profiles) && profiles.length > 0) {
      // If profiles just loaded and selectedProfileId isn't in the list, select the first one
      const profileExists = profiles.some(p => p.id === selectedProfileId);
      if (!profileExists) {
        setSelectedProfileId(profiles[0].id);
        onProfileChange(profiles[0].id);
      }
    }
  }, [isOpen, profiles, selectedProfileId, onProfileChange]);

  useEffect(() => {
    if (!isOpen) {
      setShowCamera(false);
      setIsDescriptionExpanded(false);
      setShowEmailTooltip(false);
      justAuthenticatedRef.current = false; // Reset flag when modal closes
    }
  }, [isOpen]);
  
  // Clear the authentication flag once user and profiles are both loaded
  useEffect(() => {
    if (justAuthenticatedRef.current && user && profiles && profiles.length > 0) {
      console.log("Authentication complete - profiles loaded, clearing auth flag");
      setTimeout(() => {
        justAuthenticatedRef.current = false;
      }, 1000); // Give it a second to stabilize
    }
  }, [user, profiles]);

  // Show email tooltip after 3 seconds for non-authenticated users
  useEffect(() => {
    if (!user && fromQRScan && !showAgeVerification && !showCollectorInfo && isOpen) {
      const timer = setTimeout(() => {
        setShowEmailTooltip(true);
      }, 3000);

      return () => clearTimeout(timer);
    } else {
      setShowEmailTooltip(false);
    }
  }, [user, fromQRScan, showAgeVerification, showCollectorInfo, isOpen]);

  const handleCollectWithoutPhoto = () => {
    console.log("Collecting without photo for profile:", profileId);
    onCollect(profileId, false);
  };
  
  // Wrapper for onClose that prevents closing during authentication
  const handleClose = () => {
    if (justAuthenticatedRef.current) {
      console.log("Preventing modal close - authentication in progress");
      return;
    }
    onClose();
  };

  const handleCollectWithPhoto = () => {
    console.log("Starting camera capture for profile:", profileId);
    onCameraCapture();
  };

  // Get collections for all profiles to check if any profile has collected this item
  const { data: collections = [] } = useQuery({
    queryKey: ['/api/collections'],
    enabled: !!item
  });

  if (!item) return null;

  // Check if item is scheduled (has future release date) - but not in preview mode
  const isScheduled = item.status === 'scheduled' && item.scheduledReleaseDate && !isPreviewMode;
  
  // Check if item is in mystery mode and not collected by any profile - but not in preview mode
  const isMysteryMode = item.mysteryMode && !hasCollectedItem && !isPreviewMode;

  return (
    <>
      <Dialog open={isOpen} onOpenChange={() => {}}>
        <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          className={cn(
            "fixed left-[50%] top-[50%] z-50 w-[calc(100vw-1rem)] max-w-[400px] max-h-[90vh] translate-x-[-50%] translate-y-[-50%] border bg-background shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg flex flex-col"
          )}
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          {/* Close X button positioned above the trading card */}
          <div className="flex justify-end flex-shrink-0 p-2 pb-0">
            <DialogPrimitive.Close
              className="opacity-70 hover:opacity-100 transition-opacity focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none"
              onClick={() => {
                // Prevent closing if authentication just completed
                if (justAuthenticatedRef.current) {
                  console.log("Preventing manual close - authentication in progress");
                  return;
                }
                
                // Clear QR code data from context and URL
                clearPendingData();
                
                // Remove QR parameter from URL and navigate to clean URL
                const url = new URL(window.location.href);
                url.searchParams.delete('qr');
                
                // Use window.location.href to trigger a proper navigation
                // This ensures the Dashboard's useEffect recognizes the URL change
                window.location.href = url.toString();
              }}
              tabIndex={-1}
            >
              <X className="h-5 w-5 text-gray-700" />
              <span className="sr-only">Close</span>
            </DialogPrimitive.Close>
          </div>
          
          {/* Scrollable content area */}
          <div className="flex-1 overflow-y-auto p-2 pt-0" style={{ maxHeight: 'calc(90vh - 60px)' }}>
            <div className="space-y-2">
              
              {/* User Collection Count - Only show if user has collected this item with any profile */}
              {(() => {
                if (!user || !Array.isArray(profiles) || !Array.isArray(allCollections) || !item) return null;
                
                // Count how many of the user's profiles have collected this item
                const userProfileIds = profiles.map(profile => profile.id);
                
                // Get unique profile IDs that have collected this specific item
                const profilesWithThisItem = allCollections
                  .filter(collection => collection.itemId === item.id && userProfileIds.includes(collection.profileId))
                  .map(collection => collection.profileId);
                
                const userCollectionCount = new Set(profilesWithThisItem).size;
                
                // Only show if count > 0
                if (userCollectionCount === 0) return null;
                
                return (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3">
                    <div className="flex items-center justify-center gap-2">
                      <CheckCircle className="h-4 w-4 text-blue-600" />
                      <span className="text-blue-800 font-medium text-sm">
                        You've collected {userCollectionCount}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Profile Selector and Action Buttons */}
              <div className="flex flex-col gap-3 relative">
                {/* Profile Selection - Only show when user is logged in AND QR code was scanned */}
                {user && fromQRScan && (
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <label className="text-sm font-medium text-gray-700 mb-2 block">
                      Collecting for:
                    </label>
                    <select 
                      value={selectedProfileId}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === "add_collector") {
                          setShowManageCollectors(true);
                        } else {
                          const newProfileId = Number(value);
                          setSelectedProfileId(newProfileId);
                          onProfileChange(newProfileId);
                        }
                      }}
                      className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075] mb-3"
                      disabled={isCollecting}
                    >
                      {Array.isArray(profiles) && profiles.map((profile: Profile) => (
                        <option key={profile.id} value={profile.id}>
                          {profile.firstName} {profile.lastName}
                        </option>
                      ))}
                      <option value="add_collector" className="text-blue-600 font-medium">
                        + Add Collector
                      </option>
                    </select>

                    {/* Collection Button for authenticated users */}
                    {!huntDateStatus.isValid ? (
                      <div className="space-y-2">
                        <Button
                          disabled
                          className="w-full bg-gray-400 text-white border-0 py-3 text-lg font-semibold cursor-not-allowed"
                        >
                          {huntDateStatus.message}
                        </Button>
                        {huntDateStatus.description && (
                          <p className="text-sm text-gray-600 text-center">
                            {huntDateStatus.description}
                          </p>
                        )}
                      </div>
                    ) : isScheduled ? (
                      <Button
                        disabled
                        className="w-full bg-gray-400 text-white border-0 py-3 text-lg font-semibold cursor-not-allowed"
                      >
                        Coming Soon - Check Back When Released!
                      </Button>
                    ) : hasCollectedItem ? (
                      <Button
                        disabled
                        className="w-full bg-green-600 text-white border-0 py-3 text-lg font-semibold cursor-not-allowed"
                      >
                        {selectedProfile ? `Already collected by ${selectedProfile.firstName}` : "Item Collected!"}
                      </Button>
                    ) : (
                      <Button
                        onClick={() => {
                          if (!profiles || profiles.length === 0) {
                            console.log("Login required to collect");
                            return;
                          }
                          console.log("Collecting item from QR scan for profile:", selectedProfileId);
                          onCollect(selectedProfileId, false);
                        }}
                        disabled={isCollecting || (!profiles || profiles.length === 0)}
                        className="w-full bg-[#173075] hover:bg-[#122456] text-white border-0 py-3 text-lg font-semibold disabled:opacity-50"
                      >
                        {isCollecting ? "Collecting..." : selectedProfile ? `Add to ${selectedProfile.firstName}'s Collection` : "Add to my Collection"}
                      </Button>
                    )}
                  </div>
                )}

                {/* Email field for non-authenticated users when QR code is present */}
                {!user && fromQRScan && !showAgeVerification && !showCollectorInfo && !showPasswordCreation && !showPasswordLogin && (
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <label className="text-sm font-medium text-gray-700 mb-2 block">
                      Email address:
                    </label>
                    <input
                      type="email"
                      value={guestEmail}
                      onChange={handleEmailChange}
                      placeholder="Enter your email to collect this item"
                      className={`w-full p-2 border rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075] mb-3 ${
                        emailError ? 'border-red-500' : 'border-gray-300'
                      }`}
                      disabled={isCollecting || isCheckingEmail}
                    />
                    {emailError && (
                      <p className="text-red-500 text-sm mt-1 mb-3">{emailError}</p>
                    )}
                    
                    <Button
                      onClick={handleEmailSubmit}
                      disabled={isCollecting || isCheckingEmail || !(huntDateStatus.isValid && (guestEmail && validateEmail(guestEmail) && !emailError))}
                      className="w-full bg-[#173075] hover:bg-[#122456] text-white border-0 py-3 text-lg font-semibold disabled:opacity-50"
                    >
                      {isCheckingEmail ? "Checking..." : "Add to my Collection"}
                    </Button>
                  </div>
                )}

                {/* Age verification form for new users */}
                {!user && fromQRScan && showAgeVerification && !showCollectorInfo && (
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <p className="text-sm text-gray-700 mb-3">
                      Account holders must be 13 years or older to ensure compliance with child privacy laws per COPPA. You can create profiles for yourself and/or your family members on the next screen.
                    </p>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">
                      Date of Birth:
                    </label>
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">Month</label>
                        <select
                          value={birthMonth}
                          onChange={(e) => setBirthMonth(e.target.value)}
                          className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                          disabled={isCollecting}
                        >
                          <option value="">Month</option>
                          {Array.from({ length: 12 }, (_, i) => (
                            <option key={i + 1} value={i + 1}>
                              {new Date(0, i).toLocaleString('default', { month: 'long' })}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">Day</label>
                        <select
                          value={birthDay}
                          onChange={(e) => setBirthDay(e.target.value)}
                          className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                          disabled={isCollecting}
                        >
                          <option value="">Day</option>
                          {Array.from({ length: 31 }, (_, i) => (
                            <option key={i + 1} value={i + 1}>
                              {i + 1}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">Year</label>
                        <select
                          value={birthYear}
                          onChange={(e) => setBirthYear(e.target.value)}
                          className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                          disabled={isCollecting}
                        >
                          <option value="">Year</option>
                          {Array.from({ length: 100 }, (_, i) => {
                            const year = new Date().getFullYear() - i;
                            return (
                              <option key={year} value={year}>
                                {year}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </div>
                    {ageError && (
                      <p className="text-red-500 text-sm mt-1 mb-3">{ageError}</p>
                    )}
                    
                    <Button
                      onClick={handleAgeVerification}
                      disabled={isCollecting || !(birthMonth && birthDay && birthYear && validateAge(birthMonth, birthDay, birthYear))}
                      className="w-full bg-[#173075] hover:bg-[#122456] text-white border-0 py-3 text-lg font-semibold disabled:opacity-50"
                    >
                      Continue
                    </Button>
                  </div>
                )}

                {/* Password creation form for returning guests */}
                {!user && fromQRScan && showPasswordCreation && (
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <div className="mb-3">
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">You came back for more!</h3>
                      <p className="text-sm text-gray-600 mb-3">
                        Before you can collect your next item we need to finish setting up your account.
                      </p>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">Password</label>
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter a password"
                          className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                          disabled={isCreatingAccount}
                        />
                      </div>
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">Confirm Password</label>
                        <input
                          type="password"
                          value={passwordConfirmation}
                          onChange={(e) => setPasswordConfirmation(e.target.value)}
                          placeholder="Confirm your password"
                          className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                          disabled={isCreatingAccount}
                        />
                        {passwordConfirmation && password !== passwordConfirmation && (
                          <p className="text-red-500 text-sm mt-1">Passwords do not match</p>
                        )}
                      </div>
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">Zip Code (Optional)</label>
                        <input
                          type="text"
                          value={zipCode}
                          onChange={(e) => setZipCode(e.target.value)}
                          placeholder="Enter your zip code"
                          className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                          disabled={isCreatingAccount}
                        />
                        <p className="text-xs text-gray-500 mt-1">We use this to personalize your experience</p>
                      </div>
                    </div>
                    {passwordError && (
                      <p className="text-red-500 text-sm mt-2 mb-3">{passwordError}</p>
                    )}
                    
                    <Button
                      onClick={handlePasswordCreation}
                      disabled={isCreatingAccount || (!password || !passwordConfirmation || password !== passwordConfirmation)}
                      className="w-full bg-[#173075] hover:bg-[#122456] text-white border-0 py-3 text-lg font-semibold disabled:opacity-50"
                    >
                      {isCreatingAccount ? "Creating Account..." : "Create Account"}
                    </Button>
                  </div>
                )}

                {/* Password login form for returning active users */}
                {!user && fromQRScan && showPasswordLogin && (
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <div className="mb-3">
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">Welcome back!</h3>
                      <p className="text-sm text-gray-600 mb-3">
                        Please enter your password to log in and continue collecting.
                      </p>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">Password</label>
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                          disabled={isLoggingIn}
                        />
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setShowPasswordLogin(false);
                            setShowPasswordReset(true);
                            setPassword("");
                            setPasswordError("");
                          }}
                          className="text-sm text-[#173075] hover:text-[#122456] underline"
                          disabled={isLoggingIn}
                        >
                          Forgot your password?
                        </button>
                      </div>
                    </div>
                    {passwordError && (
                      <p className="text-red-500 text-sm mt-2 mb-3">{passwordError}</p>
                    )}
                    
                    <Button
                      onClick={handlePasswordLogin}
                      disabled={isLoggingIn || !password}
                      className="w-full bg-[#173075] hover:bg-[#122456] text-white border-0 py-3 text-lg font-semibold disabled:opacity-50"
                    >
                      {isLoggingIn ? "Logging In..." : "Log In"}
                    </Button>
                  </div>
                )}

                {/* Password reset form */}
                {!user && fromQRScan && showPasswordReset && (
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <div className="mb-3">
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">Reset Your Password</h3>
                      <p className="text-sm text-gray-600 mb-3">
                        Enter your email address and we'll send you a link to reset your password.
                      </p>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">Email Address</label>
                        <input
                          type="email"
                          value={guestEmail}
                          onChange={handleEmailChange}
                          placeholder="Enter your email address"
                          className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                          disabled={isSendingReset}
                        />
                      </div>
                      <div className="flex justify-between items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setShowPasswordReset(false);
                            setShowPasswordLogin(true);
                            setPasswordError("");
                          }}
                          className="text-sm text-gray-600 hover:text-gray-800 flex items-center gap-1"
                          disabled={isSendingReset}
                        >
                          <ArrowLeft className="w-4 h-4" />
                          Back to Login
                        </button>
                        <button
                          type="button"
                          onClick={handlePasswordReset}
                          disabled={isSendingReset || !guestEmail || !validateEmail(guestEmail)}
                          className="bg-[#173075] hover:bg-[#122456] text-white px-4 py-2 rounded-md text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isSendingReset ? (
                            <span className="flex items-center gap-2">
                              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              Sending...
                            </span>
                          ) : (
                            <span className="flex items-center gap-2">
                              <Mail className="w-4 h-4" />
                              Send Reset Email
                            </span>
                          )}
                        </button>
                      </div>
                    </div>
                    {passwordError && (
                      <p className="text-red-500 text-sm mt-2">{passwordError}</p>
                    )}
                  </div>
                )}

                {/* Password reset sent confirmation */}
                {!user && fromQRScan && showResetSent && (
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <div className="text-center mb-3">
                      <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                        <Mail className="w-8 h-8 text-green-600" />
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">Check Your Email</h3>
                      <p className="text-sm text-gray-600 mb-3">
                        We've sent password reset instructions to <strong>{guestEmail}</strong>
                      </p>
                      <p className="text-xs text-gray-500">
                        Don't see the email? Check your spam folder or try again in a few minutes.
                      </p>
                    </div>
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={() => {
                          setShowResetSent(false);
                          setShowPasswordLogin(true);
                          setPasswordError("");
                        }}
                        className="text-sm text-[#173075] hover:text-[#122456] underline"
                      >
                        Back to Login
                      </button>
                    </div>
                  </div>
                )}

                {/* Collector information form */}
                {!user && fromQRScan && showCollectorInfo && (
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <label className="text-lg font-medium text-gray-700 mb-2 block">
                      Who is collecting this item?
                    </label>
                    <p className="text-sm text-gray-500 mb-3">
                      Collectors can be you, your family, or friends. You can add more collectors after you log in.
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">First Name</label>
                        <input
                          type="text"
                          value={collectorFirstName}
                          onChange={(e) => setCollectorFirstName(e.target.value)}
                          placeholder="First name"
                          className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                          disabled={isCollecting}
                        />
                      </div>
                      <div>
                        <label className="text-xs text-gray-600 mb-1 block">Last Initial</label>
                        <input
                          type="text"
                          value={collectorLastInitial}
                          onChange={(e) => setCollectorLastInitial(e.target.value.slice(0, 1))}
                          placeholder="Last initial"
                          className="w-full p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                          disabled={isCollecting}
                          maxLength={1}
                        />
                      </div>
                    </div>
                    {collectorError && (
                      <p className="text-red-500 text-sm mt-2 mb-3">{collectorError}</p>
                    )}
                    
                    <Button
                      onClick={handleCollectorInfo}
                      disabled={isSubmittingGuestCollection || !(collectorFirstName.trim() && collectorLastInitial.trim())}
                      className="w-full bg-[#173075] hover:bg-[#122456] text-white border-0 py-3 text-lg font-semibold disabled:opacity-50"
                    >
                      {isSubmittingGuestCollection ? "Adding to Collection..." : "Add to Collection"}
                    </Button>
                  </div>
                )}

                {/* Non-QR scan mode - Scan QR Code button */}
                {!fromQRScan && (
                  <div className="bg-white p-3 rounded-lg border border-gray-200">
                    <Button
                      onClick={() => {
                        handleClose();
                        onCameraCapture();
                      }}
                      className="w-full bg-[#173075] hover:bg-[#122456] text-white border-0 py-3 text-lg font-semibold"
                    >
                      Scan QR Code
                    </Button>
                  </div>
                )}


              </div>

              {/* Trading Card - Navy border with light blue interior */}
              <div className="bg-[#173075] p-2 rounded-xl trading-card">
                <div className="bg-[#B2DCF6] rounded-lg p-3 flex flex-col min-h-0">
                  
                  {/* Header with logo and item name */}
                  <div className="flex items-center justify-between mb-0.5">
                    <div className="flex items-center gap-2">
                      <img 
                        src={bumpaBuiltLogo} 
                        alt="Bumpa Built" 
                        className="object-contain logo-small"
                      />
                      <div>
                        <h2 className="text-black font-bold leading-tight">
                          {(isScheduled || isMysteryMode) ? "????" : item.name}
                        </h2>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-black font-bold collection-count">{globalCollectionCount}</span>
                      <Search className="text-[#173075] icon-small" />
                    </div>
                  </div>

                  {/* Item Image with exclusive badge overlay */}
                  <div className="relative mb-1">
                    {(isScheduled || isMysteryMode) ? (
                      <div className="w-full aspect-[4/3] bg-gray-100 rounded-md flex flex-col items-center justify-center relative">
                        <HelpCircle className="w-16 h-16 text-gray-400 mb-2" />
                        {isScheduled && <CountdownTimer scheduledReleaseDate={item.scheduledReleaseDate} />}
                      </div>
                    ) : item.imageUrl ? (
                      <div className="w-full aspect-[4/3] overflow-hidden rounded-md">
                        <img 
                          src={item.imageUrl} 
                          alt={item.name} 
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-full aspect-[4/3] bg-gray-200 rounded-md flex items-center justify-center">
                        <span className="text-gray-500 text-sm">No Image</span>
                      </div>
                    )}
                    
                    {/* Exclusive badge */}
                    {item.isExclusive && (() => {
                      const totalCollected = allCollections?.filter(c => c.itemId === item.id && c.photoStatus === 'approved').length || 0;
                      const remaining = Math.max(0, (item.quantityAvailable || 1) - totalCollected);
                      
                      return (
                        <div className="absolute top-1 right-1 bg-yellow-400 text-black text-sm font-bold px-2 py-1 rounded-md shadow-sm">
                          Exclusive: {remaining} Remaining
                        </div>
                      );
                    })()}


                  </div>

                  {/* Item Description - expandable */}
                  <div className="mt-1 relative">
                    <p className={`text-black leading-[0.8] item-description ${isDescriptionExpanded ? 'whitespace-pre-wrap' : ''}`}>
                      {isScheduled 
                        ? "This mystery item will be revealed when it releases! Check back at the scheduled time to discover what awaits you."
                        : isMysteryMode
                          ? "This mystery item will be revealed when you collect it! Visit the location to discover what awaits you."
                          : isDescriptionExpanded 
                            ? item.description || ''
                            : item.description && item.description.length > 180 
                              ? `${item.description.substring(0, 180)}...`
                              : item.description || ''
                      }
                      {!isScheduled && !isMysteryMode && item.description && item.description.length > 180 && (
                        <span
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            console.log("Description expand clicked, current state:", isDescriptionExpanded);
                            setIsDescriptionExpanded(!isDescriptionExpanded);
                          }}
                          className="text-[#173075] text-sm font-medium hover:underline cursor-pointer focus:outline-none"
                        >
                          {isDescriptionExpanded ? ' less' : ' more'}
                        </span>
                      )}
                    </p>
                    
                    {/* Email tooltip overlay on item description for non-authenticated users */}
                    {!user && fromQRScan && !showAgeVerification && !showCollectorInfo && showEmailTooltip && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-auto z-10">
                        <div className="bg-white text-black px-4 py-3 rounded-lg shadow-lg text-center max-w-[280px] relative border-4 border-green-500">
                          <button
                            onClick={() => setShowEmailTooltip(false)}
                            className="absolute -top-2 -right-2 bg-gray-500 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs font-bold hover:bg-gray-600"
                          >
                            ×
                          </button>
                          <p className="text-lg font-medium">Enter your email below to start your collection</p>
                          {/* Arrow pointing down */}
                          <div className="absolute -bottom-3 left-1/2 transform -translate-x-1/2">
                            <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[12px] border-t-green-500"></div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Location Card */}
                  {(isScheduled || isMysteryMode) && !item?.showLocationForScheduled ? (
                    <div className="bg-white rounded-lg p-3 mt-2 border border-gray-200">
                      <div className="flex items-center gap-3">
                        <div className="flex-shrink-0">
                          <div className="w-12 h-12 bg-gray-100 rounded-md flex items-center justify-center">
                            <HelpCircle className="w-6 h-6 text-gray-400" />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-black text-base leading-tight mb-1">TBD</h3>
                          <p className="text-gray-600 text-xs leading-tight">
                            {isScheduled 
                              ? "Location will be revealed when item releases"
                              : "Location will be revealed when you collect this item"
                            }
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : location && (
                    <div className="relative">
                      <div className="bg-white rounded-lg p-3 mt-2 border border-gray-200">
                        <div className="flex items-center gap-3">
                          <div className="flex-shrink-0">
                            {location.logoUrl ? (
                              <img 
                                src={location.logoUrl} 
                                alt={location.name} 
                                className="w-12 h-12 object-cover rounded-md"
                              />
                            ) : (
                              <div className="w-12 h-12 bg-gray-100 rounded-md flex items-center justify-center">
                                <MapPin className="w-6 h-6 text-gray-400" />
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <a 
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${location.name} ${location.street} ${location.city} ${location.state}`)}`}
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="block no-underline hover:text-[#173075]"
                            >
                              <h3 className="font-bold text-black text-base leading-tight mb-1">{location.name}</h3>
                              <p className="text-gray-600 text-xs leading-tight">{location.street}, {location.city}, {location.state}</p>
                            </a>
                            {location.phoneNumber && (
                              <p className="text-gray-600 text-xs leading-tight">{location.phoneNumber}</p>
                            )}
                            {location.website && (
                              <a 
                                href={location.website.startsWith('http') ? location.website : `https://${location.website}`}
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-[#173075] text-xs leading-tight hover:underline block"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {location.website.replace(/^https?:\/\//, '')}
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Hunt Banner */}
                  <div className="bg-[#e7a74f] text-[#173075] text-center py-2 px-4 border border-[#173075] mt-2 font-bold text-lg">
                    The {huntName} Collection
                  </div>
                </div>
              </div>
            </div>
          </div>
        </DialogPrimitive.Content>
        </DialogPortal>
      </Dialog>

      {/* Manage Collectors Modal */}
      {user && (
        <ManageHunters
          isOpen={showManageCollectors}
          onClose={() => setShowManageCollectors(false)}
          firebaseUid={user.uid}
          currentProfileId={selectedProfileId}
          onProfileAdded={() => {
            // Close the manage collectors modal
            setShowManageCollectors(false);
            
            // Get the current QR code from URL
            const urlParams = new URLSearchParams(window.location.search);
            const qrCode = urlParams.get('qr');
            
            if (qrCode) {
              // Refresh the page with the QR code to reopen the collection modal
              window.location.href = `/?qr=${qrCode}`;
            } else {
              // Fallback - just close this modal and refresh to show updated profiles
              window.location.href = "/";
              window.location.reload();
            }
          }}
        />
      )}
    </>
  );
}