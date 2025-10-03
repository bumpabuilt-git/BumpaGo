import Layout from "@/components/Layout";
import NewItemGrid from "@/components/NewItemGrid";
import NewDashboardBanner from "@/components/NewDashboardBanner";
import Leaderboard from "@/components/Leaderboard";
import CollectionConfirmationModal from "@/components/CollectionConfirmationModal";
import RewardCelebrationModal from "@/components/RewardCelebrationModal";
import RewardRevealModal from "@/components/RewardRevealModal";
import QRCodeModal from "@/components/QRCodeModal";
import ManageHunters from "@/components/ManageHunters";
import CompletionModal from "@/components/CompletionModal";
import ReferralCornerTab from "@/components/ReferralCornerTab";
import BlogPosts from "@/components/BlogPosts";
import HuntSwitcher from "@/components/HuntSwitcher";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trophy, ChevronDown, TrendingUp, Target, HandHeart, Users, MapPin, Building2, Loader } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { useLocation, Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { parseMarkdownLinks } from "@/lib/markdownUtils";
import { useAuth } from "@/contexts/AuthContext";
import { isDateInFuture, getNowET, createEasternDate, getEndOfDayET } from "@/lib/dateUtils";

export default function NewDashboard() {
  const [location, setLocation] = useLocation();
  const [currentHuntId, setCurrentHuntId] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [selectedLocation, setSelectedLocation] = useState<any>(null);
  const [selectedProfileId, setSelectedProfileId] = useState<number>(0);
  const [showQRCodeModal, setShowQRCodeModal] = useState(false);
  const [fromQRScan, setFromQRScan] = useState(false);
  const [showManageHuntersModal, setShowManageHuntersModal] = useState(false);
  const [hasClosedManageHuntersModal, setHasClosedManageHuntersModal] = useState(false);
  
  // Reward modal state
  const [showRewardModal, setShowRewardModal] = useState(false);
  const [rewardData, setRewardData] = useState<{rewardTypeName: string, isClaimed: boolean} | null>(null);
  const [pendingCollectionData, setPendingCollectionData] = useState<{item: any, location: any, rewardQRCode?: string} | null>(null);
  const [currentRewardQRCode, setCurrentRewardQRCode] = useState<string | null>(null);
  const [showCompletionModal, setShowCompletionModal] = useState(false);
  const [completionProfileId, setCompletionProfileId] = useState<number | null>(null);
  const [completionHuntId, setCompletionHuntId] = useState<number | null>(null);
  
  // Reward reveal modal state
  const [showRewardRevealModal, setShowRewardRevealModal] = useState(false);
  const [rewardRevealData, setRewardRevealData] = useState<{rewardTypeName: string, rewardDescription?: string, expirationDate?: Date | null} | null>(null);
  
  // Pending completion data - queue completion until reward reveal closes
  const [pendingCompletion, setPendingCompletion] = useState<{profileId: number, huntId: number} | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: hunts } = useQuery({
    queryKey: ["/api/admin/hunts"],
  });

  // Fetch platform statistics for business metrics section
  const { data: platformStats, isLoading: platformStatsLoading } = useQuery<{totalProfiles: number; totalCollections: number; uniqueZipCodes: number}>({
    queryKey: ["/api/platform-stats"],
    refetchInterval: 60000, // Refetch every minute
  });

  // Fetch locations to count participating businesses
  const { data: locations, isLoading: locationsLoading } = useQuery({
    queryKey: ["/api/locations"],
  });

  const { data: profiles } = useQuery({
    queryKey: ["/api/profiles/by-firebase", user?.uid],
    queryFn: async () => {
      const response = await fetch(`/api/profiles/by-firebase/${user?.uid}`);
      if (!response.ok) {
        if (response.status === 404) {
          // User not found, return empty array so we know there are no profiles
          return [];
        }
        throw new Error(`Failed to fetch profiles: ${response.status}`);
      }
      return response.json();
    },
    enabled: !!user?.uid,
  });

  const { data: userData } = useQuery({
    queryKey: ["/api/users", user?.uid],
    queryFn: () => fetch(`/api/users/${user?.uid}`).then(res => res.json()),
    enabled: !!user?.uid,
  });

  const { data: items } = useQuery({
    queryKey: ["/api/admin/items"],
    enabled: true,
  });


  const { data: collections } = useQuery({
    queryKey: ["/api/admin/collections"],
    enabled: true,
  });

  // Get current hunt for grand prize winner query
  const displayedHunt = hunts && Array.isArray(hunts) && currentHuntId ? 
    hunts.find((hunt: any) => hunt.id === currentHuntId) : null;

  // Query for grand prize winners for the currently displayed hunt
  const { data: grandPrizeWinner } = useQuery({
    queryKey: [`/api/admin/grand-prize-winners?huntId=${displayedHunt?.id || currentHuntId}`],
    enabled: !!(displayedHunt?.id || currentHuntId),
  });

  // Check if there are other profiles that haven't collected this item yet
  const checkIfOtherProfilesNeedItem = async (itemId: number): Promise<boolean> => {
    if (!profiles || !Array.isArray(profiles) || profiles.length <= 1) {
      return false; // Only one profile or no profiles, so close modal
    }

    try {
      // Get all collections to check which profiles have already collected this item
      const collectionsResponse = await fetch('/api/admin/collections');
      const allCollections = await collectionsResponse.json();
      
      // Find which profiles have already collected this item
      const profilesWithItem = allCollections
        .filter((collection: any) => collection.itemId === itemId)
        .map((collection: any) => collection.profileId);
      
      // Check if there are any profiles that haven't collected this item
      const uncollectedProfiles = profiles.filter((profile: any) => 
        !profilesWithItem.includes(profile.id)
      );
      
      return uncollectedProfiles.length > 0;
    } catch (error) {
      console.error('Error checking if other profiles need item:', error);
      return false; // If there's an error, close the modal
    }
  };

  // Get the next profile that hasn't collected this item
  const getNextUncollectedProfile = async (itemId: number) => {
    if (!profiles || !Array.isArray(profiles) || profiles.length <= 1) {
      return null;
    }

    try {
      // Get all collections to check which profiles have already collected this item
      const collectionsResponse = await fetch('/api/admin/collections');
      const allCollections = await collectionsResponse.json();
      
      // Find which profiles have already collected this item
      const profilesWithItem = allCollections
        .filter((collection: any) => collection.itemId === itemId)
        .map((collection: any) => collection.profileId);
      
      // Find the first profile that hasn't collected this item
      const uncollectedProfile = profiles.find((profile: any) => 
        !profilesWithItem.includes(profile.id)
      );
      
      return uncollectedProfile || null;
    } catch (error) {
      console.error('Error getting next uncollected profile:', error);
      return null;
    }
  };

  // Collection mutation
  const collectMutation = useMutation({
    mutationFn: async ({ profileId, itemId, withPhoto, rewardQRCode }: { profileId: number; itemId: number; withPhoto: boolean; rewardQRCode?: string | null }) => {
      try {
        const response = await fetch('/api/collections', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profileId,
            itemId,
            photoUrl: null,
            photoStatus: withPhoto ? 'pending' : 'approved'
          })
        });
        
        if (!response.ok) {
          let errorData;
          try {
            errorData = await response.json();
          } catch (jsonError) {
            console.error('Error parsing error response JSON:', jsonError);
            throw new Error(`Server error: ${response.status} ${response.statusText}`);
          }
          
          if (errorData.error === 'ITEM_UNAVAILABLE') {
            throw new Error(errorData.message || 'This exclusive item has already been claimed by all available collectors');
          }
          throw new Error(errorData.message || 'Failed to create collection');
        }
        
        try {
          return await response.json();
        } catch (jsonError) {
          console.error('Error parsing success response JSON:', jsonError);
          throw new Error('Server returned invalid response');
        }
      } catch (error) {
        console.error('Error in mutationFn:', error);
        throw error;
      }
    },
    onSuccess: async (data, variables) => {
      // Store the collecting profile ID for dashboard selection
      localStorage.setItem('lastCollectingProfile', variables.profileId.toString());
      
      // Invalidate all relevant queries to refresh the dashboard in real-time
      queryClient.invalidateQueries({ queryKey: ['/api/collections'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/collections'] });
      queryClient.invalidateQueries({ queryKey: ['/api/profiles/all'] });
      
      // Invalidate user data to refresh currentHunt field after collection
      if (user) {
        queryClient.invalidateQueries({ queryKey: ['/api/users', user.uid] });
        queryClient.invalidateQueries({ queryKey: ['/api/profiles/by-firebase', user.uid] });
      }
      
      // Invalidate specific profile collections if we have a selected profile
      if (selectedProfileId) {
        queryClient.invalidateQueries({ queryKey: ['/api/collections', selectedProfileId] });
      }
      
      // Force refetch of collections data to ensure secret collection visibility is updated
      await queryClient.refetchQueries({ queryKey: ['/api/admin/collections'] });
      console.log('Collections data refetched after collection mutation');
      
      // Claim reward instance if this collection was triggered by a reward QR code
      if (variables.rewardQRCode && user) {
        try {
          console.log(`Claiming reward instance for QR: ${variables.rewardQRCode}`);
          const claimResponse = await fetch('/api/reward-instance/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              qrCode: variables.rewardQRCode,
              userId: user.uid, // Firebase document name for user
              profileId: variables.profileId // Profile document name
            })
          });
          
          if (claimResponse.ok) {
            const claimResult = await claimResponse.json();
            console.log('Reward instance claimed successfully:', claimResult);
            
            // Fetch reward type details to show in reveal modal
            try {
              const rewardResponse = await fetch(`/api/reward-instance/by-qr/${encodeURIComponent(variables.rewardQRCode)}`);
              if (rewardResponse.ok) {
                const rewardData = await rewardResponse.json();
                const { rewardType } = rewardData;
                
                // Set up reward reveal modal data
                setRewardRevealData({
                  rewardTypeName: rewardType.name,
                  rewardDescription: rewardType.description,
                  expirationDate: rewardType.expirationDate ? new Date(rewardType.expirationDate) : null
                });
                
                // Show reward reveal modal
                setShowRewardRevealModal(true);
              }
            } catch (rewardError) {
              console.error('Error fetching reward details for reveal:', rewardError);
              // Fallback to regular toast if we can't get reward details
              toast({
                title: "Reward Claimed!",
                description: "Your reward has been successfully claimed along with the item!",
              });
            }
          } else {
            console.error('Failed to claim reward instance:', await claimResponse.text());
            // Don't fail the whole collection for reward claiming errors
          }
        } catch (error) {
          console.error('Error claiming reward instance:', error);
          // Don't fail the whole collection for reward claiming errors
        }
      } else {
        toast({
          title: "Success!",
          description: "Item collected successfully!",
        });
      }
      
      // Clear reward QR code after collection
      setCurrentRewardQRCode(null);
      
      // Wait a brief moment for the database to update before checking
      setTimeout(async () => {
        // Don't auto-close if we have a reward reveal modal showing
        if (variables.rewardQRCode && user) {
          // For reward items, let the reward reveal modal handle closing
          return;
        }
        
        // Check if there are other profiles that haven't collected this item yet
        const shouldKeepModalOpen = await checkIfOtherProfilesNeedItem(variables.itemId);
        
        if (!shouldKeepModalOpen) {
          // Close the modal only if no other profiles need this item
          handleCloseModal();
        } else {
          // Keep modal open but switch to the next uncollected profile
          const nextProfile = await getNextUncollectedProfile(variables.itemId);
          if (nextProfile) {
            setSelectedProfileId(nextProfile.id);
            toast({
              title: "Collect for another profile?",
              description: `${nextProfile.firstName} ${nextProfile.lastName} hasn't collected this item yet.`,
            });
          } else {
            // If no next profile found, close the modal
            handleCloseModal();
          }
        }
      }, 300);
      
      // Check for collection completion only for non-exclusive items
      // Skip completion check for reward flows - will be handled after reward reveal closes
      if (!variables.rewardQRCode) {
        setTimeout(async () => {
          try {
            // Get the item that was just collected
            const collectedItem = items?.find((item: any) => item.id === variables.itemId);
            
            // Only check completion if the collected item is NOT exclusive
            if (collectedItem && !collectedItem.isExclusive) {
              console.log(`Checking completion for regular item: ${collectedItem.name}`);
              await checkCollectionCompletion(variables.profileId, variables.itemId);
            } else {
              console.log(`Skipping completion check for exclusive item: ${collectedItem?.name || 'Unknown'}`);
            }
          } catch (completionError) {
            console.error('Error in collection completion check:', completionError);
            // Don't show error to user - this is background processing
          }
        }, 500);
      } else {
        console.log('Skipping completion check for reward flow - will check after reward reveal closes');
      }
    },
    onError: (error: any) => {
      console.error('onError called with:', error);
      const errorMessage = error?.message || error?.toString() || "Failed to collect item";
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    }
  });

  // Initialize selected profile with priority: lastCollectingProfile > self profile > first profile
  useEffect(() => {
    if (profiles && profiles.length > 0 && selectedProfileId === 0) {
      // Check for last collecting profile from localStorage
      const lastCollectingProfile = localStorage.getItem('lastCollectingProfile');
      
      if (lastCollectingProfile) {
        const lastProfileId = Number(lastCollectingProfile);
        const lastProfile = profiles.find((p: any) => p.id === lastProfileId);
        
        if (lastProfile) {
          setSelectedProfileId(lastProfileId);
          // Clear the stored profile after using it
          localStorage.removeItem('lastCollectingProfile');
          return;
        }
      }
      
      // Fallback to self profile if available, otherwise first profile
      const selfProfile = profiles.find((p: any) => p.isSelf);
      if (selfProfile) {
        setSelectedProfileId(selfProfile.id);
      } else {
        setSelectedProfileId(profiles[0].id);
      }
    }
  }, [profiles, selectedProfileId]);

  // Auto-open ManageHunters modal for authenticated users with no profiles
  useEffect(() => {
    console.log("Profile check - user:", !!user, "profiles:", profiles, "profiles.length:", profiles?.length, "showManageHuntersModal:", showManageHuntersModal, "hasClosedManageHuntersModal:", hasClosedManageHuntersModal);
    
    if (user && profiles && Array.isArray(profiles) && profiles.length === 0 && !showManageHuntersModal && !hasClosedManageHuntersModal) {
      console.log("No profiles found - opening ManageHunters modal automatically");
      setShowManageHuntersModal(true);
    } else if (user && profiles && Array.isArray(profiles) && profiles.length === 0) {
      console.log("No profiles found - user can create profile through modal");
    } else if (user && profiles && Array.isArray(profiles) && profiles.length > 0) {
      console.log("Profile check - found profiles:", profiles.length);
    }
  }, [user, profiles, showManageHuntersModal, hasClosedManageHuntersModal]);

  // Reset hasClosedManageHuntersModal when user changes or when profiles are loaded
  useEffect(() => {
    if (user && profiles && profiles.length > 0 && hasClosedManageHuntersModal) {
      console.log("Profiles found - resetting hasClosedManageHuntersModal flag");
      setHasClosedManageHuntersModal(false);
    }
  }, [user, profiles, hasClosedManageHuntersModal]);

  // Check for QR code parameter in URL and auto-open collection modal
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    let qrCode = urlParams.get('qr');
    
    // If no QR code in URL but we have one in localStorage (post-auth scenario), use that
    if (!qrCode && user) {
      const pendingQrCode = localStorage.getItem('pendingQrCode');
      if (pendingQrCode) {
        console.log("QR code not in URL but found in localStorage (post-auth):", pendingQrCode);
        qrCode = pendingQrCode;
        // Update URL to include the QR code for consistency
        const newUrl = new URL(window.location.href);
        newUrl.searchParams.set('qr', qrCode);
        window.history.replaceState({}, '', newUrl.toString());
      }
    }
    
    console.log("QR parameter processing triggered - URL:", window.location.href);
    console.log("QR parameter from URL:", urlParams.get('qr'));
    console.log("QR code to process:", qrCode);
    console.log("Items loaded:", !!items, "count:", items?.length || 0);
    console.log("Locations loaded:", !!locations, "count:", locations?.length || 0);
    console.log("Modal currently open:", isModalOpen);
    
    // Only proceed if we have a QR code, data is loaded, and no collection-related modal is open
    if (!qrCode || !items || !locations || isModalOpen || showRewardModal || showQRCodeModal || showCompletionModal) {
      console.log("QR check skipped - conditions not met", {
        hasQRCode: !!qrCode,
        hasItems: !!items,
        hasLocations: !!locations,
        isModalOpen,
        showRewardModal,
        showQRCodeModal,
        showCompletionModal
      });
      return;
    }
    
    console.log("Processing QR code from URL:", qrCode);
    
    // Use API lookup to find item across all hunts instead of filtering by current hunt
    const processQRCodeFromURL = async () => {
      try {
        // Check if this is a reward QR code format: [item_qr_code]-R-[suffix]
        const rewardQRMatch = qrCode.match(/^(.+)-R-(.+)$/);
        
        if (rewardQRMatch) {
          console.log("Detected reward QR code:", qrCode);
          const [, baseItemQR, suffix] = rewardQRMatch;
          console.log("Base item QR:", baseItemQR, "Suffix:", suffix);
          
          // First, get the reward instance details
          const rewardResponse = await fetch(`/api/reward-instance/by-qr/${encodeURIComponent(qrCode)}`);
          
          if (!rewardResponse.ok) {
            if (rewardResponse.status === 404) {
              console.log("No reward instance found for QR code:", qrCode);
              toast({
                title: "Reward Not Found",
                description: "This reward QR code is not valid or has been removed.",
                variant: "destructive",
              });
              return;
            }
            throw new Error(`Server error: ${rewardResponse.status}`);
          }
          
          const rewardData = await rewardResponse.json();
          console.log("Found reward data:", rewardData);
          
          const { instance: rewardInstance, rewardType } = rewardData;
          
          // Now fetch the base item using the parsed QR code
          const itemResponse = await fetch(`/api/items/by-qr/${encodeURIComponent(baseItemQR)}`);
          
          if (!itemResponse.ok) {
            console.log("Base item not found for reward QR code:", baseItemQR);
            toast({
              title: "Item Not Found", 
              description: "The item associated with this reward is no longer available.",
              variant: "destructive",
            });
            return;
          }
          
          const foundItem = await itemResponse.json();
          
          // Find the location for this item
          const foundLocation = locations.find((location: any) => location.locationId === foundItem.locationId);
          
          if (!foundLocation) {
            console.log("Location not found for item:", foundItem.locationId);
            toast({
              title: "Location Not Found",
              description: "We couldn't find the location for this item.",
              variant: "destructive",
            });
            return;
          }
          
          // Check if reward is already claimed
          const isClaimed = rewardInstance.status === 'claimed';
          
          // Record first scan timestamp (will only update if not already set)
          try {
            await fetch('/api/reward-instance/first-scan', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ qrCode: qrCode }),
            });
            console.log(`First scan recorded for reward QR: ${qrCode}`);
          } catch (error) {
            console.error('Failed to record first scan:', error);
            // Don't block the reward modal flow if first scan recording fails
          }
          
          // Check if user is authenticated - if so, skip reward modal and go directly to collection
          if (user) {
            console.log("User is authenticated, skipping reward modal and proceeding directly to collection");
            // Directly open collection modal
            setSelectedItem(foundItem);
            setSelectedLocation(foundLocation);
            setFromQRScan(true);
            setIsModalOpen(true);
            setCurrentRewardQRCode(qrCode);
            return;
          }
          
          // User not authenticated - show reward modal first
          setRewardData({
            rewardTypeName: rewardType.name,
            isClaimed
          });
          
          // Store pending collection data for when user clicks "Let's Go"
          setPendingCollectionData({
            item: foundItem,
            location: foundLocation,
            rewardQRCode: qrCode // Store the reward QR code for claiming
          });
          
          // Show reward modal first
          setShowRewardModal(true);
          return;
        }
        
        // Regular QR code processing (non-reward)
        const response = await fetch(`/api/items/by-qr/${encodeURIComponent(qrCode)}`);
        
        if (!response.ok) {
          if (response.status === 404) {
            console.log("No item found for QR code:", qrCode);
            toast({
              title: "Item Not Found",
              description: "This QR code doesn't match any items in any collection.",
              variant: "destructive",
            });
            return;
          }
          throw new Error(`Server error: ${response.status}`);
        }

        const foundItem = await response.json();
        
        // Find the location for this item
        const foundLocation = locations.find((location: any) => location.locationId === foundItem.locationId);
        
        if (foundLocation) {
          setSelectedItem(foundItem);
          setSelectedLocation(foundLocation);
          setFromQRScan(true);
          setIsModalOpen(true);
        } else {
          console.error("No location found for locationId:", foundItem.locationId);
          toast({
            title: "Error",
            description: "Location data not found for this item.",
            variant: "destructive",
          });
        }
      } catch (error) {
        console.error("Error processing QR code:", error);
        toast({
          title: "Error",
          description: "Failed to process QR code. Please try again.",
          variant: "destructive",
        });
      }
    };
    
    processQRCodeFromURL().finally(() => {
      // Clear the localStorage QR code after processing to prevent reprocessing
      if (user && localStorage.getItem('pendingQrCode')) {
        console.log("Clearing processed QR code from localStorage");
        localStorage.removeItem('pendingQrCode');
      }
    });
  }, [items, locations, isModalOpen, showRewardModal, showQRCodeModal, showCompletionModal, toast, location, user]);

  // Find the default hunt (prioritize isDefault, then earliest start date that hasn't passed end date)
  const getDefaultHunt = () => {
    if (!hunts || !Array.isArray(hunts)) return null;
    
    // Helper to check if user has participated in a secret hunt
    const hasParticipatedInSecretHunt = (hunt: any) => {
      if (!hunt.isSecret) return true; // Non-secret hunts are always accessible
      if (!Array.isArray(collections) || !Array.isArray(profiles) || !Array.isArray(items)) return false;
      
      // Get all items from this specific hunt
      const huntItems = items.filter((item: any) => item.huntId === hunt.id);
      const huntItemIds = huntItems.map((item: any) => item.id);
      
      // Check if any of the user's profiles have collected any item from this hunt
      const hasParticipated = collections.some((collection: any) => 
        huntItemIds.includes(collection.itemId) && 
        profiles.some((profile: any) => profile.id === collection.profileId)
      );
      
      console.log(`Secret hunt participation check - Hunt: ${hunt.name} (ID: ${hunt.id}), hasParticipated: ${hasParticipated}`);
      if (hunt.isSecret) {
        console.log('Hunt items:', huntItems.map((item: any) => ({ id: item.id, name: item.name })));
        console.log('Hunt item IDs:', huntItemIds);
        console.log('User profiles:', profiles?.map((p: any) => ({ id: p.id, name: `${p.firstName} ${p.lastName}` })));
        console.log('Collections from this hunt:', collections.filter((c: any) => 
          huntItemIds.includes(c.itemId) && 
          profiles.some((p: any) => p.id === c.profileId)
        ));
        console.log('Total collections count:', collections?.length || 0);
      }
      
      return hasParticipated;
    };
    
    // First check if there's a hunt marked as default and user can access it
    const defaultHunt = hunts.find((hunt: any) => hunt.isDefault);
    if (defaultHunt) {
      const canAccess = hasParticipatedInSecretHunt(defaultHunt);
      console.log("Default hunt check:", defaultHunt.name, "isSecret:", defaultHunt.isSecret, "canAccess:", canAccess);
      if (canAccess) {
        console.log("Using default hunt:", defaultHunt.name);
        return defaultHunt;
      } else {
        console.log("Default hunt is secret and user hasn't participated, finding alternative");
      }
    }
    
    // If default hunt is secret and user hasn't participated, or no default is marked, find accessible active hunts
    const now = new Date();
    const activeHunts = hunts.filter((hunt: any) => {
      // Check if user can access this hunt (secret collection check)
      if (!hasParticipatedInSecretHunt(hunt)) return false;
      
      // If hunt has no end date, it's an ongoing collection
      if (!hunt.endDate) return true;
      
      const endDate = new Date(hunt.endDate);
      return endDate > now;
    });
    
    if (activeHunts.length === 0) return null;
    
    // Sort by start date (earliest first), handle null start dates
    activeHunts.sort((a: any, b: any) => {
      if (!a.startDate && !b.startDate) return 0;
      if (!a.startDate) return 1; // No start date goes to end
      if (!b.startDate) return -1; // No start date goes to end
      return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
    });
    
    return activeHunts[0];
  };

  // Initialize currentHuntId with URL parameter, user's currentHunt (if active), or default hunt
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const huntFromUrl = urlParams.get('hunt');
    
    // First priority: URL parameter
    if (huntFromUrl && hunts) {
      // Try to find hunt by ID first, then by name slug
      let foundHunt = hunts.find((hunt: any) => hunt.id.toString() === huntFromUrl);
      
      if (!foundHunt) {
        // Convert hunt name to slug and compare with URL parameter
        foundHunt = hunts.find((hunt: any) => 
          hunt.name.toLowerCase().replace(/\s+/g, '-') === huntFromUrl.toLowerCase()
        );
      }
      
      if (foundHunt) {
        setCurrentHuntId(foundHunt.id);
        return;
      }
    }
    
    // Second priority: User's currentHunt field (for logged-in users) - but only if it's still active
    if (userData?.currentHunt && hunts) {
      console.log("Hunt selection debug:", {
        userCurrentHunt: userData.currentHunt,
        availableHunts: hunts.map(h => ({ id: h.id, name: h.name }))
      });
      const userCurrentHunt = hunts.find((hunt: any) => hunt.id === userData.currentHunt);
      if (userCurrentHunt) {
        // Check if the user's current hunt has ended using the same logic as the rest of the app
        const now = new Date();
        let isHuntEnded = false;
        
        if (userCurrentHunt.endDate) {
          // Use the same end-of-day logic as elsewhere in the app
          const endDate = new Date(userCurrentHunt.endDate);
          endDate.setHours(23, 59, 59, 999); // End of day
          isHuntEnded = now > endDate;
        }
        
        if (!isHuntEnded) {
          console.log("Found user's current hunt:", userCurrentHunt.name);
          setCurrentHuntId(userCurrentHunt.id);
          return;
        } else {
          console.log("User's current hunt has ended, will use default collection");
        }
      } else {
        console.log("User's current hunt not found in hunts array");
      }
    }
    
    // Fall back to default hunt
    const defaultHunt = getDefaultHunt();
    if (defaultHunt) {
      setCurrentHuntId(defaultHunt.id);
    }
  }, [hunts, userData, collections, profiles]);

  // Function to change current collection
  const changeCurrentCollection = (huntId: number) => {
    setCurrentHuntId(huntId);
    // Update URL to reflect current hunt
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set('hunt', huntId.toString());
    window.history.pushState({}, '', newUrl.toString());
    // Scroll to top of page to show the new collection
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleItemClick = (item: any, location: any) => {
    console.log("Item clicked:", item, "Location:", location);
    setSelectedItem(item);
    setSelectedLocation(location);
    setFromQRScan(false);
    setIsModalOpen(true);
  };

  // Reward modal handlers
  const handleRewardModalClose = () => {
    setShowRewardModal(false);
    setRewardData(null);
    setPendingCollectionData(null);
    setCurrentRewardQRCode(null);
    
    // Remove QR parameter from URL when closing reward modal to prevent reprocessing
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.delete('qr');
    window.history.replaceState({}, document.title, newUrl.pathname + newUrl.search);
  };

  const handleRewardLetsGo = () => {
    setShowRewardModal(false);
    
    if (pendingCollectionData) {
      // Show collection confirmation modal with the stored data
      setSelectedItem(pendingCollectionData.item);
      setSelectedLocation(pendingCollectionData.location);
      setFromQRScan(true);
      setIsModalOpen(true);
      
      // Store the reward QR code for claiming during collection
      setCurrentRewardQRCode(pendingCollectionData.rewardQRCode || null);
      
      // Clear pending data
      setPendingCollectionData(null);
    }
    
    setRewardData(null);
  };

  const handleCollect = (profileId: number, withPhoto: boolean) => {
    if (!selectedItem) return;
    collectMutation.mutate({
      profileId,
      itemId: selectedItem.id,
      withPhoto,
      rewardQRCode: currentRewardQRCode // Include reward QR code for claiming
    });
  };

  const handleCameraCapture = () => {
    setShowQRCodeModal(true);
  };

  const handleProfileChange = (profileId: number) => {
    setSelectedProfileId(profileId);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedItem(null);
    setSelectedLocation(null);
    setCurrentRewardQRCode(null); // Clear reward QR code
    
    // Remove QR parameter from URL when closing modal
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.delete('qr');
    window.history.replaceState({}, document.title, newUrl.pathname + newUrl.search);
  };

  const handleRewardRevealClose = async () => {
    console.log('handleRewardRevealClose called');
    setShowRewardRevealModal(false);
    setRewardRevealData(null);
    
    // Check if we have pending completion to show
    if (pendingCompletion) {
      console.log('Found pending completion:', pendingCompletion);
      // Show the completion modal with queued data
      setCompletionProfileId(pendingCompletion.profileId);
      setCompletionHuntId(pendingCompletion.huntId);
      setShowCompletionModal(true);
      setPendingCompletion(null);
    } else {
      console.log('No pending completion - checking for delayed completion');
      console.log('currentRewardQRCode:', currentRewardQRCode);
      console.log('selectedItem from QR:', selectedItem);
      console.log('selectedProfileId:', selectedProfileId);
      
      // For reward flows, always run completion check after reveal closes
      if (selectedItem && !selectedItem.isExclusive && selectedProfileId) {
        console.log('Running delayed completion check after reward reveal closed for item:', selectedItem.name);
        await checkCollectionCompletion(selectedProfileId, selectedItem.id, true); // true = isDelayedCheck
      } else {
        console.log('Conditions not met for delayed completion check');
      }
      
      // Close the collection modal if no completion modal was shown
      setTimeout(() => {
        if (!showCompletionModal) {
          console.log('Closing collection modal after reward reveal');
          handleCloseModal();
        } else {
          console.log('Completion modal is showing, not closing collection modal');
        }
      }, 100);
    }
  };

  // Check if a profile has completed all non-exclusive items in a specific hunt
  const checkCollectionCompletion = async (profileId: number, collectedItemId?: number, isDelayedCheck = false) => {
    try {
      console.log('Checking collection completion for profile:', profileId, 'item:', collectedItemId);
      
      // Get fresh data from server
      const [collectionsResponse, itemsResponse, huntsResponse] = await Promise.all([
        fetch(`/api/collections/${profileId}`),
        fetch('/api/admin/items'),
        fetch('/api/admin/hunts')
      ]);
      
      if (!collectionsResponse.ok) {
        console.error('Failed to fetch collections:', collectionsResponse.status);
        return;
      }
      
      if (!itemsResponse.ok) {
        console.error('Failed to fetch items:', itemsResponse.status);
        return;
      }
      
      if (!huntsResponse.ok) {
        console.error('Failed to fetch hunts:', huntsResponse.status);
        return;
      }
      
      let profileCollections, allItems, allHunts;
      
      try {
        profileCollections = await collectionsResponse.json();
      } catch (error) {
        console.error('Error parsing collections JSON:', error);
        return;
      }
      
      try {
        allItems = await itemsResponse.json();
      } catch (error) {
        console.error('Error parsing items JSON:', error);
        return;
      }
      
      try {
        allHunts = await huntsResponse.json();
      } catch (error) {
        console.error('Error parsing hunts JSON:', error);
        return;
      }
      
      console.log('Profile collections:', profileCollections.length);
      console.log('All items:', allItems.length);
      console.log('All hunts:', allHunts.length);
      
      // If we have a collected item ID, only check that hunt
      let huntsToCheck: number[] = [];
      if (collectedItemId) {
        const collectedItem = allItems.find((item: any) => item.id === collectedItemId);
        if (collectedItem) {
          huntsToCheck = [collectedItem.huntId];
          console.log(`Checking only hunt ${collectedItem.huntId} for item ${collectedItemId}`);
        }
      } else {
        // Fall back to checking all hunts that have collections
        const collectionsByHunt: { [huntId: number]: any[] } = {};
        profileCollections.forEach((collection: any) => {
          if (collection.photoStatus === 'approved') {
            const item = allItems.find((item: any) => item.id === collection.itemId);
            if (item) {
              const huntId = item.huntId;
              if (!collectionsByHunt[huntId]) {
                collectionsByHunt[huntId] = [];
              }
              collectionsByHunt[huntId].push(collection);
            }
          }
        });
        huntsToCheck = Object.keys(collectionsByHunt).map(id => parseInt(id));
      }
      
      console.log('Hunts to check:', huntsToCheck);
      
      // Check each specified hunt for completion
      for (const huntId of huntsToCheck) {
        const hunt = allHunts.find((h: any) => h.id === huntId);
        if (!hunt || !hunt.isActive) {
          console.log(`Skipping inactive hunt ${huntId}`);
          continue;
        }
        
        // Skip ongoing collections (hunts without end dates)
        if (!hunt.endDate) {
          console.log(`Skipping ongoing collection ${huntId} (${hunt.name}) - no completion modal for ongoing hunts`);
          continue;
        }
        
        // Get non-exclusive items for this hunt
        const huntItems = allItems.filter((item: any) => 
          item.huntId === huntId && !item.isExclusive && item.isActive
        );
        
        // Get approved collections for this hunt - ONLY for non-exclusive items
        const huntCollections = profileCollections.filter((collection: any) => {
          if (collection.photoStatus !== 'approved') return false;
          const item = allItems.find((item: any) => item.id === collection.itemId);
          return item && item.huntId === huntId && !item.isExclusive; // Only include non-exclusive items
        });
        
        // Remove duplicates from collections (keep most recent per item)
        const uniqueCollections = huntCollections.reduce((acc: any[], current: any) => {
          const existing = acc.find((c: any) => c.itemId === current.itemId);
          if (!existing) {
            acc.push(current);
          } else if (new Date(current.submittedAt).getTime() > new Date(existing.submittedAt).getTime()) {
            const index = acc.indexOf(existing);
            acc[index] = current;
          }
          return acc;
        }, []);
        
        console.log(`Hunt ${huntId} (${hunt.name}): ${uniqueCollections.length}/${huntItems.length} items collected`);
        console.log(`Hunt items:`, huntItems.map((item: any) => ({ id: item.id, name: item.name })));
        console.log(`Collections:`, uniqueCollections.map((c: any) => ({ itemId: c.itemId, status: c.photoStatus })));
        
        // Check if completion criteria is met
        if (huntItems.length > 0 && uniqueCollections.length >= huntItems.length) {
          console.log(`🎉 Hunt ${huntId} (${hunt.name}) completed! Triggering completion modal`);
          
          // For delayed checks (after reward reveal closes), always show immediately
          // For regular checks during reward flows, queue it
          if (showRewardRevealModal && !isDelayedCheck) {
            console.log('Queueing completion for after reward reveal modal closes');
            setPendingCompletion({ profileId, huntId });
          } else {
            // Show completion modal immediately
            console.log('Showing completion modal immediately');
            setCompletionProfileId(profileId);
            setCompletionHuntId(huntId);
            setShowCompletionModal(true);
          }
          
          // Only trigger for the first completed hunt found
          return;
        }
      }
      
      console.log('No completed hunts found for this profile');
      
    } catch (error) {
      console.error('Error checking collection completion:', error);
    }
  };

  const handleItemFound = (item: any, location: any, fromQRScan = true) => {
    console.log("Item found via QR scan:", item, "Location:", location);
    setSelectedItem(item);
    setSelectedLocation(location);
    setFromQRScan(fromQRScan);
    setShowQRCodeModal(false);
    setIsModalOpen(true);
  };

  // Get current hunt for countdown banner
  const getCurrentHunt = () => {
    if (!hunts || !Array.isArray(hunts)) return null;
    if (currentHuntId) {
      return hunts.find((hunt: any) => hunt.id === currentHuntId);
    }
    return getDefaultHunt();
  };

  const currentHunt = getCurrentHunt();

  return (
    <Layout
      beforeContent={
        <HuntSwitcher 
          currentHuntId={currentHuntId} 
          onHuntChange={(huntId) => changeCurrentCollection(huntId)}
        />
      }
    >
      <NewDashboardBanner huntId={currentHuntId} />
      
      {/* Collection Countdown Banner */}
      {currentHunt && (
        <div className="py-3 px-4 text-center font-medium text-gray-800" style={{ backgroundColor: '#b2dcf6' }}>
          <div>
            {(() => {
              const now = new Date();
              
              // Handle hunts without dates - show "Ongoing Collection"
              if (!currentHunt.startDate && !currentHunt.endDate) {
                return "Ongoing Collection";
              }
              
              // Handle hunts with only end date
              if (!currentHunt.startDate && currentHunt.endDate) {
                if (isDateInFuture(currentHunt.endDate)) {
                  const endDateET = getEndOfDayET(currentHunt.endDate);
                  if (!endDateET) return "Ongoing Collection";
                  
                  const msRemaining = endDateET.getTime() - now.getTime();
                  const daysLeft = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));
                  
                  if (daysLeft === 1) {
                    return "Last day to collect!";
                  } else {
                    return `${daysLeft} days left to collect!`;
                  }
                } else {
                  const endDateET = getEndOfDayET(currentHunt.endDate);
                  if (!endDateET) return "Collection Ended";
                  
                  return `Ended on ${endDateET.toLocaleDateString('en-US', { 
                    timeZone: 'America/New_York',
                    month: 'long', 
                    day: 'numeric', 
                    year: 'numeric' 
                  })}`;
                }
              }
              
              // Handle hunts with start date but no end date
              if (currentHunt.startDate && !currentHunt.endDate) {
                // Parse start date the same way as ManageHunts to avoid timezone issues
                const dateStr = typeof currentHunt.startDate === 'string' && currentHunt.startDate.includes('T') ? currentHunt.startDate.split('T')[0] : currentHunt.startDate;
                const [year, month, day] = String(dateStr).split('-');
                const startDateET = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
                
                if (now < startDateET) {
                  return `Starts on ${startDateET.toLocaleDateString('en-US', { 
                    month: 'long', 
                    day: 'numeric', 
                    year: 'numeric' 
                  })}`;
                } else {
                  return "Ongoing Collection";
                }
              }
              
              // Handle hunts with both start and end dates
              // Parse start date the same way as ManageHunts to avoid timezone issues
              const startDateStr = typeof currentHunt.startDate === 'string' && currentHunt.startDate.includes('T') ? currentHunt.startDate.split('T')[0] : currentHunt.startDate;
              const [startYear, startMonth, startDay] = String(startDateStr).split('-');
              const startDateET = new Date(parseInt(startYear), parseInt(startMonth) - 1, parseInt(startDay));
              const endDateET = getEndOfDayET(currentHunt.endDate);

              if (startDateET && now < startDateET) {
                // Not started yet
                return `Starts on ${startDateET.toLocaleDateString('en-US', { 
                  month: 'long', 
                  day: 'numeric', 
                  year: 'numeric' 
                })}`;
              } else if (isDateInFuture(currentHunt.endDate)) {
                // Active - show days left
                if (!endDateET) return "Ongoing Collection";
                
                const msRemaining = endDateET.getTime() - now.getTime();
                const daysLeft = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));
                
                if (daysLeft === 1) {
                  return "Last day to collect!";
                } else {
                  return `${daysLeft} days left to collect!`;
                }
              } else {
                // Ended
                if (!endDateET) return "Collection Ended";
                
                return `Ended on ${endDateET.toLocaleDateString('en-US', { 
                  timeZone: 'America/New_York',
                  month: 'long', 
                  day: 'numeric', 
                  year: 'numeric' 
                })}`;
              }
            })()}
          </div>
          
          {/* Hunt Description below countdown text */}
          {currentHunt.description && (
            <div className="mt-2 text-sm font-normal text-gray-700 max-w-4xl mx-auto">
              {parseMarkdownLinks(currentHunt.description)}
            </div>
          )}
        </div>
      )}

      {/* Grand Prize Winner Banner - Only show for the winning user */}
      {(() => {
        if (!currentHunt || !currentHunt.hasGrandPrize || !grandPrizeWinner || !grandPrizeWinner.length || !userData) {
          return null;
        }
        
        const winner = grandPrizeWinner[0];
        // Check if the current user's email matches the winning user's email
        const isWinnerUser = userData.email === winner.userEmail;
        
        if (!isWinnerUser) {
          return null;
        }
        
        return (
          <div className="bg-gradient-to-r from-yellow-100 via-yellow-50 to-orange-100 border-2 border-yellow-300 rounded-lg mx-4 mb-4 mt-4 p-4 shadow-lg">
            <div className="flex items-center justify-center gap-3">
              <Trophy className="h-8 w-8 text-yellow-600" />
              <div className="text-center">
                <p className="text-xl font-bold text-yellow-800 mb-1">
                  {winner.profileFirstName} {winner.profileLastName} Won the Grand Prize!
                </p>
                <p className="text-sm text-yellow-600 mt-1">
                  {currentHunt.grandPrizeDescription || "Grand Prize details coming soon!"}
                </p>
              </div>
              <Trophy className="h-8 w-8 text-yellow-600" />
            </div>
          </div>
        );
      })()}
      
      {/* Navigation Tabs */}
      <Tabs defaultValue="items" className="w-full">
        <div className="bg-white border-b border-gray-200 sticky top-20 z-10">
          <TabsList className="grid w-full grid-cols-2 bg-transparent h-auto p-0">
            <TabsTrigger 
              value="items"
              className="py-3 px-4 data-[state=active]:border-b-2 data-[state=active]:border-primary-600 data-[state=active]:text-primary-600 rounded-none"
            >
              View Items
            </TabsTrigger>
            <TabsTrigger 
              value="leaderboard"
              className="py-3 px-4 data-[state=active]:border-b-2 data-[state=active]:border-primary-600 data-[state=active]:text-primary-600 rounded-none"
            >
              <Trophy className="mr-2 h-4 w-4" style={{ color: '#be8a40' }} />
              <span style={{ color: '#be8a40' }}>Leaderboard</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="items" className="m-0">
          <div className="container mx-auto px-4 py-6">
            {/* Profile Selector for logged-in users */}
            {user && profiles && profiles.length > 0 && (
              <div className="mb-6 flex items-center justify-center gap-3">
                <label className="text-sm font-medium text-gray-700">
                  Collector:
                </label>
                <select
                  value={selectedProfileId}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === "add_collector") {
                      setShowManageHuntersModal(true);
                    } else {
                      setSelectedProfileId(Number(value));
                    }
                  }}
                  className="min-w-48 p-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-[#173075] focus:border-[#173075]"
                >
                  {profiles.map((profile: any) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.firstName} {profile.lastName}
                    </option>
                  ))}
                  <option value="add_collector" className="text-blue-600 font-medium">
                    + Add Collector
                  </option>
                </select>
              </div>
            )}
            
            <NewItemGrid 
              onItemClick={handleItemClick} 
              huntId={currentHuntId}
              profileId={user ? selectedProfileId : undefined}
            />
          </div>
        </TabsContent>

        <TabsContent value="leaderboard" className="m-0">
          <div className="container mx-auto px-4 py-6 space-y-6">
            <Leaderboard huntId={currentHuntId} userProfiles={profiles} />
          </div>
        </TabsContent>
      </Tabs>

      {/* Business Engagement Metrics - Always Visible */}
      <div className="container mx-auto px-4 py-6">
        <Card className="bg-gradient-to-r from-navy/5 to-blue-50 border-navy/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-navy">
              <TrendingUp className="h-5 w-5" />
              The BumpaGo Impact
            </CardTitle>
            <p className="text-gray-600">Uniting Businesses and Communities Through Fun, Discovery, and Connection</p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
              <div className="text-center p-3 bg-white rounded-lg border border-navy/10">
                <Target className="h-6 w-6 text-navy mx-auto mb-1" />
                <div className="text-2xl font-bold text-navy">
                  {platformStatsLoading ? (
                    <Loader className="h-6 w-6 animate-spin mx-auto" />
                  ) : (
                    platformStats?.totalCollections?.toLocaleString() || 0
                  )}
                </div>
                <div className="text-xs font-medium text-gray-600">Items Collected</div>
              </div>
              
              <div className="text-center p-3 bg-white rounded-lg border border-navy/10">
                <Users className="h-6 w-6 text-navy mx-auto mb-1" />
                <div className="text-2xl font-bold text-navy">
                  {platformStatsLoading ? (
                    <Loader className="h-6 w-6 animate-spin mx-auto" />
                  ) : (
                    platformStats?.totalProfiles?.toLocaleString() || 0
                  )}
                </div>
                <div className="text-xs font-medium text-gray-600">Collectors</div>
              </div>
              
              <div className="text-center p-3 bg-white rounded-lg border border-navy/10">
                <MapPin className="h-6 w-6 text-navy mx-auto mb-1" />
                <div className="text-2xl font-bold text-navy">
                  {platformStatsLoading ? (
                    <Loader className="h-6 w-6 animate-spin mx-auto" />
                  ) : (
                    platformStats?.uniqueZipCodes?.toLocaleString() || 0
                  )}
                </div>
                <div className="text-xs font-medium text-gray-600">Zip Codes Reached</div>
              </div>

              <div className="text-center p-3 bg-white rounded-lg border border-navy/10">
                <Building2 className="h-6 w-6 text-navy mx-auto mb-1" />
                <div className="text-2xl font-bold text-navy">
                  {locationsLoading ? (
                    <Loader className="h-6 w-6 animate-spin mx-auto" />
                  ) : (
                    locations?.length?.toLocaleString() || 0
                  )}
                </div>
                <div className="text-xs font-medium text-gray-600">Business Partners</div>
              </div>
            </div>
            
            <div className="bg-white p-6 rounded-lg border border-navy/10">
              <div className="text-center">
                <h3 className="text-lg font-semibold text-navy mb-2">Partner with BumpaGo</h3>
                <p className="text-gray-600 mb-4">
                  Join our growing network of business partners and connect with an engaged community of local explorers. 
                  Create custom scavenger hunts that drive foot traffic to your location while providing memorable 
                  experiences for participants.
                </p>
                <Link href="/partners">
                  <Button className="bg-navy hover:bg-navy/90 text-white">
                    Become a Partner
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Floating Corner Tab for Referrals */}
      {user && userData && (
        <ReferralCornerTab userId={userData.id} />
      )}

      {/* SEO Content Section */}
      <section className="mt-4 px-4 w-full text-left text-sm text-gray-700">
        <h2 className="text-2xl font-bold text-navy mb-2">What is BumpaGo?</h2>
        <p className="mb-4">
          BumpaGo is a family-friendly scavenger hunt app that turns everyday outings into epic adventures. Kids collect hidden 3D-printed miniatures from local businesses while parents track their progress and join in on the fun.
        </p>

        <h3 className="text-2xl font-bold text-navy mb-1">How it Works</h3>
        <ul className="list-disc pl-5 mb-4">
          <li>Use the app to discover where all the minis are hiding</li>
          <li>Scan a QR code at each stop to log your finds</li>
          <li>Track your family's collection and see how you stack up on the leaderboard</li>
          <li>Complete the collection to unlock rewards and a chance to win the Grand Prize!</li>
        </ul>

        <h3 className="text-2xl font-bold text-navy mb-1">Race for Exclusives</h3>
        <p className="mb-4">
          Be the first to know when limited-edition minis are dropped! You'll get notified when exclusive items are released — but you'll have to act fast before they're gone.
        </p>
      </section>

      {/* Blog Posts Section */}
      <BlogPosts />

      {/* Other Active Collections Section */}
      {(() => {
        const now = new Date();
        const otherActiveHunts = hunts?.filter((hunt: any) => {
          // Skip the current hunt
          if (hunt.id === currentHuntId) return false;
          
          // Check if hunt is secret and user hasn't participated
          if (hunt.isSecret && Array.isArray(collections) && Array.isArray(profiles) && Array.isArray(items)) {
            // Get all items from this specific hunt
            const huntItems = items.filter((item: any) => item.huntId === hunt.id);
            const huntItemIds = huntItems.map((item: any) => item.id);
            
            // Check if any of the user's profiles have collected any item from this hunt
            const hasParticipated = collections.some((collection: any) => 
              huntItemIds.includes(collection.itemId) && 
              profiles.some((profile: any) => profile.id === collection.profileId)
            );
            if (!hasParticipated) return false;
          }
          
          // If hunt has no end date, it's an ongoing collection
          if (!hunt.endDate) return hunt.isActive;
          
          // Use proper Eastern Time end-of-day logic
          const endDateET = getEndOfDayET(hunt.endDate);
          const isStillActive = endDateET ? now < endDateET : false;
          
          return hunt.isActive && isStillActive;
        }) || [];
        
        return otherActiveHunts.length > 0 && (
          <div className="p-4 bg-gray-50 border-t border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              Want to have more fun? Check out these other collections
            </h3>
            <div className="space-y-2">
              {otherActiveHunts.map((hunt: any) => (
                <button
                  key={hunt.id}
                  onClick={() => changeCurrentCollection(hunt.id)}
                  className="w-full text-left p-3 bg-white rounded-lg border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                        {hunt.bannerImageUrl ? (
                          <img
                            src={hunt.bannerImageUrl}
                            alt={hunt.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-r from-blue-500 to-purple-600 flex items-center justify-center">
                            <span className="text-white text-lg">🏆</span>
                          </div>
                        )}
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">{hunt.name}</h4>
                        <p className="text-sm text-gray-600">{parseMarkdownLinks(hunt.description)}</p>
                        {(() => {
                          const now = new Date();
                          
                          // Handle hunts without dates - show "Ongoing"
                          if (!hunt.startDate && !hunt.endDate) {
                            return (
                              <p className="text-xs text-green-600 font-medium">
                                Ongoing Collection
                              </p>
                            );
                          }
                          
                          // Handle hunts with only end date
                          if (!hunt.startDate && hunt.endDate) {
                            const endDateET = getEndOfDayET(hunt.endDate);
                            if (endDateET && endDateET > now) {
                              const daysLeft = Math.ceil((endDateET.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                              return (
                                <p className="text-xs text-green-600 font-medium">
                                  Ends in {daysLeft} day{daysLeft !== 1 ? 's' : ''}
                                </p>
                              );
                            } else {
                              const displayDate = new Date(hunt.endDate);
                              return (
                                <p className="text-xs text-gray-500 font-medium">
                                  Ended on {displayDate.toLocaleDateString('en-US', { timeZone: 'America/New_York' })}
                                </p>
                              );
                            }
                          }
                          
                          // Handle hunts with only start date
                          if (hunt.startDate && !hunt.endDate) {
                            const startDate = new Date(hunt.startDate);
                            if (startDate > now) {
                              const daysUntilStart = Math.ceil((startDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                              return (
                                <p className="text-xs text-blue-600 font-medium">
                                  Starts in {daysUntilStart} day{daysUntilStart !== 1 ? 's' : ''}
                                </p>
                              );
                            } else {
                              return (
                                <p className="text-xs text-green-600 font-medium">
                                  Ongoing Collection
                                </p>
                              );
                            }
                          }
                          
                          // Handle hunts with both start and end dates
                          const startDate = new Date(hunt.startDate);
                          const endDateET = getEndOfDayET(hunt.endDate);
                          
                          if (startDate > now) {
                            // Upcoming
                            const daysUntilStart = Math.ceil((startDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                            return (
                              <p className="text-xs text-blue-600 font-medium">
                                Starts in {daysUntilStart} day{daysUntilStart !== 1 ? 's' : ''}
                              </p>
                            );
                          } else if (endDateET && endDateET > now) {
                            // Active/Ongoing - use Eastern Time end-of-day logic
                            const daysLeft = Math.ceil((endDateET.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                            return (
                              <p className="text-xs text-green-600 font-medium">
                                Ends in {daysLeft} day{daysLeft !== 1 ? 's' : ''}
                              </p>
                            );
                          } else {
                            // Past - display original date for consistency
                            const displayDate = new Date(hunt.endDate);
                            return (
                              <p className="text-xs text-gray-500 font-medium">
                                Ended on {displayDate.toLocaleDateString('en-US', { timeZone: 'America/New_York' })}
                              </p>
                            );
                          }
                        })()}
                      </div>
                    </div>
                    <ChevronDown className="h-5 w-5 text-gray-400 transform -rotate-90" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Past Collections Section */}
      {(() => {
        const now = new Date();
        const pastHunts = hunts?.filter((hunt: any) => {
          // Skip the current hunt
          if (hunt.id === currentHuntId) return false;
          
          // Check if hunt is secret and user hasn't participated
          if (hunt.isSecret && Array.isArray(collections) && Array.isArray(profiles) && Array.isArray(items)) {
            // Get all items from this specific hunt
            const huntItems = items.filter((item: any) => item.huntId === hunt.id);
            const huntItemIds = huntItems.map((item: any) => item.id);
            
            // Check if any of the user's profiles have collected any item from this hunt
            const hasParticipated = collections.some((collection: any) => 
              huntItemIds.includes(collection.itemId) && 
              profiles.some((profile: any) => profile.id === collection.profileId)
            );
            if (!hasParticipated) return false;
          }
          
          // Only show hunts with end dates that have passed (using Eastern Time end-of-day logic)
          if (!hunt.endDate) return false;
          
          const endDateET = getEndOfDayET(hunt.endDate);
          const hasPassed = endDateET ? now >= endDateET : false;
          
          return hunt.isActive && hasPassed;
        }) || [];
        
        return pastHunts.length > 0 && (
          <div className="p-4 bg-gray-100 border-t border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              Relive the fun of past collections
            </h3>
            <div className="space-y-2">
              {pastHunts.map((hunt: any) => (
                <button
                  key={hunt.id}
                  onClick={() => changeCurrentCollection(hunt.id)}
                  className="w-full text-left p-3 bg-white rounded-lg border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-colors opacity-75"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                        {hunt.bannerImageUrl ? (
                          <img
                            src={hunt.bannerImageUrl}
                            alt={hunt.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-r from-gray-400 to-gray-600 flex items-center justify-center">
                            <span className="text-white text-lg">🏆</span>
                          </div>
                        )}
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">{hunt.name}</h4>
                        <p className="text-sm text-gray-600">{parseMarkdownLinks(hunt.description)}</p>
                        <p className="text-xs text-gray-500 font-medium">
                          Ended on {new Date(hunt.endDate).toLocaleDateString('en-US', { timeZone: 'America/New_York' })}
                        </p>
                      </div>
                    </div>
                    <ChevronDown className="h-5 w-5 text-gray-400 transform -rotate-90" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Reward Celebration Modal */}
      <RewardCelebrationModal
        isOpen={showRewardModal}
        onClose={handleRewardModalClose}
        onLetsGo={handleRewardLetsGo}
        rewardTypeName={rewardData?.rewardTypeName || ""}
        isClaimed={rewardData?.isClaimed || false}
      />

      {/* Collection Confirmation Modal */}
      <CollectionConfirmationModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        item={selectedItem}
        location={selectedLocation}
        profileId={selectedProfileId}
        profiles={profiles || []}
        onCollect={handleCollect}
        onCameraCapture={handleCameraCapture}
        onProfileChange={handleProfileChange}
        isCollecting={collectMutation.isPending}
        fromQRScan={fromQRScan}
      />

      {/* QR Code Scanner Modal */}
      <QRCodeModal
        isOpen={showQRCodeModal}
        onClose={() => setShowQRCodeModal(false)}
        profileId={selectedProfileId}
        onItemFound={handleItemFound}
      />

      {/* Automatic Profile Creation Modal */}
      {user && (
        <ManageHunters
          isOpen={showManageHuntersModal}
          onClose={() => {
            setShowManageHuntersModal(false);
            setHasClosedManageHuntersModal(true);
          }}
          firebaseUid={user.uid}
          currentProfileId={selectedProfileId}
          onProfileAdded={() => {
            setShowManageHuntersModal(false);
            // Refresh profiles query to update the UI
            queryClient.invalidateQueries({ queryKey: ["/api/profiles/by-firebase", user.uid] });
          }}
        />
      )}

      {/* Collection Completion Modal */}
      <CompletionModal
        isOpen={showCompletionModal}
        onClose={() => {
          setShowCompletionModal(false);
          setCompletionProfileId(null);
          setCompletionHuntId(null);
          
          // Close the collection modal after completion modal is dismissed
          handleCloseModal();
        }}
        profileId={completionProfileId || 0}
        huntId={completionHuntId}
      />

      {/* Reward Reveal Modal */}
      <RewardRevealModal
        isOpen={showRewardRevealModal}
        onClose={handleRewardRevealClose}
        rewardTypeName={rewardRevealData?.rewardTypeName || ""}
        rewardDescription={rewardRevealData?.rewardDescription}
        expirationDate={rewardRevealData?.expirationDate}
      />
    </Layout>
  );
}