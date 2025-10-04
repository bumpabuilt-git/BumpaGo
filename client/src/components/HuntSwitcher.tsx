import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation } from "wouter";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ChevronDown, Check, Lock, Sparkles, Clock, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { getEndOfDayET } from "@/lib/dateUtils";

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

  // Note: HuntSwitcher needs items for ALL hunts to calculate participation
  // This is acceptable as it's needed for secret hunt logic across multiple hunts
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
    if (!Array.isArray(collections) || !Array.isArray(profiles) || !Array.isArray(items)) return false;
    if (collections.length === 0 || profiles.length === 0) return false;
    
    const huntItems = items.filter((item: any) => item.huntId === hunt.id);
    const huntItemIds = huntItems.map((item: any) => item.id);
    const profileIds = profiles.map((profile: any) => profile.id);
    
    return collections.some(
      (collection: any) =>
        profileIds.includes(collection.profileId) && huntItemIds.includes(collection.itemId)
    );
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
          "hover:border-yellow-600 hover:bg-yellow-50",
          isActive
            ? "border-yellow-500 bg-yellow-500 text-black hover:bg-yellow-600"
            : "border-gray-200 bg-white text-gray-700"
        )}
        data-testid={`hunt-pill-${hunt.id}`}
      >
        {isActive && <Check className="h-4 w-4 flex-shrink-0" />}
        <span className="font-medium">{hunt.name}</span>
        {(() => {
          const now = new Date();
          const startDate = hunt.startDate ? new Date(hunt.startDate) : null;
          const endDate = hunt.endDate ? getEndOfDayET(hunt.endDate) : null;
          
          // Determine if hunt is upcoming, active, or past
          const isUpcoming = startDate && startDate > now;
          const isPast = endDate && endDate < now;
          const isOngoing = !endDate;
          
          // Format date as "Mon DD" (e.g., "Jan 15")
          const formatDate = (date: Date) => {
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
          };
          
          let dateLabel = null;
          if (isUpcoming && startDate) {
            dateLabel = `Starts ${formatDate(startDate)}`;
          } else if (isOngoing) {
            dateLabel = 'Ongoing';
          } else if (endDate) {
            dateLabel = `${isPast ? 'Ended' : 'Ends'} ${formatDate(endDate)}`;
          }
          
          return dateLabel ? (
            <Badge 
              variant="secondary" 
              className={cn(
                "text-xs",
                isActive ? "bg-black/10 text-black hover:bg-black/20" : "bg-gray-100"
              )}
            >
              {dateLabel}
            </Badge>
          ) : null;
        })()}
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
      <div className="block sm:hidden backdrop-blur-lg bg-white/90 shadow-sm">
        <div className="px-4 py-3 flex justify-center">
          <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
            <SheetTrigger asChild>
              <button 
                className="flex items-center justify-between gap-3 px-5 py-2.5 rounded-full bg-yellow-500 text-black shadow-md hover:shadow-lg active:scale-95 transition-all duration-200 w-full"
                data-testid="mobile-hunt-switcher-trigger"
              >
                <span className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="text-sm font-bold truncate">
                    {currentHunt?.name || "Select Collection"}
                  </span>
                  {currentHunt && (() => {
                    const now = new Date();
                    const startDate = currentHunt.startDate ? new Date(currentHunt.startDate) : null;
                    const endDate = currentHunt.endDate ? getEndOfDayET(currentHunt.endDate) : null;
                    
                    // Determine if hunt is upcoming, active, or past
                    const isUpcoming = startDate && startDate > now;
                    const isPast = endDate && endDate < now;
                    const isOngoing = !endDate;
                    
                    // Format date as "Mon DD" (e.g., "Jan 15")
                    const formatDate = (date: Date) => {
                      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                    };
                    
                    let dateLabel = null;
                    if (isUpcoming && startDate) {
                      dateLabel = `Starts ${formatDate(startDate)}`;
                    } else if (isOngoing) {
                      dateLabel = 'Ongoing';
                    } else if (endDate) {
                      dateLabel = `${isPast ? 'Ended' : 'Ends'} ${formatDate(endDate)}`;
                    }
                    
                    return dateLabel ? (
                      <span className="text-xs bg-black/10 px-2 py-0.5 rounded-full font-medium flex-shrink-0">
                        {dateLabel}
                      </span>
                    ) : null;
                  })()}
                </span>
                <ChevronDown className={cn(
                  "h-4 w-4 flex-shrink-0 transition-transform duration-200",
                  isSheetOpen && "rotate-180"
                )} />
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="h-[60vh] flex flex-col rounded-t-3xl">
              <SheetHeader className="pb-2">
                <SheetTitle className="text-center">Select Collection</SheetTitle>
              </SheetHeader>
              <div className="mt-4 space-y-3 overflow-y-auto flex-1 px-1">
                {accessibleHunts.map((hunt: any) => {
                  const progress = getHuntProgress(hunt.id);
                  const status = getHuntStatus(hunt);
                  const isActive = hunt.id === currentHuntId;
                  
                  return (
                    <button
                      key={hunt.id}
                      onClick={() => handleHuntSelect(hunt.id)}
                      className={cn(
                        "w-full p-4 rounded-2xl transition-all text-left shadow-sm active:scale-[0.98]",
                        isActive
                          ? "bg-gradient-to-br from-navy to-navy/90 text-white shadow-md"
                          : "bg-white hover:bg-gray-50 hover:shadow-md border border-gray-100"
                      )}
                      data-testid={`mobile-hunt-option-${hunt.id}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            {isActive && <Check className="h-4 w-4 flex-shrink-0" />}
                            <h3 className="font-semibold text-base truncate">
                              {hunt.name}
                            </h3>
                          </div>
                          {hunt.description && (
                            <p className={cn(
                              "text-sm mt-1 line-clamp-2",
                              isActive ? "text-white/80" : "text-gray-600"
                            )}>
                              {hunt.description}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-2 flex-shrink-0">
                          {(() => {
                            const now = new Date();
                            const startDate = hunt.startDate ? new Date(hunt.startDate) : null;
                            const endDate = hunt.endDate ? getEndOfDayET(hunt.endDate) : null;
                            
                            // Determine if hunt is upcoming, active, or past
                            const isUpcoming = startDate && startDate > now;
                            const isPast = endDate && endDate < now;
                            const isOngoing = !endDate;
                            
                            // Format date as "Mon DD" (e.g., "Jan 15")
                            const formatDate = (date: Date) => {
                              return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                            };
                            
                            let dateLabel = null;
                            if (isUpcoming && startDate) {
                              dateLabel = `Starts ${formatDate(startDate)}`;
                            } else if (isOngoing) {
                              dateLabel = 'Ongoing';
                            } else if (endDate) {
                              dateLabel = `${isPast ? 'Ended' : 'Ends'} ${formatDate(endDate)}`;
                            }
                            
                            return dateLabel ? (
                              <span className={cn(
                                "text-xs px-2.5 py-1 rounded-full font-medium",
                                isActive 
                                  ? "bg-white/20 text-white" 
                                  : "bg-gray-100 text-gray-700"
                              )}>
                                {dateLabel}
                              </span>
                            ) : null;
                          })()}
                          {status && (
                            <span className={cn(
                              "text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1",
                              isActive && "bg-white/20 text-white",
                              !isActive && status.variant === "warning" && "bg-orange-100 text-orange-700",
                              !isActive && status.variant === "new" && "bg-green-100 text-green-700",
                              !isActive && status.variant === "secret" && "bg-purple-100 text-purple-700"
                            )}>
                              <status.icon className="h-3 w-3" />
                              {status.label}
                            </span>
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
