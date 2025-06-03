import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Layout from "@/components/Layout";
import bumpaLogo from "@assets/bumpa built logo color horizontal navy.png";

// Guest Dashboard Component for non-authenticated users
function GuestDashboard() {
  const [, setLocation] = useLocation();
  const { data: hunts } = useQuery<any[]>({ queryKey: ['/api/hunts'] });
  const { data: items } = useQuery<any[]>({ queryKey: ['/api/items'] });

  // Find the active hunt
  const activeHunt = hunts?.find((hunt: any) => hunt.isActive);
  const huntItems = items?.filter((item: any) => item.huntId === activeHunt?.id) || [];

  return (
    <Layout>
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        {/* Header with Login Button */}
        <div className="bg-white dark:bg-gray-800 shadow-sm border-b">
          <div className="max-w-7xl mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img 
                  src={bumpaLogo} 
                  alt="Bumpa Built" 
                  className="h-8 w-auto"
                />
                <span className="text-xl font-semibold text-gray-900 dark:text-white">
                  Scavenger Hunt
                </span>
              </div>
              <Button 
                onClick={() => setLocation("/login")}
                className="bg-navy hover:bg-navy/90 text-white"
              >
                Sign In
              </Button>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-7xl mx-auto px-4 py-8">
          {/* Welcome Section */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
              Welcome to the Scavenger Hunt!
            </h1>
            <p className="text-lg text-gray-600 dark:text-gray-400 mb-6">
              Discover amazing items and locations around your area. Sign in to start collecting!
            </p>
          </div>

          {/* Current Hunt Display */}
          {activeHunt && (
            <div className="mb-8">
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-md p-6">
                <div className="text-center">
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                    {activeHunt.name}
                  </h2>
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    {activeHunt.description}
                  </p>
                  {activeHunt.bannerImageUrl && (
                    <div className="mb-4">
                      <img 
                        src={activeHunt.bannerImageUrl} 
                        alt={activeHunt.name}
                        className="w-full max-w-2xl mx-auto rounded-lg"
                      />
                    </div>
                  )}
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {huntItems.length} items to discover
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Items Preview Grid */}
          {huntItems.length > 0 && (
            <div className="mb-8">
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4 text-center">
                Items to Collect
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {huntItems.slice(0, 8).map((item: any) => (
                  <div key={item.id} className="bg-white dark:bg-gray-800 rounded-lg shadow-md overflow-hidden">
                    {item.imageUrl && (
                      <div className="aspect-square bg-gray-100 dark:bg-gray-700">
                        <img 
                          src={item.imageUrl} 
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-4">
                      <h4 className="font-semibold text-gray-900 dark:text-white truncate">
                        {item.name}
                      </h4>
                      {item.description && (
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
                          {item.description}
                        </p>
                      )}
                      {item.isExclusive && (
                        <Badge variant="secondary" className="mt-2">
                          Exclusive
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {huntItems.length > 8 && (
                <div className="text-center mt-4">
                  <p className="text-gray-600 dark:text-gray-400">
                    And {huntItems.length - 8} more items to discover...
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Call to Action */}
          <div className="text-center bg-white dark:bg-gray-800 rounded-lg shadow-md p-8">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Ready to Start Collecting?
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Sign in to track your progress, collect items, and compete on the leaderboard!
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                onClick={() => setLocation("/login")}
                className="bg-navy hover:bg-navy/90 text-white px-8 py-3"
              >
                Sign In
              </Button>
              <Button 
                onClick={() => setLocation("/login")}
                variant="outline"
                className="px-8 py-3"
              >
                Create Account
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}

// Simple version of Dashboard that properly handles both states
export default function Dashboard() {
  const { user } = useAuth();

  // If user is not authenticated, show guest experience
  if (!user) {
    return <GuestDashboard />;
  }

  // For authenticated users, redirect to the original dashboard for now
  // This allows the existing functionality to work while we fix the main component
  window.location.href = '/dashboard-auth';
  
  return null;
}