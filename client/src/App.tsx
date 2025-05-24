import { Switch, Route } from "wouter";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "./contexts/AuthContext";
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
import NotFound from "@/pages/not-found";
import { useAuth } from "@/contexts/AuthContext";

function Router() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <Switch>
      <Route path="/" component={Login} />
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
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
