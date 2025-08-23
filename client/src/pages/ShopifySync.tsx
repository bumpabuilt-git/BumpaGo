import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Users, Package, RefreshCw, Store, AlertCircle, CheckCircle, ArrowLeft, ChevronDown, Percent, Copy, Trash2, Download } from "lucide-react";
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
  const [syncProgress, setSyncProgress] = useState<number>(0);
  const [syncResults, setSyncResults] = useState<SyncResult | null>(null);
  
  // Discount Code Management State
  const [discountForm, setDiscountForm] = useState({
    title: "",
    code: "",
    value: "",
    type: "percentage", // percentage or fixed_amount
    usageLimit: "",
    startsAt: "",
    endsAt: "",
    minimumAmount: "",
    oncePerCustomer: true,
    specificUserId: "all" // for user-specific discount codes
  });
  const [selectedDiscountId, setSelectedDiscountId] = useState<string>("");
  
  // User tagging state
  const [selectedTagUserId, setSelectedTagUserId] = useState<string>("");
  
  // Users without tag checking state
  const [usersWithoutTagData, setUsersWithoutTagData] = useState<{
    total: number;
    withoutTag: number;
    withTag: number;
    usersWithoutTag: Array<{id: number; email: string; firstName?: string; lastName?: string; shopifyCustomer?: any}>;
    usersWithTag: Array<{id: number; email: string; firstName?: string; lastName?: string; shopifyCustomer: any}>;
  } | null>(null);
  const [isCheckingTag, setIsCheckingTag] = useState(false);
  const [showUsersWithoutTag, setShowUsersWithoutTag] = useState(false);
  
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

  // Determine if credentials are configured based on collections query
  const credentialsConfigured = !collectionsError?.message?.includes('credentials not configured');

  // Fetch products for selected collection
  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ["/api/admin/shopify/collections", selectedCollectionId, "products"],
    queryFn: () => fetch(`/api/admin/shopify/collections/${selectedCollectionId}/products`).then(res => res.json()),
    enabled: !!selectedCollectionId,
    staleTime: 5 * 60 * 1000 // 5 minutes
  });

  // Fetch all users for single user sync
  const { data: users } = useQuery({
    queryKey: ["/api/admin/users"],
    queryFn: () => fetch("/api/admin/users").then(res => res.json()),
    staleTime: 5 * 60 * 1000 // 5 minutes
  });

  // Fetch existing discount codes
  const { data: discountCodes, isLoading: discountCodesLoading } = useQuery({
    queryKey: ["/api/admin/shopify/discount-codes"],
    queryFn: () => fetch("/api/admin/shopify/discount-codes").then(res => {
      if (!res.ok) throw new Error(`Failed to fetch discount codes: ${res.statusText}`);
      return res.json();
    }),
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

  // Create discount code mutation
  const createDiscountMutation = useMutation({
    mutationFn: (discountData: any) =>
      fetch("/api/admin/shopify/discount-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(discountData)
      }).then(res => {
        if (!res.ok) throw new Error(`Failed to create discount: ${res.statusText}`);
        return res.json();
      }),
    onSuccess: () => {
      toast({
        title: "Discount Created",
        description: "Discount code successfully created in Shopify",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/shopify/discount-codes"] });
      setDiscountForm({
        title: "",
        code: "",
        value: "",
        type: "percentage",
        usageLimit: "",
        startsAt: "",
        endsAt: "",
        minimumAmount: "",
        oncePerCustomer: true,
        specificUserId: "all"
      });
    },
    onError: (error: any) => {
      toast({
        title: "Discount Creation Failed",
        description: error.message || "Failed to create discount code",
        variant: "destructive"
      });
    }
  });

  // Update discount code mutation
  const updateDiscountMutation = useMutation({
    mutationFn: ({ discountId, updates }: { discountId: string; updates: any }) =>
      fetch(`/api/admin/shopify/discount-codes/${discountId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates)
      }).then(res => {
        if (!res.ok) throw new Error(`Failed to update discount: ${res.statusText}`);
        return res.json();
      }),
    onSuccess: () => {
      toast({
        title: "Discount Updated",
        description: "Discount code successfully updated",
      });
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

  // Delete discount code mutation
  const deleteDiscountMutation = useMutation({
    mutationFn: (discountId: string) =>
      fetch(`/api/admin/shopify/discount-codes/${discountId}`, {
        method: "DELETE"
      }).then(res => {
        if (!res.ok) throw new Error(`Failed to delete discount: ${res.statusText}`);
        return res.json();
      }),
    onSuccess: () => {
      toast({
        title: "Discount Deleted",
        description: "Discount code successfully deleted",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/shopify/discount-codes"] });
    },
    onError: (error: any) => {
      toast({
        title: "Delete Failed",
        description: error.message || "Failed to delete discount code",
        variant: "destructive"
      });
    }
  });

  // Add tag to customer mutation
  const addTagMutation = useMutation({
    mutationFn: ({ email, tag }: { email: string; tag: string }) =>
      fetch("/api/admin/shopify/customers/add-tag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, tag })
      }).then(res => {
        if (!res.ok) throw new Error(`Failed to add tag: ${res.statusText}`);
        return res.json();
      }),
    onSuccess: (data) => {
      toast({
        title: "Tag Added Successfully",
        description: `Added "BumpaGo" tag to customer: ${data.customer.email}`,
      });
      setSelectedTagUserId(""); // Reset selection
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Add Tag",
        description: error.message || "Failed to add tag to customer",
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

  // Discount code helper functions
  const handleCreateDiscount = () => {
    if (!discountForm.title || !discountForm.code || !discountForm.value) {
      toast({
        title: "Invalid Form",
        description: "Please fill in title, code, and value fields",
        variant: "destructive"
      });
      return;
    }

    const discountData = {
      title: discountForm.title,
      code: discountForm.code.toUpperCase(),
      value: discountForm.type === 'percentage' ? parseFloat(discountForm.value) : parseFloat(discountForm.value) * 100,
      valueType: discountForm.type,
      usageLimit: discountForm.usageLimit ? parseInt(discountForm.usageLimit) : null,
      startsAt: discountForm.startsAt || null,
      endsAt: discountForm.endsAt || null,
      minimumAmount: discountForm.minimumAmount ? parseFloat(discountForm.minimumAmount) * 100 : null,
      oncePerCustomer: discountForm.oncePerCustomer,
      specificUserId: discountForm.specificUserId && discountForm.specificUserId !== "all" ? discountForm.specificUserId : null
    };

    createDiscountMutation.mutate(discountData);
  };

  const handleDeleteDiscount = (discountId: string) => {
    if (confirm("Are you sure you want to delete this discount code? This action cannot be undone.")) {
      deleteDiscountMutation.mutate(discountId);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      toast({
        title: "Copied",
        description: "Discount code copied to clipboard",
      });
    });
  };

  const handleAddTag = () => {
    if (!selectedTagUserId || !users) return;
    
    const selectedUser = users.find((user: any) => user.id && !isNaN(user.id) && user.id.toString() === selectedTagUserId);
    if (!selectedUser) return;

    addTagMutation.mutate({
      email: selectedUser.email,
      tag: "BumpaGo"
    });
  };

  const checkUsersWithoutTag = async () => {
    setIsCheckingTag(true);
    setUsersWithoutTagData(null);
    setShowUsersWithoutTag(false);
    
    try {
      const response = await fetch("/api/admin/shopify/users-without-tag?tag=BumpaGo User");
      if (!response.ok) {
        throw new Error(`Failed to check users without tag: ${response.statusText}`);
      }
      const data = await response.json();
      setUsersWithoutTagData(data);
      toast({
        title: "Tag Check Complete",
        description: `Found ${data.withoutTag} users without "BumpaGo User" tag`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to check users without tag",
        variant: "destructive"
      });
    } finally {
      setIsCheckingTag(false);
    }
  };

  const exportUsersWithoutTag = async () => {
    try {
      const response = await fetch("/api/admin/shopify/users-without-tag/export-csv?tag=BumpaGo User");
      if (!response.ok) {
        throw new Error(`Failed to export CSV: ${response.statusText}`);
      }
      
      // Get the filename from the Content-Disposition header
      const contentDisposition = response.headers.get('Content-Disposition');
      const filename = contentDisposition 
        ? contentDisposition.split('filename=')[1]?.replace(/"/g, '') 
        : `users-without-bumpaGo-user-tag-${new Date().toISOString().split('T')[0]}.csv`;
      
      // Create blob and download
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Export Complete",
        description: `Downloaded ${filename}`,
      });
    } catch (error: any) {
      toast({
        title: "Export Failed",
        description: error.message || "Failed to export CSV",
        variant: "destructive"
      });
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

            {/* User Tagging Section */}
            <div>
              <h4 className="font-semibold mb-3">Add Customer Tags</h4>
              <p className="text-sm text-gray-600 mb-4">
                Add a "BumpaGo" tag to existing Shopify customers for better organization and targeting.
              </p>
              
              <div className="space-y-3">
                <Select value={selectedTagUserId} onValueChange={setSelectedTagUserId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a user to tag in Shopify" />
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
                  onClick={handleAddTag}
                  disabled={addTagMutation.isPending || !selectedTagUserId || !credentialsConfigured}
                  className="w-full"
                  variant="outline"
                >
                  <Users className={`h-4 w-4 mr-2 ${addTagMutation.isPending ? 'animate-spin' : ''}`} />
                  {addTagMutation.isPending ? 'Adding Tag...' : 'Add "BumpaGo" Tag'}
                </Button>
              </div>
              
              {/* Check Users Without Tag */}
              <div className="space-y-3">
                <Button 
                  onClick={checkUsersWithoutTag}
                  disabled={isCheckingTag || !credentialsConfigured}
                  className="w-full"
                  variant="outline"
                >
                  <Users className={`h-4 w-4 mr-2 ${isCheckingTag ? 'animate-spin' : ''}`} />
                  {isCheckingTag ? 'Checking Tags...' : 'Check Users Without "BumpaGo User" Tag'}
                </Button>
                
                {/* Tag Check Results */}
                {usersWithoutTagData && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 text-sm">
                      <div className="text-center">
                        <div className="font-semibold">{usersWithoutTagData.total}</div>
                        <div className="text-gray-500">Total Users</div>
                      </div>
                      <div className="text-center">
                        <div className="font-semibold text-red-600">{usersWithoutTagData.withoutTag}</div>
                        <div className="text-gray-500">Without Tag</div>
                      </div>
                      <div className="text-center">
                        <div className="font-semibold text-green-600">{usersWithoutTagData.withTag}</div>
                        <div className="text-gray-500">With Tag</div>
                      </div>
                    </div>
                    
                    {usersWithoutTagData.withoutTag > 0 && (
                      <div className="space-y-2">
                        <Button 
                          onClick={() => setShowUsersWithoutTag(!showUsersWithoutTag)}
                          variant="outline"
                          size="sm"
                          className="w-full"
                        >
                          <ChevronDown className={`h-4 w-4 mr-2 transform transition-transform ${showUsersWithoutTag ? 'rotate-180' : ''}`} />
                          {showUsersWithoutTag ? 'Hide' : 'Show'} Users Without Tag
                        </Button>
                        
                        <Button 
                          onClick={exportUsersWithoutTag}
                          variant="outline"
                          size="sm"
                          className="w-full"
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Export CSV
                        </Button>
                      </div>
                    )}
                    
                    {showUsersWithoutTag && usersWithoutTagData.usersWithoutTag.length > 0 && (
                      <div className="max-h-60 overflow-y-auto border rounded-lg p-3 space-y-2">
                        {usersWithoutTagData.usersWithoutTag.map((user) => (
                          <div key={user.id} className="flex items-center justify-between py-2 px-3 bg-gray-50 rounded-lg">
                            <div className="flex-1">
                              <div className="font-medium">{user.email}</div>
                              {user.firstName && user.lastName && (
                                <div className="text-sm text-gray-500">
                                  {user.firstName} {user.lastName}
                                </div>
                              )}
                              <div className="text-xs text-gray-400">
                                {user.shopifyCustomer ? 'In Shopify (missing tag)' : 'Not in Shopify'}
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedTagUserId(user.id.toString());
                                if (user.shopifyCustomer) {
                                  // If user exists in Shopify, add the tag directly
                                  addTagMutation.mutate({
                                    email: user.email,
                                    tag: "BumpaGo User"
                                  });
                                }
                              }}
                              disabled={addTagMutation.isPending}
                            >
                              {user.shopifyCustomer ? 'Add Tag' : 'Sync First'}
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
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

        {/* Discount Code Management Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Percent className="h-5 w-5" />
              Discount Code Management
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Create New Discount Form */}
            <div className="space-y-4">
              <h4 className="font-semibold">Create New Discount Code</h4>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <Label htmlFor="discount-title">Title</Label>
                  <Input
                    id="discount-title"
                    placeholder="e.g., Summer Sale 2024"
                    value={discountForm.title}
                    onChange={(e) => setDiscountForm({...discountForm, title: e.target.value})}
                  />
                </div>
                <div>
                  <Label htmlFor="discount-code">Discount Code</Label>
                  <Input
                    id="discount-code"
                    placeholder="e.g., SUMMER20"
                    value={discountForm.code}
                    onChange={(e) => setDiscountForm({...discountForm, code: e.target.value.toUpperCase()})}
                  />
                </div>
                <div>
                  <Label htmlFor="discount-type">Discount Type</Label>
                  <Select 
                    value={discountForm.type} 
                    onValueChange={(value) => setDiscountForm({...discountForm, type: value})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percentage">Percentage (%)</SelectItem>
                      <SelectItem value="fixed_amount">Fixed Amount ($)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="discount-value">
                    Value {discountForm.type === 'percentage' ? '(%)' : '($)'}
                  </Label>
                  <Input
                    id="discount-value"
                    type="number"
                    step={discountForm.type === 'percentage' ? '1' : '0.01'}
                    min="0"
                    max={discountForm.type === 'percentage' ? '100' : undefined}
                    placeholder={discountForm.type === 'percentage' ? '20' : '10.00'}
                    value={discountForm.value}
                    onChange={(e) => setDiscountForm({...discountForm, value: e.target.value})}
                  />
                </div>
                <div>
                  <Label htmlFor="usage-limit">Usage Limit (Optional)</Label>
                  <Input
                    id="usage-limit"
                    type="number"
                    min="1"
                    placeholder="e.g., 100"
                    value={discountForm.usageLimit}
                    onChange={(e) => setDiscountForm({...discountForm, usageLimit: e.target.value})}
                  />
                </div>
                <div>
                  <Label htmlFor="minimum-amount">Minimum Order Amount (Optional)</Label>
                  <Input
                    id="minimum-amount"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g., 50.00"
                    value={discountForm.minimumAmount}
                    onChange={(e) => setDiscountForm({...discountForm, minimumAmount: e.target.value})}
                  />
                </div>
                <div>
                  <Label htmlFor="starts-at">Start Date (Optional)</Label>
                  <Input
                    id="starts-at"
                    type="datetime-local"
                    value={discountForm.startsAt}
                    onChange={(e) => setDiscountForm({...discountForm, startsAt: e.target.value})}
                  />
                </div>
                <div>
                  <Label htmlFor="ends-at">End Date (Optional)</Label>
                  <Input
                    id="ends-at"
                    type="datetime-local"
                    value={discountForm.endsAt}
                    onChange={(e) => setDiscountForm({...discountForm, endsAt: e.target.value})}
                  />
                </div>
              </div>
              
              {/* User Selection for Specific Discount */}
              <div>
                <Label htmlFor="specific-user">Apply to Specific User (Optional)</Label>
                <Select 
                  value={discountForm.specificUserId} 
                  onValueChange={(value) => setDiscountForm({...discountForm, specificUserId: value})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select user or leave blank for all users" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Users</SelectItem>
                    {users?.filter((user: any) => user && user.id).map((user: any) => (
                      <SelectItem key={user.id} value={user.id.toString()}>
                        {user.firstName || ''} {user.lastName || ''} ({user.email || 'No email'})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch
                  id="once-per-customer"
                  checked={discountForm.oncePerCustomer}
                  onCheckedChange={(checked) => setDiscountForm({...discountForm, oncePerCustomer: checked})}
                />
                <Label htmlFor="once-per-customer">One use per customer</Label>
              </div>

              <Button 
                onClick={handleCreateDiscount}
                disabled={createDiscountMutation.isPending || !credentialsConfigured}
                className="w-full"
              >
                {createDiscountMutation.isPending ? "Creating..." : "Create Discount Code"}
              </Button>
            </div>

            <Separator />

            {/* Existing Discount Codes */}
            <div className="space-y-4">
              <h4 className="font-semibold">Existing Discount Codes</h4>
              
              {!credentialsConfigured ? (
                <div className="text-sm text-gray-600 p-3 bg-gray-50 rounded border">
                  Shopify credentials not configured
                </div>
              ) : discountCodesLoading ? (
                <div className="space-y-2">
                  {[1,2,3].map(i => (
                    <div key={i} className="animate-pulse">
                      <div className="h-16 bg-gray-200 rounded"></div>
                    </div>
                  ))}
                </div>
              ) : discountCodes && discountCodes.length > 0 ? (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {discountCodes.map((discount: any) => (
                    <div key={discount.id} className="flex items-center justify-between p-3 bg-gray-50 rounded border">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{discount.title}</span>
                          <Badge variant="outline" className="font-mono text-xs">
                            {discount.code}
                          </Badge>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => copyToClipboard(discount.code)}
                            className="h-6 w-6 p-0"
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                        <div className="text-sm text-gray-600 mt-1">
                          {discount.value_type === 'percentage' 
                            ? `${discount.value}% off` 
                            : `$${(discount.value / 100).toFixed(2)} off`
                          }
                          {discount.minimum_amount && 
                            ` • Min: $${(discount.minimum_amount / 100).toFixed(2)}`
                          }
                          {discount.usage_limit && 
                            ` • Limit: ${discount.usage_limit} uses`
                          }
                          {discount.once_per_customer && ` • One per customer`}
                        </div>
                        {(discount.starts_at || discount.ends_at) && (
                          <div className="text-xs text-gray-500 mt-1">
                            {discount.starts_at && `Starts: ${new Date(discount.starts_at).toLocaleDateString()}`}
                            {discount.starts_at && discount.ends_at && " • "}
                            {discount.ends_at && `Ends: ${new Date(discount.ends_at).toLocaleDateString()}`}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <Badge 
                          variant={discount.status === 'active' ? 'default' : 'secondary'}
                        >
                          {discount.status}
                        </Badge>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteDiscount(discount.id)}
                          disabled={deleteDiscountMutation.isPending}
                          className="h-6 w-6 p-0 text-red-600 hover:text-red-800"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Percent className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                  <p>No discount codes found</p>
                  <p className="text-sm">Create your first discount code above</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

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