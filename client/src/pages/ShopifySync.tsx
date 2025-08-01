import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Users, Package, RefreshCw, Store, AlertCircle, CheckCircle, ArrowLeft, ChevronDown, Tag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { ShopifyCollection } from "@shared/schema";
import ModeratorRoute from "@/components/ModeratorRoute";
import Layout from "@/components/Layout";

interface SyncResult {
  success: boolean;
  total: number;
  created: number;
  existed: number;
  failed: number;
  results: Array<{
    email: string;
    success: boolean;
    existed?: boolean;
    error?: string;
  }>;
}

export default function ShopifySync() {
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>("");
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedDiscountId, setSelectedDiscountId] = useState<string>("");
  const [newDiscountPercentage, setNewDiscountPercentage] = useState<number>(5);
  const [syncProgress, setSyncProgress] = useState<number>(0);
  const [syncResults, setSyncResults] = useState<SyncResult | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  // Fetch Shopify collections
  const { data: collections, isLoading: collectionsLoading, error: collectionsError } = useQuery<ShopifyCollection[]>({
    queryKey: ["/api/admin/shopify/collections"],
    queryFn: () => fetch("/api/admin/shopify/collections").then(res => {
      if (!res.ok) throw new Error(`Failed to fetch collections: ${res.statusText}`);
      return res.json();
    }),
    retry: false
  });

  // Check if credentials are configured
  const credentialsConfigured = !collectionsError?.message?.includes('credentials not configured');

  // Fetch products for selected collection
  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ["/api/admin/shopify/collections", selectedCollectionId, "products"],
    queryFn: () => fetch(`/api/admin/shopify/collections/${selectedCollectionId}/products`).then(res => res.json()),
    enabled: !!selectedCollectionId,
    staleTime: 5 * 60 * 1000 // 5 minutes
  });

  // Fetch Shopify API permissions
  const { data: permissions, isLoading: permissionsLoading } = useQuery({
    queryKey: ["/api/admin/shopify/permissions"],
    queryFn: () => fetch("/api/admin/shopify/permissions").then(res => {
      if (!res.ok) throw new Error(`Failed to fetch permissions: ${res.statusText}`);
      return res.json();
    }),
    retry: false,
    enabled: credentialsConfigured
  });

  // Fetch all users for single user sync
  const { data: users } = useQuery({
    queryKey: ["/api/admin/users"],
    queryFn: () => fetch("/api/admin/users").then(res => res.json()),
    staleTime: 5 * 60 * 1000 // 5 minutes
  });

  // Fetch existing discount codes
  const { data: existingDiscounts, isLoading: discountsLoading } = useQuery({
    queryKey: ["/api/admin/shopify/discount-codes"],
    queryFn: () => fetch("/api/admin/shopify/discount-codes").then(res => {
      if (!res.ok) throw new Error(`Failed to fetch discount codes: ${res.statusText}`);
      return res.json();
    }).then(data => data.discounts || []),
    enabled: credentialsConfigured,
    staleTime: 2 * 60 * 1000 // 2 minutes
  });

  // Reliable streaming bulk user sync
  const [isSyncing, setIsSyncing] = useState(false);
  const [currentSyncEmail, setCurrentSyncEmail] = useState<string>("");
  
  // Missing users check
  const [missingUsersData, setMissingUsersData] = useState<{
    total: number;
    missing: number;
    existing: number;
    missingUsers: Array<{email: string; firstName?: string; lastName?: string; id: number}>;
    existingUsers: Array<{email: string; firstName?: string; lastName?: string; shopifyId: string}>;
  } | null>(null);
  const [isCheckingMissing, setIsCheckingMissing] = useState(false);
  const [showMissingUsers, setShowMissingUsers] = useState(false);

  const startReliableSync = async () => {
    setIsSyncing(true);
    setSyncProgress(0);
    setSyncResults(null);
    setCurrentSyncEmail("");

    try {
      const response = await fetch("/api/admin/shopify/sync-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });

      if (!response.ok) {
        throw new Error(`Sync failed: ${response.statusText}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) {
        throw new Error("Failed to get response reader");
      }

      while (true) {
        const { done, value } = await reader.read();
        
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.type === 'progress') {
                setSyncProgress(data.percentage);
                setCurrentSyncEmail(data.currentEmail || "");
              } else if (data.type === 'complete') {
                setSyncResults(data);
                setSyncProgress(100);
                setCurrentSyncEmail("");
                toast({
                  title: "User Sync Complete",
                  description: `Created: ${data.created}, Existed: ${data.existed}, Failed: ${data.failed}`,
                });
              } else if (data.type === 'error') {
                throw new Error(data.message || "Sync failed");
              }
            } catch (parseError) {
              console.warn("Failed to parse SSE data:", line);
            }
          }
        }
      }
    } catch (error: any) {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync users to Shopify",
        variant: "destructive"
      });
      setSyncProgress(0);
      setCurrentSyncEmail("");
    } finally {
      setIsSyncing(false);
    }
  };

  // Single user sync mutation
  const syncSingleUserMutation = useMutation({
    mutationFn: (userData: { email: string; firstName?: string; lastName?: string }) => 
      fetch("/api/admin/shopify/sync-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userData)
      }).then(res => {
        if (!res.ok) throw new Error(`Sync failed: ${res.statusText}`);
        return res.json();
      }),
    onSuccess: (data: any) => {
      toast({
        title: "User Sync Complete",
        description: data.existed ? "User already existed in Shopify" : "User successfully created in Shopify",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync user to Shopify",
        variant: "destructive"
      });
    }
  });

  // Create discount mutation
  const createDiscountMutation = useMutation({
    mutationFn: (userEmail: string) => 
      fetch("/api/admin/shopify/create-discount", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userEmail, discountPercentage: 5 })
      }).then(res => {
        if (!res.ok) throw new Error(`Failed to create discount: ${res.statusText}`);
        return res.json();
      }),
    onSuccess: (data: any) => {
      toast({
        title: "Discount Created",
        description: `Created discount code ${data.discountCode.code} for ${data.discountCode.customerEmail}`,
      });
      setSelectedUserId(""); // Clear selection
      // Refresh the discount codes list
      queryClient.invalidateQueries({ queryKey: ["/api/admin/shopify/discount-codes"] });
    },
    onError: (error: any) => {
      toast({
        title: "Discount Creation Failed",
        description: error.message || "Failed to create discount code",
        variant: "destructive"
      });
    }
  });

  // Update discount mutation
  const updateDiscountMutation = useMutation({
    mutationFn: ({ priceRuleId, newDiscountPercentage }: { priceRuleId: string, newDiscountPercentage: number }) => 
      fetch("/api/admin/shopify/update-discount", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceRuleId, newDiscountPercentage })
      }).then(res => {
        if (!res.ok) throw new Error(`Failed to update discount: ${res.statusText}`);
        return res.json();
      }),
    onSuccess: (data: any) => {
      toast({
        title: "Discount Updated",
        description: `Successfully updated discount to ${data.discountCode.discountPercentage}%`,
      });
      setSelectedDiscountId("");
      setNewDiscountPercentage(5);
      // Refresh the discount codes list
      queryClient.invalidateQueries({ queryKey: ["/api/admin/shopify/discount-codes"] });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message || "Failed to update discount code",
        variant: "destructive"
      });
    }
  });

  const handleSyncUsers = () => {
    startReliableSync();
  };

  const checkMissingUsers = async () => {
    setIsCheckingMissing(true);
    setMissingUsersData(null);
    setShowMissingUsers(false);
    
    try {
      const response = await fetch("/api/admin/shopify/missing-users");
      if (!response.ok) {
        throw new Error(`Failed to check missing users: ${response.statusText}`);
      }
      const data = await response.json();
      setMissingUsersData(data);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to check missing users",
        variant: "destructive"
      });
    } finally {
      setIsCheckingMissing(false);
    }
  };

  const handleSyncSingleUser = () => {
    if (!selectedUserId || !users) return;
    
    const selectedUser = users.find((user: any) => user.id && !isNaN(user.id) && user.id.toString() === selectedUserId);
    if (!selectedUser) return;

    syncSingleUserMutation.mutate({
      email: selectedUser.email,
      firstName: selectedUser.firstName,
      lastName: selectedUser.lastName
    });
  };

  const handleCreateDiscount = () => {
    if (!selectedUserId) return;
    
    // For discount creation, selectedUserId is the email address
    createDiscountMutation.mutate(selectedUserId);
  };

  const handleUpdateDiscount = () => {
    if (!selectedDiscountId || !newDiscountPercentage) return;
    
    // Find the selected discount to get its price rule ID
    const selectedDiscount = existingDiscounts?.find(d => d.id.toString() === selectedDiscountId);
    if (!selectedDiscount) return;
    
    updateDiscountMutation.mutate({
      priceRuleId: selectedDiscount.priceRuleId.toString(),
      newDiscountPercentage: newDiscountPercentage
    });
  };

  // Update the percentage when a different discount is selected
  const handleDiscountSelection = (discountId: string) => {
    setSelectedDiscountId(discountId);
    const selectedDiscount = existingDiscounts?.find(d => d.id.toString() === discountId);
    if (selectedDiscount) {
      setNewDiscountPercentage(selectedDiscount.discountPercentage);
    }
  };

  return (
    <ModeratorRoute>
      <Layout>
        <div className="p-6 max-w-6xl mx-auto">
          {/* Back to Admin Button */}
          <div className="mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/admin")}
              className="text-navy hover:bg-navy/10"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Admin
            </Button>
          </div>

          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Shopify Integration</h1>
            <p className="text-gray-600">
              Sync BumpaGo users to Shopify and manage product collections displayed on the dashboard.
            </p>
          </div>

      {!credentialsConfigured && (
        <Card className="mb-8 border-amber-200 bg-amber-50">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600" />
              <div>
                <h3 className="font-semibold text-amber-800">Shopify Credentials Required</h3>
                <p className="text-amber-700 mt-1">
                  Please configure SHOPIFY_SHOP_NAME and SHOPIFY_ACCESS_TOKEN environment variables to enable integration.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-8 lg:grid-cols-2">
        {/* User Sync Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Customer Sync
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Single User Sync */}
            <div>
              <h4 className="font-semibold mb-3">Sync Single User (Testing)</h4>
              <p className="text-sm text-gray-600 mb-4">
                Select a specific user to sync to Shopify for testing purposes.
              </p>
              
              <div className="space-y-3">
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a user to sync" />
                  </SelectTrigger>
                  <SelectContent>
                    {users?.filter((user: any) => user.id && !isNaN(user.id)).map((user: any) => (
                      <SelectItem key={user.id} value={user.id.toString()}>
                        <div className="flex items-center justify-between w-full">
                          <span>{user.email}</span>
                          {user.firstName && user.lastName && (
                            <span className="text-gray-500 ml-2">
                              ({user.firstName} {user.lastName})
                            </span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                <Button 
                  onClick={handleSyncSingleUser}
                  disabled={syncSingleUserMutation.isPending || !selectedUserId || !credentialsConfigured}
                  className="w-full"
                  variant="outline"
                >
                  <RefreshCw className={`h-4 w-4 mr-2 ${syncSingleUserMutation.isPending ? 'animate-spin' : ''}`} />
                  {syncSingleUserMutation.isPending ? 'Syncing User...' : 'Sync Selected User'}
                </Button>
              </div>
            </div>

            <Separator />

            {/* Bulk User Sync */}
            <div>
              <h4 className="font-semibold mb-3">Smart Sync Missing Users</h4>
              <p className="text-sm text-gray-600 mb-4">
                Intelligently sync only BumpaGo users who are missing from Shopify. This avoids duplicate attempts and is more efficient.
              </p>
              
              <div className="space-y-3">
                <Button 
                  onClick={checkMissingUsers}
                  disabled={isCheckingMissing || !credentialsConfigured}
                  className="w-full"
                  variant="outline"
                >
                  <Users className={`h-4 w-4 mr-2 ${isCheckingMissing ? 'animate-spin' : ''}`} />
                  {isCheckingMissing ? 'Checking Users...' : 'Check Missing Users'}
                </Button>
                
                <Button 
                  onClick={handleSyncUsers}
                  disabled={isSyncing || !credentialsConfigured}
                  className="w-full"
                >
                  <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? 'Syncing Missing Users...' : 'Sync Missing Users to Shopify'}
                </Button>
              </div>
            </div>

            {/* Sync Progress */}
            {syncProgress > 0 && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Sync Progress</span>
                  <span>{syncProgress}%</span>
                </div>
                <Progress value={syncProgress} className="w-full" />
                {currentSyncEmail && (
                  <div className="text-xs text-gray-500 truncate">
                    Currently syncing: {currentSyncEmail}
                  </div>
                )}
              </div>
            )}

            {/* Sync Results */}
            {syncResults && (
              <div className="space-y-4">
                <Separator />
                <div>
                  <h4 className="font-semibold mb-3 flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    Sync Results
                  </h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="flex justify-between">
                      <span>Total Users:</span>
                      <Badge variant="outline">{syncResults.total}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Created:</span>
                      <Badge variant="default">{syncResults.created}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Already Existed:</span>
                      <Badge variant="secondary">{syncResults.existed}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Failed:</span>
                      <Badge variant={syncResults.failed > 0 ? "destructive" : "outline"}>
                        {syncResults.failed}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Failed Results Details */}
                {syncResults.results.some(r => !r.success) && (
                  <div>
                    <h5 className="font-medium text-sm mb-2 text-red-600">Failed Syncs:</h5>
                    <div className="max-h-32 overflow-y-auto space-y-1">
                      {syncResults.results
                        .filter(r => !r.success)
                        .map((result, index) => (
                          <div key={index} className="text-xs p-2 bg-red-50 rounded border-l-2 border-red-200">
                            <div className="font-medium">{result.email}</div>
                            <div className="text-red-600">{result.error}</div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Missing Users Results */}
            {missingUsersData && (
              <div className="space-y-4">
                <Separator />
                <div>
                  <h4 className="font-semibold mb-3 flex items-center gap-2">
                    <Users className="h-4 w-4 text-blue-600" />
                    User Sync Status
                  </h4>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="flex justify-between">
                      <span>Total BumpaGo Users:</span>
                      <Badge variant="outline">{missingUsersData.total}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Already in Shopify:</span>
                      <Badge variant="secondary">{missingUsersData.existing}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Missing from Shopify:</span>
                      <Badge variant={missingUsersData.missing > 0 ? "destructive" : "outline"}>
                        {missingUsersData.missing}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span>Sync Coverage:</span>
                      <Badge variant="default">
                        {Math.round((missingUsersData.existing / missingUsersData.total) * 100)}%
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* Missing Users Details */}
                {missingUsersData.missing > 0 && (
                  <div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowMissingUsers(!showMissingUsers)}
                      className="mb-2 text-blue-600 hover:text-blue-800"
                    >
                      <ChevronDown className={`h-4 w-4 mr-2 transition-transform ${showMissingUsers ? 'rotate-180' : ''}`} />
                      {showMissingUsers ? 'Hide' : 'Show'} Missing Users ({missingUsersData.missing})
                    </Button>
                    
                    {showMissingUsers && (
                      <div className="max-h-48 overflow-y-auto space-y-1">
                        {missingUsersData.missingUsers.map((user, index) => (
                          <div key={index} className="text-xs p-2 bg-amber-50 rounded border-l-2 border-amber-200">
                            <div className="font-medium">{user.email}</div>
                            {user.firstName || user.lastName ? (
                              <div className="text-gray-600">
                                {user.firstName} {user.lastName}
                              </div>
                            ) : (
                              <div className="text-gray-500 italic">No name provided</div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Collection Management Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Package className="h-5 w-5" />
              Product Collections
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <p className="text-sm text-gray-600 mb-4">
                Select which Shopify collection to display on the BumpaGo dashboard.
              </p>

              {collectionsLoading ? (
                <div className="animate-pulse">
                  <div className="h-10 bg-gray-200 rounded mb-4"></div>
                  <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                </div>
              ) : collectionsError ? (
                <div className="text-sm text-red-600 p-3 bg-red-50 rounded border">
                  {collectionsError.message.includes('credentials not configured') 
                    ? 'Shopify credentials not configured'
                    : `Error loading collections: ${collectionsError.message}`
                  }
                </div>
              ) : (
                <div className="space-y-4">
                  <Select value={selectedCollectionId} onValueChange={setSelectedCollectionId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a collection to display" />
                    </SelectTrigger>
                    <SelectContent>
                      {collections?.map((collection) => (
                        <SelectItem key={collection.id} value={collection.id}>
                          <div className="flex items-center justify-between w-full">
                            <span>{collection.title}</span>
                            <Badge variant="outline" className="ml-2">
                              {collection.productsCount} products
                            </Badge>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {selectedCollectionId && (
                    <Button className="w-full" variant="outline">
                      <Store className="h-4 w-4 mr-2" />
                      Set as Featured Collection
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Collection Preview */}
            {selectedCollectionId && products && (
              <div>
                <Separator />
                <div>
                  <h4 className="font-semibold mb-3">Collection Preview</h4>
                  {productsLoading ? (
                    <div className="animate-pulse space-y-2">
                      {[1,2,3].map(i => (
                        <div key={i} className="h-4 bg-gray-200 rounded"></div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {products.slice(0, 5).map((product: any) => (
                        <div key={product.id} className="flex items-center justify-between text-sm p-2 bg-gray-50 rounded">
                          <span className="font-medium">{product.title}</span>
                          <span className="text-gray-500">${product.variants[0]?.price || 'N/A'}</span>
                        </div>
                      ))}
                      {products.length > 5 && (
                        <div className="text-xs text-gray-500 text-center py-2">
                          ...and {products.length - 5} more products
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Discount Management Section */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="h-5 w-5" />
            Discount Management
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div>
            <p className="text-sm text-gray-600 mb-4">
              Create personalized discount codes for BumpaGo users. Each discount is 5% off any order and can only be used once by the selected customer.
            </p>

            {/* Permission Status */}
            {permissionsLoading ? (
              <div className="mb-4 p-3 bg-gray-50 rounded border animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              </div>
            ) : permissions && !permissions.hasDiscountPermissions ? (
              <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-600" />
                  <div>
                    <div className="font-medium text-amber-800">Missing Permissions</div>
                    <div className="text-sm text-amber-700">
                      The Shopify API access token needs "write_price_rules" permission to create discount codes. 
                      Please update your Shopify app permissions to include Price Rules (read/write) access.
                    </div>
                  </div>
                </div>
              </div>
            ) : permissions?.hasDiscountPermissions ? (
              <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <div className="text-sm text-green-700">
                    Discount permissions configured correctly
                  </div>
                </div>
              </div>
            ) : null}
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select User
                </label>
                <Select value={selectedUserId} onValueChange={setSelectedUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a user to give a discount..." />
                  </SelectTrigger>
                  <SelectContent>
                    {users?.filter((user: any) => user.email).map((user: any) => (
                      <SelectItem key={user.id} value={user.email}>
                        <div className="flex items-center justify-between w-full">
                          <span>{user.email}</span>
                          {user.firstName && user.lastName && (
                            <span className="text-gray-500 ml-2">
                              ({user.firstName} {user.lastName})
                            </span>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <Button 
                onClick={handleCreateDiscount}
                disabled={createDiscountMutation.isPending || !selectedUserId || !credentialsConfigured || (permissions && !permissions.hasDiscountPermissions)}
                className="w-full"
              >
                <Tag className={`h-4 w-4 mr-2 ${createDiscountMutation.isPending ? 'animate-spin' : ''}`} />
                {createDiscountMutation.isPending ? 'Creating Discount...' : 'Give Discount'}
              </Button>

              {permissions && !permissions.hasDiscountPermissions && (
                <p className="text-xs text-gray-500 text-center">
                  Discount creation requires write_price_rules permission
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modify Existing Discounts */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="h-5 w-5" />
            Modify Existing Discounts
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div>
            <p className="text-sm text-gray-600 mb-4">
              Select an existing discount code to modify its percentage. Only discounts associated with BumpaGo users are shown.
            </p>

            {/* Loading state */}
            {discountsLoading ? (
              <div className="mb-4 p-3 bg-gray-50 rounded border animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
              </div>
            ) : !credentialsConfigured ? (
              <div className="mb-4 p-3 bg-gray-50 border border-gray-200 rounded">
                <div className="text-sm text-gray-600">
                  Configure Shopify credentials to view existing discounts
                </div>
              </div>
            ) : existingDiscounts && existingDiscounts.length === 0 ? (
              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded">
                <div className="text-sm text-blue-700">
                  No existing discount codes found. Create a discount code above to get started.
                </div>
              </div>
            ) : null}
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Discount Code
                </label>
                <Select 
                  value={selectedDiscountId} 
                  onValueChange={handleDiscountSelection}
                  disabled={!existingDiscounts || existingDiscounts.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a discount code to modify..." />
                  </SelectTrigger>
                  <SelectContent>
                    {existingDiscounts?.map((discount: any) => (
                      <SelectItem key={discount.id} value={discount.id.toString()}>
                        <div className="flex items-center justify-between w-full">
                          <span className="font-mono">{discount.code}</span>
                          <div className="flex items-center gap-2 ml-4">
                            <span className="text-gray-500">
                              {discount.customerEmail}
                            </span>
                            <div className="flex items-center gap-1">
                              <Badge variant={discount.isActive ? "default" : "secondary"}>
                                {discount.discountPercentage}%
                              </Badge>
                              {discount.usageCount > 0 ? (
                                <Badge variant="destructive" className="text-xs">
                                  Used
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="text-xs">
                                  Unused
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedDiscountId && (
                <>
                  {/* Usage Information */}
                  {(() => {
                    const selectedDiscount = existingDiscounts?.find(d => d.id.toString() === selectedDiscountId);
                    if (!selectedDiscount) return null;
                    
                    return (
                      <div className="p-3 bg-gray-50 rounded-md border">
                        <h4 className="text-sm font-medium text-gray-700 mb-2">Discount Usage Information</h4>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="text-gray-600">Usage Count:</span>
                            <span className="ml-2 font-medium">
                              {selectedDiscount.usageCount} / {selectedDiscount.usageLimit}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-600">Status:</span>
                            <span className="ml-2">
                              {selectedDiscount.usageCount > 0 ? (
                                <span className="text-red-600 font-medium">Used</span>
                              ) : (
                                <span className="text-green-600 font-medium">Available</span>
                              )}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-600">Created:</span>
                            <span className="ml-2 font-medium">
                              {new Date(selectedDiscount.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-600">Expires:</span>
                            <span className="ml-2 font-medium">
                              {selectedDiscount.expiresAt ? 
                                new Date(selectedDiscount.expiresAt).toLocaleDateString() : 
                                'Never'
                              }
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      New Discount Percentage
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={newDiscountPercentage}
                        onChange={(e) => setNewDiscountPercentage(parseInt(e.target.value) || 1)}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        placeholder="Enter percentage (1-100)"
                      />
                      <span className="text-sm text-gray-500">%</span>
                    </div>
                  </div>
                </>
              )}
              
              <Button 
                onClick={handleUpdateDiscount}
                disabled={updateDiscountMutation.isPending || !selectedDiscountId || !newDiscountPercentage || (permissions && !permissions.hasDiscountPermissions)}
                className="w-full"
              >
                <Tag className={`h-4 w-4 mr-2 ${updateDiscountMutation.isPending ? 'animate-spin' : ''}`} />
                {updateDiscountMutation.isPending ? 'Updating Discount...' : 'Update Discount'}
              </Button>

              {permissions && !permissions.hasDiscountPermissions && (
                <p className="text-xs text-gray-500 text-center">
                  Discount modification requires write_price_rules permission
                </p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Integration Status */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Integration Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${credentialsConfigured ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <div>
                <div className="font-medium">Shopify Connection</div>
                <div className="text-sm text-gray-500">
                  {credentialsConfigured ? 'Connected' : 'Not configured'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-green-500"></div>
              <div>
                <div className="font-medium">Auto User Sync</div>
                <div className="text-sm text-gray-500">
                  Active for new signups
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${selectedCollectionId ? 'bg-green-500' : 'bg-yellow-500'}`}></div>
              <div>
                <div className="font-medium">Featured Collection</div>
                <div className="text-sm text-gray-500">
                  {selectedCollectionId ? 'Configured' : 'Not selected'}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
        </div>
      </Layout>
    </ModeratorRoute>
  );
}