import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Users, MapPin, Package, Calendar, Mail, Edit3, CheckCircle, Database, Shield, Gift, Trophy, Ticket, Link2, ShoppingCart, Building2, Map, TrendingUp, Tag, QrCode, BarChart3 } from "lucide-react";
import ModeratorRoute from "@/components/ModeratorRoute";
import Layout from "@/components/Layout";
import { useAdminAuth } from "@/hooks/useAdminAuth";

export default function Admin() {
  const [, setLocation] = useLocation();
  const { isAdmin } = useAdminAuth();

  return (
    <ModeratorRoute>
      <Layout>
        {/* Main Content */}
        <div className="p-6 max-w-4xl mx-auto">
          {/* Back to Dashboard Button */}
          <div className="mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/")}
              className="text-navy hover:bg-navy/10"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Users Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/users')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Users className="h-6 w-6 text-blue-600 mr-3" />
                <CardTitle className="text-lg">Users</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Locations Card */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/locations')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
              <MapPin className="h-6 w-6 text-blue-600 mr-3" />
              <CardTitle className="text-lg">Locations</CardTitle>
            </CardHeader>
          </Card>

          {/* Items Card */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/items')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
              <Package className="h-6 w-6 text-blue-600 mr-3" />
              <CardTitle className="text-lg">Items</CardTitle>
            </CardHeader>
          </Card>

          {/* Reward Types Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/reward-types')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Tag className="h-6 w-6 text-purple-600 mr-3" />
                <CardTitle className="text-lg">Reward Types</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Reward Instances Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/reward-instances')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <QrCode className="h-6 w-6 text-indigo-600 mr-3" />
                <CardTitle className="text-lg">Reward Instances</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Reward Analytics Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/reward-analytics')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <BarChart3 className="h-6 w-6 text-emerald-600 mr-3" />
                <CardTitle className="text-lg">Reward Analytics</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Collections Card */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/collections')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
              <Calendar className="h-6 w-6 text-blue-600 mr-3" />
              <CardTitle className="text-lg">Collections</CardTitle>
            </CardHeader>
          </Card>

          {/* Content Editor Card */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/content')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
              <Edit3 className="h-6 w-6 text-blue-600 mr-3" />
              <CardTitle className="text-lg">Content Editor</CardTitle>
            </CardHeader>
          </Card>

          {/* Collection Validation Card - Moderator/Admin */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/collection-validation')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
              <CheckCircle className="h-6 w-6 text-blue-600 mr-3" />
              <CardTitle className="text-lg">Collection Validation</CardTitle>
            </CardHeader>
          </Card>

          {/* Collection Moderation Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/collection-moderation')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Shield className="h-6 w-6 text-blue-600 mr-3" />
                <CardTitle className="text-lg">Collection Moderation</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Email Testing Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/email-test')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Mail className="h-6 w-6 text-blue-600 mr-3" />
                <CardTitle className="text-lg">Email</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Menu Links Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/menu-links')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Link2 className="h-6 w-6 text-blue-600 mr-3" />
                <CardTitle className="text-lg">Menu Links</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Shopify Integration Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/shopify')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <ShoppingCart className="h-6 w-6 text-blue-600 mr-3" />
                <CardTitle className="text-lg">Shopify Integration</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Partners Card - Moderator/Admin */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/partners')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
              <Building2 className="h-6 w-6 text-blue-600 mr-3" />
              <CardTitle className="text-lg">Partners</CardTitle>
            </CardHeader>
          </Card>

          {/* Referrals Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/referrals')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Gift className="h-6 w-6 text-blue-600 mr-3" />
                <CardTitle className="text-lg">Referrals</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Grand Prize Selection Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/grand-prize-selection')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Trophy className="h-6 w-6 text-blue-600 mr-3" />
                <CardTitle className="text-lg">Grand Prize Selection</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Raffle Entry Moderation Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/raffle-moderation')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Ticket className="h-6 w-6 text-blue-600 mr-3" />
                <CardTitle className="text-lg">Raffle Entry Moderation</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Data Cleanup Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/data-cleanup')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Database className="h-6 w-6 text-blue-600 mr-3" />
                <CardTitle className="text-lg">Data Cleanup</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Leaderboard Management Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/leaderboard')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <TrendingUp className="h-6 w-6 text-orange-600 mr-3" />
                <CardTitle className="text-lg">Leaderboard Management</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Klaviyo Integration Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/klaviyo')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Mail className="h-6 w-6 text-purple-600 mr-3" />
                <CardTitle className="text-lg">Klaviyo Integration</CardTitle>
              </CardHeader>
            </Card>
          )}

          {/* Collector Map Card - Admin Only */}
          {isAdmin && (
            <Card 
              className="cursor-pointer hover:shadow-lg transition-shadow" 
              onClick={() => setLocation('/admin/collector-map')}
            >
              <CardHeader className="flex flex-row items-center space-y-0 py-3 px-4">
                <Map className="h-6 w-6 text-green-600 mr-3" />
                <CardTitle className="text-lg">Collector Map</CardTitle>
              </CardHeader>
            </Card>
          )}
        </div>
        </div>
      </Layout>
    </ModeratorRoute>
  );
}