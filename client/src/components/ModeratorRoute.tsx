import { useLocation } from "wouter";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LogIn, ShieldX } from "lucide-react";

interface ModeratorRouteProps {
  children: React.ReactNode;
}

export default function ModeratorRoute({ children }: ModeratorRouteProps) {
  const [, setLocation] = useLocation();
  const { isAuthenticated, isAdminOrModerator, loading } = useAdminAuth();

  // Show loading state while checking auth
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Checking permissions...</p>
        </div>
      </div>
    );
  }

  // Not authenticated - redirect to login
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="text-center p-6">
            <LogIn className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Authentication Required</h2>
            <p className="text-gray-600 mb-6">You must be logged in to access this page.</p>
            <Button 
              onClick={() => setLocation("/login")}
              className="w-full bg-navy hover:bg-navy/90 text-white"
            >
              Go to Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Authenticated but not admin or moderator
  if (!isAdminOrModerator) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="text-center p-6">
            <ShieldX className="h-12 w-12 text-red-400 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Access Denied</h2>
            <p className="text-gray-600 mb-6">You don't have the required privileges to access this page.</p>
            <Button 
              onClick={() => setLocation("/dashboard")}
              className="w-full bg-navy hover:bg-navy/90 text-white"
            >
              Return to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Authenticated and has required permissions - show the protected content
  return <>{children}</>;
}