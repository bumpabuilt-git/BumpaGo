import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Users, MapPin, Package, Calendar, Mail } from "lucide-react";
import AdminRoute from "@/components/AdminRoute";
import Layout from "@/components/Layout";

export default function Admin() {
  const [, setLocation] = useLocation();

  return (
    <AdminRoute>
      <Layout>
        {/* Admin Header Section */}
        <div className="bg-white border-b border-gray-200 px-6 py-4">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setLocation("/dashboard")}
                className="text-navy hover:bg-navy/10"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
              <div>
                <h1 className="font-display text-xl text-gray-900">Admin Tools</h1>
                <p className="text-sm text-gray-500">Manage users and hunt settings</p>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="p-6 max-w-4xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Manage Users Card */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/users')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 pb-2">
              <div className="flex-1">
                <CardTitle className="text-lg">Manage Users</CardTitle>
                <CardDescription>
                  View and edit user accounts, roles, and status
                </CardDescription>
              </div>
              <Users className="h-8 w-8 text-blue-600" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Click to manage user accounts
              </p>
            </CardContent>
          </Card>

          {/* Manage Locations Card */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/locations')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 pb-2">
              <div className="flex-1">
                <CardTitle className="text-lg">Manage Locations</CardTitle>
                <CardDescription>
                  Configure hunt locations and settings
                </CardDescription>
              </div>
              <MapPin className="h-8 w-8 text-blue-600" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Click to manage hunt locations
              </p>
            </CardContent>
          </Card>

          {/* Manage Items Card */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/items')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 pb-2">
              <div className="flex-1">
                <CardTitle className="text-lg">Manage Items</CardTitle>
                <CardDescription>
                  Create and manage hunt items and QR codes
                </CardDescription>
              </div>
              <Package className="h-8 w-8 text-blue-600" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Click to manage hunt items
              </p>
            </CardContent>
          </Card>

          {/* Manage Hunts Card */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/collections')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 pb-2">
              <div className="flex-1">
                <CardTitle className="text-lg">Manage Collections</CardTitle>
                <CardDescription>
                  Create and manage scavenger collections
                </CardDescription>
              </div>
              <Calendar className="h-8 w-8 text-blue-600" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Click to manage scavenger collections
              </p>
            </CardContent>
          </Card>

          {/* Email Test Card */}
          <Card 
            className="cursor-pointer hover:shadow-lg transition-shadow" 
            onClick={() => setLocation('/admin/email-test')}
          >
            <CardHeader className="flex flex-row items-center space-y-0 pb-2">
              <div className="flex-1">
                <CardTitle className="text-lg">Email Testing</CardTitle>
                <CardDescription>
                  Test email configuration and send sample emails
                </CardDescription>
              </div>
              <Mail className="h-8 w-8 text-blue-600" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Click to test email functionality
              </p>
            </CardContent>
          </Card>
        </div>
        </div>
      </Layout>
    </AdminRoute>
  );
}