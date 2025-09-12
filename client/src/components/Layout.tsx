import { Link, useLocation } from "wouter";
import { Settings, LogOut, Menu, ExternalLink, Users, BarChart3, QrCode, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Footer from "@/components/Footer";
import LoginModal from "@/components/LoginModal";
import ManageHunters from "@/components/ManageHunters";
import FloatingQRButton from "@/components/FloatingQRButton";
import logoPath from "@assets/bumpa built toolbox only navy background.png";
import { useState } from "react";
import type { MenuLink } from "@shared/schema";

interface LayoutProps {
  children: React.ReactNode;
  beforeContent?: React.ReactNode;
}

export default function Layout({ children, beforeContent }: LayoutProps) {
  const [location, setLocation] = useLocation();
  const { user, signOut } = useAuth();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [showManageHuntersModal, setShowManageHuntersModal] = useState(false);
  const queryClient = useQueryClient();

  // Get current user data with roles
  const { data: currentUser } = useQuery({
    queryKey: [`/api/users/by-firebase/${user?.uid}`],
    enabled: !!user?.uid,
  });

  // Get active menu links
  const { data: menuLinks = [] } = useQuery<MenuLink[]>({
    queryKey: ["/api/menu-links"],
    enabled: !!user, // Only fetch if user is logged in
  });

  // Get user's claimed rewards to conditionally show "Your Rewards" menu
  // Note: Use Firebase UID instead of database user ID since rewards are stored with Firebase UID
  const { data: claimedRewards = [] } = useQuery({
    queryKey: [`/api/reward-instance/user-rewards-by-firebase-uid/${user?.uid}`],
    enabled: !!user?.uid,
  });

  const handleLogout = async () => {
    try {
      await signOut();
      setLocation("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-navy border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-[800px] mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <Link href="/">
              <div className="flex items-center gap-3 cursor-pointer">
                <img 
                  src={logoPath} 
                  alt="Bumpa Built Logo" 
                  className="h-12 w-auto"
                />
                <div className="flex flex-col">
                  <h1 className="text-white text-2xl font-extrabold font-display tracking-wide">
                    BumpaGo
                  </h1>
                  <p className="text-white text-sm font-medium opacity-90 -mt-1">
                    Explore - Discover - Collect
                  </p>
                </div>
              </div>
            </Link>
            
            <div className="flex items-center">
              {user ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="bg-white rounded-lg hover:bg-gray-100">
                      <Menu className="h-5 w-5 text-navy" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {/* Dynamic menu links from admin */}
                    {menuLinks
                      .filter(link => link.isActive)
                      .map(link => (
                        <DropdownMenuItem key={link.id} onClick={() => window.open(link.url, '_blank')}>
                          <ExternalLink className="mr-2 h-4 w-4" />
                          {link.text}
                        </DropdownMenuItem>
                      ))}
                    <DropdownMenuItem onClick={() => setLocation('/preferences')}>
                      <Settings className="mr-2 h-4 w-4" />
                      Preferences
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setShowManageHuntersModal(true)}>
                      <Users className="mr-2 h-4 w-4" />
                      Manage Collectors
                    </DropdownMenuItem>
                    {claimedRewards.length > 0 && (
                      <DropdownMenuItem onClick={() => setLocation('/your-rewards')}>
                        <Gift className="mr-2 h-4 w-4" />
                        Your Rewards
                      </DropdownMenuItem>
                    )}
                    {((currentUser as any)?.roles?.includes('admin') || (currentUser as any)?.roles?.includes('moderator') || user?.uid === 'dOQtde91Z7SStyMGZSfnb8ndWyI3') && (
                      <>
                        <DropdownMenuItem onClick={() => setLocation('/admin')}>
                          <Settings className="mr-2 h-4 w-4" />
                          Admin Tools
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setLocation('/admin/reports')}>
                          <BarChart3 className="mr-2 h-4 w-4" />
                          Reports
                        </DropdownMenuItem>
                      </>
                    )}
                    <DropdownMenuItem onClick={handleLogout}>
                      <LogOut className="mr-2 h-4 w-4" />
                      Log Out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="bg-white rounded-lg hover:bg-gray-100 text-navy font-medium"
                  onClick={() => setIsLoginModalOpen(true)}
                >
                  Log In / Sign Up
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Before Content - Full Width */}
      {beforeContent}

      {/* Main Content */}
      <div className="max-w-[800px] mx-auto">
        {children}
      </div>

      {/* Footer */}
      <Footer />

      {/* Login Modal */}
      <LoginModal 
        isOpen={isLoginModalOpen} 
        onClose={() => setIsLoginModalOpen(false)} 
      />

      {/* Manage Collectors Modal */}
      {user && (
        <ManageHunters
          isOpen={showManageHuntersModal}
          onClose={() => setShowManageHuntersModal(false)}
          firebaseUid={user.uid}
          onProfileAdded={() => {
            setShowManageHuntersModal(false);
            // Refresh profiles query to update the UI
            queryClient.invalidateQueries({ queryKey: ["/api/profiles/by-firebase", user.uid] });
          }}
        />
      )}

      {/* Floating QR Scanner Button */}
      <FloatingQRButton />
    </div>
  );
}