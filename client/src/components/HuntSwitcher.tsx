import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation } from "wouter";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ChevronDown, Check, Lock, Sparkles, Clock, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface HuntSwitcherProps {
  currentHuntId: number | null;
  onHuntChange?: (huntId: number) => void;
}

export default function HuntSwitcher({ currentHuntId, onHuntChange }: HuntSwitcherProps) {
  const { user } = useAuth();
  const [location, setLocation] = useLocation();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const queryClient = useQueryClient();
  
  // Scroll navigation state
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);
  const hasAutoScrolled = useRef(false);

  const { data: hunts = [] } = useQuery({
    queryKey: ["/api/admin/hunts"],
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["/api/profiles/by-firebase", user?.uid],
    enabled: !!user?.uid,
  });

  const { data: collections = [] } = useQuery({
    queryKey: ["/api/admin/collections"],
  });

  const { data: items = [] } = useQuery({
    queryKey: ["/api/admin/items"],
  });

  const { data: userData } = useQuery({
    queryKey: ["/api/users", user?.uid],
    enabled: !!user?.uid,
  });

  // Mutation to update user's current hunt
  const updateCurrentHuntMutation = useMutation({
    mutationFn: async (huntId: number) => {
      if (!user?.uid || !userData || !(userData as any).id) return;
      // Use the numeric user ID for the update, not the Firebase UID
      const response = await fetch(`/api/users/${(userData as any).id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentHunt: huntId }),
      });
      if (!response.ok) throw new Error('Failed to update current hunt');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users", user?.uid] });
    },
  });

  // Check if user has participated in a secret hunt
  const hasParticipatedInSecretHunt = (hunt: any) => {
    if (!hunt.isSecret) return true;
    if (!Array.isArray(collections) || !Array.isArray(profiles) || !Array.isArray(items)) {
      console.log(`Secret hunt check for "${hunt.name}": Missing data arrays`);
      return false;
    }
    if (collections.length === 0 || profiles.length === 0) {
      console.log(`Secret hunt check for "${hunt.name}": No collections or profiles yet`);
      return false;
    }
    
    const huntItems = items.filter((item: any) => item.huntId === hunt.id);
    const huntItemIds = huntItems.map((item: any) => item.id);
    const profileIds = profiles.map((profile: any) => profile.id);
    
    const hasParticipated = collections.some(
      (collection: any) =>
        profileIds.includes(collection.profileId) && huntItemIds.includes(collection.itemId)
    );
    
    console.log(`Secret hunt check for "${hunt.name}":`, {
      huntId: hunt.id,
      huntItemsCount: huntItems.length,
      profileIds,
      hasParticipated
    });
    
    return hasParticipated;
  };

  // Get accessible hunts sorted chronologically (oldest to newest)
  // Hunts without start dates (evergreen/ongoing) appear at the end
  const accessibleHunts = Array.isArray(hunts) ? hunts
    .filter((hunt: any) => {
      if (!hunt.isActive) return false;
      return hasParticipatedInSecretHunt(hunt);
    })
    .sort((a: any, b: any) => {
      // Put hunts without start dates at the end
      if (!a.startDate && !b.startDate) return 0;
      if (!a.startDate) return 1;
      if (!b.startDate) return -1;
      
      const dateA = new Date(a.startDate).getTime();
      const dateB = new Date(b.startDate).getTime();
      return dateA - dateB;
    }) : [];

  // Calculate collection progress for a hunt
  const getHuntProgress = (huntId: number) => {
    if (!Array.isArray(profiles) || !Array.isArray(collections) || !Array.isArray(items)) {
      return { collected: 0, total: 0 };
    }
    
    const huntItems = items.filter((item: any) => 
      item.huntId === huntId && item.isActive && !item.mysteryMode
    );
    const profileIds = profiles.map((p: any) => p.id);
    
    const huntItemIds = huntItems.map((item: any) => item.id);
    const collected = new Set(
      collections
        .filter((c: any) => profileIds.includes(c.profileId) && huntItemIds.includes(c.itemId))
        .map((c: any) => c.itemId)
    ).size;
    
    return { collected, total: huntItems.length };
  };

  // Get hunt status
  const getHuntStatus = (hunt: any) => {
    const now = new Date();
    
    if (hunt.endDate) {
      const endDate = new Date(hunt.endDate);
      const daysUntilEnd = Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      
      if (daysUntilEnd <= 7 && daysUntilEnd > 0) {
        return { label: `${daysUntilEnd}d left`, icon: Clock, variant: "warning" as const };
      }
    }
    
    if (hunt.startDate) {
      const startDate = new Date(hunt.startDate);
      const daysOld = Math.ceil((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      
      if (daysOld <= 7) {
        return { label: "New", icon: Sparkles, variant: "new" as const };
      }
    }
    
    if (hunt.isSecret) {
      return { label: "Secret", icon: Lock, variant: "secret" as const };
    }
    
    return null;
  };

  // Handle hunt selection
  const handleHuntSelect = (huntId: number) => {
    // Update URL
    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set('hunt', huntId.toString());
    window.history.pushState({}, '', newUrl.toString());
    
    // Update user's current hunt in database
    if (user) {
      updateCurrentHuntMutation.mutate(huntId);
    }
    
    // Notify parent component
    if (onHuntChange) {
      onHuntChange(huntId);
    }
    
    // Close sheet on mobile
    setIsSheetOpen(false);
    
    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentHunt = accessibleHunts.find((h: any) => h.id === currentHuntId);

  // Check scroll position to show/hide arrows
  const checkScrollPosition = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    
    const { scrollLeft, scrollWidth, clientWidth } = container;
    setShowLeftArrow(scrollLeft > 0);
    setShowRightArrow(scrollLeft < scrollWidth - clientWidth - 1);
  };

  // Handle scroll navigation
  const scroll = (direction: 'left' | 'right') => {
    const container = scrollContainerRef.current;
    if (!container) return;
    
    const scrollAmount = 300; // pixels to scroll
    const newScrollLeft = direction === 'left' 
      ? container.scrollLeft - scrollAmount
      : container.scrollLeft + scrollAmount;
    
    container.scrollTo({ left: newScrollLeft, behavior: 'smooth' });
  };

  // Check scroll position on mount and when hunts change
  useEffect(() => {
    checkScrollPosition();
    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('scroll', checkScrollPosition);
      window.addEventListener('resize', checkScrollPosition);
      return () => {
        container.removeEventListener('scroll', checkScrollPosition);
        window.removeEventListener('resize', checkScrollPosition);
      };
    }
  }, [accessibleHunts]);

  // Auto-scroll to current hunt on initial mount only
  useEffect(() => {
    if (!currentHuntId || !scrollContainerRef.current || hasAutoScrolled.current) return;
    
    // Find the button for the current hunt
    const currentButton = scrollContainerRef.current.querySelector(
      `[data-testid="hunt-pill-${currentHuntId}"]`
    ) as HTMLElement;
    
    if (currentButton) {
      // Scroll the button into view centered
      currentButton.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      hasAutoScrolled.current = true;
    }
  }, [currentHuntId, accessibleHunts.length]);

  // Hunt pill component
  const HuntPill = ({ hunt, isActive }: { hunt: any; isActive: boolean }) => {
    const progress = getHuntProgress(hunt.id);
    const status = getHuntStatus(hunt);
    
    return (
      <button
        onClick={() => handleHuntSelect(hunt.id)}
        className={cn(
          "flex items-center gap-2 px-4 py-2 rounded-full border-2 transition-all whitespace-nowrap",
          "hover:border-navy/60 hover:bg-navy/5",
          isActive
            ? "border-navy bg-navy text-white hover:bg-navy/90"
            : "border-gray-200 bg-white text-gray-700"
        )}
        data-testid={`hunt-pill-${hunt.id}`}
      >
        {isActive && <Check className="h-4 w-4 flex-shrink-0" />}
        <span className="font-medium">{hunt.name}</span>
        {progress.total > 0 && (
          <Badge 
            variant="secondary" 
            className={cn(
              "text-xs",
              isActive ? "bg-white/20 text-white hover:bg-white/30" : "bg-gray-100"
            )}
          >
            {progress.collected}/{progress.total}
          </Badge>
        )}
        {status && !isActive && (
          <Badge 
            variant="secondary"
            className={cn(
              "text-xs gap-1",
              status.variant === "warning" && "bg-orange-100 text-orange-700",
              status.variant === "new" && "bg-green-100 text-green-700",
              status.variant === "secret" && "bg-purple-100 text-purple-700"
            )}
          >
            <status.icon className="h-3 w-3" />
            {status.label}
          </Badge>
        )}
      </button>
    );
  };

  if (accessibleHunts.length <= 1) return null;

  return (
    <>
      {/* Desktop: Horizontal scrollable pills with navigation arrows */}
      <div className="hidden sm:block border-b border-gray-200 bg-white sticky top-[76px] z-30">
        <div className="max-w-[800px] mx-auto px-4 py-3 relative">
          <div className="flex items-center gap-2">
            {/* Left scroll arrow */}
            {showLeftArrow && (
              <button
                onClick={() => scroll('left')}
                className="absolute left-4 z-10 bg-white/95 hover:bg-gray-100 rounded-full p-1 shadow-md border border-gray-200 transition-all"
                aria-label="Scroll left"
                data-testid="scroll-left-arrow"
              >
                <ChevronLeft className="h-4 w-4 text-gray-700" />
              </button>
            )}
            
            <div 
              ref={scrollContainerRef}
              className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1 flex-1"
            >
              {accessibleHunts.map((hunt: any) => (
                <HuntPill 
                  key={hunt.id} 
                  hunt={hunt} 
                  isActive={hunt.id === currentHuntId} 
                />
              ))}
            </div>
            
            {/* Right scroll arrow */}
            {showRightArrow && (
              <button
                onClick={() => scroll('right')}
                className="absolute right-4 z-10 bg-white/95 hover:bg-gray-100 rounded-full p-1 shadow-md border border-gray-200 transition-all"
                aria-label="Scroll right"
                data-testid="scroll-right-arrow"
              >
                <ChevronRight className="h-4 w-4 text-gray-700" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile: Bottom sheet trigger */}
      <div className="block sm:hidden border-b border-gray-200 bg-white sticky top-[76px] z-30">
        <div className="px-4 py-3">
          <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
            <SheetTrigger asChild>
              <Button 
                variant="outline" 
                className="w-full justify-between"
                data-testid="mobile-hunt-switcher-trigger"
              >
                <span className="flex items-center gap-2">
                  <span className="text-sm font-medium">
                    {currentHunt?.name || "Select Collection"}
                  </span>
                  {currentHunt && (() => {
                    const progress = getHuntProgress(currentHunt.id);
                    return progress.total > 0 ? (
                      <Badge variant="secondary" className="text-xs">
                        {progress.collected}/{progress.total}
                      </Badge>
                    ) : null;
                  })()}
                </span>
                <ChevronDown className="h-4 w-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="bottom" className="h-[60vh]">
              <SheetHeader>
                <SheetTitle>Select Collection</SheetTitle>
              </SheetHeader>
              <div className="mt-6 space-y-2">
                {accessibleHunts.map((hunt: any) => {
                  const progress = getHuntProgress(hunt.id);
                  const status = getHuntStatus(hunt);
                  const isActive = hunt.id === currentHuntId;
                  
                  return (
                    <button
                      key={hunt.id}
                      onClick={() => handleHuntSelect(hunt.id)}
                      className={cn(
                        "w-full p-4 rounded-lg border-2 transition-all text-left",
                        "hover:border-navy/60 hover:bg-navy/5",
                        isActive
                          ? "border-navy bg-navy/5"
                          : "border-gray-200"
                      )}
                      data-testid={`mobile-hunt-option-${hunt.id}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            {isActive && <Check className="h-4 w-4 text-navy flex-shrink-0" />}
                            <h3 className={cn(
                              "font-semibold",
                              isActive ? "text-navy" : "text-gray-900"
                            )}>
                              {hunt.name}
                            </h3>
                          </div>
                          {hunt.description && (
                            <p className="text-sm text-gray-600 mt-1">{hunt.description}</p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          {progress.total > 0 && (
                            <Badge variant="secondary" className="text-xs">
                              {progress.collected}/{progress.total}
                            </Badge>
                          )}
                          {status && (
                            <Badge 
                              variant="secondary"
                              className={cn(
                                "text-xs gap-1",
                                status.variant === "warning" && "bg-orange-100 text-orange-700",
                                status.variant === "new" && "bg-green-100 text-green-700",
                                status.variant === "secret" && "bg-purple-100 text-purple-700"
                              )}
                            >
                              <status.icon className="h-3 w-3" />
                              {status.label}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </>
  );
}
