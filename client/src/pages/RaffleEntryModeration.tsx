import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Trash2, Users, Ticket, AlertTriangle, Search, Plus, X } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import AdminRoute from "@/components/AdminRoute";
import Layout from "@/components/Layout";
import { useLocation } from "wouter";

interface RaffleEntry {
  id: string;
  profileId: number;
  huntId: number;
  userId: number;
  timestamp: Date;
  entryType: string;
  validated: boolean;
}

interface GroupedEntry {
  userEmail: string;
  userId: number;
  entries: Array<{
    id: string;
    profileId: number;
    profileName: string;
    entryType: string;
    validated: boolean;
    timestamp: Date;
  }>;
}

interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
}

interface Profile {
  id: number;
  userId: number;
  firstName: string;
  lastName: string;
  isSelf: boolean;
  createdAt: string;
}

interface ItemWithStatus {
  id: number;
  name: string;
  description: string;
  huntId: number;
  locationId: string;
  imageUrl: string | null;
  isExclusive: boolean;
  quantityAvailable: number | null;
  isCollected: boolean;
  collectionDate: string | null;
  collectionId: string | null;
}

export default function RaffleEntryModeration() {
  const [, setLocation] = useLocation();
  const [selectedHuntId, setSelectedHuntId] = useState<string>("");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [deleteEntry, setDeleteEntry] = useState<{ id: string; profileName: string; entryType: string } | null>(null);

  // Collection Management State
  const [userSearchTerm, setUserSearchTerm] = useState<string>("");
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [selectedCollectionHuntId, setSelectedCollectionHuntId] = useState<string>("");
  const [addItemData, setAddItemData] = useState<{
    itemId: number;
    itemName: string;
    profileName: string;
    collectionDate: string;
  } | null>(null);
  const [deleteCollectionData, setDeleteCollectionData] = useState<{
    collectionId: string;
    itemName: string;
    profileName: string;
  } | null>(null);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch hunts for the dropdown
  const { data: hunts, isLoading: huntsLoading } = useQuery({
    queryKey: ['/api/admin/hunts'],
  });

  // Enhanced Collection Moderation Queries
  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ['/api/admin/users'],
  });

  const { data: userProfiles, isLoading: profilesLoading } = useQuery({
    queryKey: ['/api/admin/users', selectedUserId, 'profiles'],
    enabled: !!selectedUserId,
  });

  const { data: profileItems, isLoading: itemsLoading } = useQuery({
    queryKey: ['/api/admin/profiles', selectedProfileId, 'hunt', selectedCollectionHuntId, 'items'],
    enabled: !!selectedProfileId && !!selectedCollectionHuntId,
    staleTime: 0, // Always fetch fresh data for collections
    gcTime: 0, // Don't cache collection data
  });

  // Fetch raffle entries for selected hunt
  const { data: raffleEntries, isLoading: entriesLoading } = useQuery({
    queryKey: [`/api/admin/raffle-entries/${selectedHuntId}`],
    enabled: !!selectedHuntId,
    staleTime: 0, // Always consider data stale for real-time admin operations
    gcTime: 0, // Don't cache for admin moderation (garbage collection time)
  });

  // Filter raffle entries based on search term
  const filteredEntries = useMemo(() => {
    if (!raffleEntries || !Array.isArray(raffleEntries) || !searchTerm.trim()) return raffleEntries;
    
    return raffleEntries.filter((userGroup: any) => 
      userGroup.userEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
      userGroup.entries.some((entry: any) => 
        `${entry.profileFirstName} ${entry.profileLastName}`.toLowerCase().includes(searchTerm.toLowerCase())
      )
    );
  }, [raffleEntries, searchTerm]);

  // Delete raffle entry mutation
  const deleteEntryMutation = useMutation({
    mutationFn: async (entryId: string) => {
      console.log("=== FRONTEND DELETE MUTATION ===");
      console.log("Attempting to delete entry ID:", entryId);
      console.log("API URL:", `/api/admin/raffle-entries/${entryId}`);
      
      const response = await apiRequest("DELETE", `/api/admin/raffle-entries/${entryId}`);
      console.log("Delete API response:", response);
      return response;
    },
    onSuccess: async (data) => {
      console.log("Delete mutation successful:", data);
      console.log("Invalidating query key:", `/api/admin/raffle-entries/${selectedHuntId}`);
      
      // Clear all related cache entries
      await queryClient.invalidateQueries({ queryKey: [`/api/admin/raffle-entries/${selectedHuntId}`] });
      await queryClient.invalidateQueries({ queryKey: ["/api/admin/raffle-entries"] });
      
      // Force immediate refetch to ensure UI updates
      await queryClient.refetchQueries({ 
        queryKey: [`/api/admin/raffle-entries/${selectedHuntId}`],
        type: 'active'
      });
      
      toast({
        title: "Success",
        description: "Raffle entry deleted successfully",
      });
      setDeleteEntry(null);
    },
    onError: (error: any) => {
      console.error("Delete mutation failed:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete raffle entry",
        variant: "destructive",
      });
    },
  });

  // Enhanced Collection Moderation Mutations
  const addCollectionMutation = useMutation({
    mutationFn: async ({ profileId, itemId, collectionDate }: { profileId: number; itemId: number; collectionDate: string }) => {
      const response = await fetch(`/api/admin/profiles/${profileId}/collections`, {
        method: 'POST',
        body: JSON.stringify({ itemId, collectionDate }),
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to add collection');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/profiles', selectedProfileId, 'hunt', selectedCollectionHuntId, 'items'] });
      toast({ title: "Success", description: "Item added to profile's collection" });
      setAddItemData(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to add item to collection", variant: "destructive" });
      setAddItemData(null);
    },
  });

  const deleteCollectionMutation = useMutation({
    mutationFn: async (collectionId: string) => {
      const response = await fetch(`/api/admin/collections/${collectionId}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete collection');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/profiles', selectedProfileId, 'hunt', selectedCollectionHuntId, 'items'] });
      toast({ title: "Success", description: "Item removed from profile's collection" });
      setDeleteCollectionData(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to remove item from collection", variant: "destructive" });
      setDeleteCollectionData(null);
    },
  });

  // Filtered users for search
  const filteredUsers = useMemo(() => {
    if (!users || !Array.isArray(users) || !userSearchTerm.trim()) return users;
    
    return users.filter((user: User) => 
      user.email.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      `${user.firstName} ${user.lastName}`.toLowerCase().includes(userSearchTerm.toLowerCase())
    );
  }, [users, userSearchTerm]);

  const formatEntryType = (entryType: string) => {
    switch (entryType) {
      case 'collection_complete':
        return 'Collection Complete';
      case 'referral_bonus':
        return 'Referral';
      default:
        return entryType;
    }
  };

  const formatDateTime = (timestamp: Date | string) => {
    return new Date(timestamp).toLocaleString();
  };

  const handleDeleteEntry = (entry: { id: string; profileName: string; entryType: string }) => {
    setDeleteEntry(entry);
  };

  const confirmDelete = () => {
    if (deleteEntry) {
      console.log("Deleting entry with ID:", deleteEntry.id, "type:", typeof deleteEntry.id);
      deleteEntryMutation.mutate(deleteEntry.id);
    }
  };

  return (
    <AdminRoute>
      <Layout>
        <div className="container mx-auto p-6">
          <div className="mb-6">
            <Button
              variant="ghost"
              onClick={() => setLocation("/admin")}
              className="mb-4"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Admin
            </Button>
            <h1 className="text-3xl font-bold mb-2">Raffle Entry Moderation</h1>
            <p className="text-gray-600">Manage raffle entries by collection</p>
          </div>

          {/* Hunt Selection */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Ticket className="w-5 h-5" />
                Select Collection
              </CardTitle>
              <CardDescription>
                Choose a collection to view and moderate its raffle entries
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Select
                value={selectedHuntId}
                onValueChange={setSelectedHuntId}
                disabled={huntsLoading}
              >
                <SelectTrigger className="w-full max-w-md">
                  <SelectValue placeholder={huntsLoading ? "Loading collections..." : "Select a collection"} />
                </SelectTrigger>
                <SelectContent>
                  {hunts && Array.isArray(hunts) && hunts.map((hunt: any) => (
                    <SelectItem key={hunt.id} value={hunt.id.toString()}>
                      {hunt.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

      {/* Raffle Entries */}
      {selectedHuntId && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Ticket className="h-5 w-5" />
              Raffle Entries
            </CardTitle>
            <CardDescription>
              All raffle entries for the selected collection, grouped by user
            </CardDescription>
          </CardHeader>
          <CardContent>
            {entriesLoading ? (
              <div className="text-center py-8">
                <div className="animate-spin h-8 w-8 border-4 border-blue-600 border-t-transparent rounded-full mx-auto mb-4"></div>
                <p>Loading raffle entries...</p>
              </div>
            ) : raffleEntries && Array.isArray(raffleEntries) && raffleEntries.length > 0 ? (
              <>
                {/* Search Bar */}
                <div className="mb-6">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                    <Input
                      type="text"
                      placeholder="Search by email or participant name..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="pl-10 w-full max-w-md"
                    />
                  </div>
                  {searchTerm && (
                    <p className="text-sm text-gray-500 mt-2">
                      {filteredEntries?.length || 0} of {raffleEntries.length} entries shown
                    </p>
                  )}
                </div>
                
                {filteredEntries && Array.isArray(filteredEntries) && filteredEntries.length > 0 ? (
                  <div className="space-y-6">
                    {filteredEntries.map((group: GroupedEntry) => (
                  <div key={group.userEmail} className="border rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <Users className="h-4 w-4 text-blue-600" />
                      <h3 className="font-semibold text-lg">{group.userEmail}</h3>
                      <span className="text-sm text-gray-500">
                        ({group.entries.length} {group.entries.length === 1 ? 'entry' : 'entries'})
                      </span>
                    </div>
                    
                    <div className="grid gap-3">
                      {group.entries.map((entry) => (
                        <div key={entry.id} className="flex items-center justify-between p-3 bg-gray-50 rounded border">
                          <div className="flex-1">
                            <div className="flex items-center gap-4">
                              <div>
                                <p className="font-medium">{entry.profileName}</p>
                                <p className="text-sm text-gray-600">
                                  {formatEntryType(entry.entryType)}
                                  {entry.validated ? (
                                    <span className="ml-2 text-green-600 text-xs">✓ Validated</span>
                                  ) : (
                                    <span className="ml-2 text-yellow-600 text-xs">⚠ Pending</span>
                                  )}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {formatDateTime(entry.timestamp)}
                                </p>
                                <p className="text-xs text-gray-400 font-mono">
                                  Doc ID: {entry.id}
                                </p>
                              </div>
                            </div>
                          </div>
                          
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDeleteEntry({
                              id: entry.id,
                              profileName: entry.profileName,
                              entryType: formatEntryType(entry.entryType)
                            })}
                            className="flex items-center gap-2"
                          >
                            <Trash2 className="h-4 w-4" />
                            Delete
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Ticket className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No matching entries found</p>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-8">
                <Ticket className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No raffle entries found for this collection</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Enhanced Collection Moderation */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Collection Management
          </CardTitle>
          <CardDescription>
            Add or remove items from user collections
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Step 1: User Selection */}
          <div>
            <Label htmlFor="user-search" className="text-sm font-medium">
              1. Select User Email
            </Label>
            <div className="space-y-2">
              <Input
                id="user-search"
                placeholder="Search by email or name..."
                value={userSearchTerm}
                onChange={(e) => setUserSearchTerm(e.target.value)}
                className="max-w-md"
              />
              <Select
                value={selectedUserId}
                onValueChange={(value) => {
                  setSelectedUserId(value);
                  setSelectedProfileId("");
                  setSelectedCollectionHuntId("");
                }}
                disabled={usersLoading}
              >
                <SelectTrigger className="w-full max-w-md">
                  <SelectValue placeholder={usersLoading ? "Loading users..." : "Select a user"} />
                </SelectTrigger>
                <SelectContent>
                  {filteredUsers && Array.isArray(filteredUsers) && filteredUsers.map((user: User) => (
                    <SelectItem key={user.id} value={user.id.toString()}>
                      {user.email} ({user.firstName} {user.lastName})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Step 2: Profile Selection */}
          {selectedUserId && (
            <div>
              <Label className="text-sm font-medium">
                2. Select Collector
              </Label>
              <Select
                value={selectedProfileId}
                onValueChange={(value) => {
                  setSelectedProfileId(value);
                  setSelectedCollectionHuntId("");
                }}
                disabled={profilesLoading}
              >
                <SelectTrigger className="w-full max-w-md">
                  <SelectValue placeholder={profilesLoading ? "Loading collectors..." : "Select a collector"} />
                </SelectTrigger>
                <SelectContent>
                  {userProfiles && Array.isArray(userProfiles) && userProfiles.map((profile: Profile) => (
                    <SelectItem key={profile.id} value={profile.id.toString()}>
                      {profile.firstName} {profile.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Step 3: Collection Selection */}
          {selectedProfileId && (
            <div>
              <Label className="text-sm font-medium">
                3. Select Collection
              </Label>
              <Select
                value={selectedCollectionHuntId}
                onValueChange={setSelectedCollectionHuntId}
                disabled={huntsLoading}
              >
                <SelectTrigger className="w-full max-w-md">
                  <SelectValue placeholder={huntsLoading ? "Loading collections..." : "Select a collection"} />
                </SelectTrigger>
                <SelectContent>
                  {hunts && Array.isArray(hunts) && hunts.map((hunt: any) => (
                    <SelectItem key={hunt.id} value={hunt.id.toString()}>
                      {hunt.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Items Management */}
          {selectedProfileId && selectedCollectionHuntId && (
            <div>
              <Label className="text-sm font-medium mb-4 block">
                4. Manage Items
              </Label>
              {itemsLoading ? (
                <div className="text-center py-4">Loading items...</div>
              ) : profileItems && Array.isArray(profileItems) && profileItems.length > 0 ? (
                <div className="grid gap-3">
                  {profileItems.map((item: ItemWithStatus) => (
                    <div key={item.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex-1">
                        <h4 className="font-medium">{item.name}</h4>
                        {item.isExclusive && (
                          <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                            Exclusive
                          </span>
                        )}
                        {item.isCollected && item.collectionDate && (
                          <p className="text-sm text-gray-600">
                            Collected: {new Date(item.collectionDate).toLocaleString()}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {item.isCollected ? (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              const selectedProfile = Array.isArray(userProfiles) ? userProfiles.find(p => p.id.toString() === selectedProfileId) : null;
                              setDeleteCollectionData({
                                collectionId: item.collectionId!,
                                itemName: item.name,
                                profileName: selectedProfile ? `${selectedProfile.firstName} ${selectedProfile.lastName}` : "Unknown"
                              });
                            }}
                            className="flex items-center gap-1"
                          >
                            <X className="h-3 w-3" />
                            Remove
                          </Button>
                        ) : (
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => {
                              const selectedProfile = Array.isArray(userProfiles) ? userProfiles.find(p => p.id.toString() === selectedProfileId) : null;
                              setAddItemData({
                                itemId: item.id,
                                itemName: item.name,
                                profileName: selectedProfile ? `${selectedProfile.firstName} ${selectedProfile.lastName}` : "Unknown",
                                collectionDate: new Date().toISOString().slice(0, 16)
                              });
                            }}
                            className="flex items-center gap-1 bg-green-600 hover:bg-green-700"
                          >
                            <Plus className="h-3 w-3" />
                            Add
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-4 text-gray-500">
                  No items found for this collection
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Item Confirmation Dialog */}
      <Dialog open={!!addItemData} onOpenChange={() => setAddItemData(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-green-600" />
              Add Item to Collection
            </DialogTitle>
            <DialogDescription>
              Confirm adding this item to the profile's collection
            </DialogDescription>
          </DialogHeader>
          
          {addItemData && (
            <div className="space-y-4">
              <div className="p-3 bg-gray-50 rounded border">
                <p><strong>Item:</strong> {addItemData.itemName}</p>
                <p><strong>Collector:</strong> {addItemData.profileName}</p>
              </div>
              <div>
                <Label htmlFor="collection-date" className="text-sm font-medium">
                  Collection Date & Time
                </Label>
                <Input
                  id="collection-date"
                  type="datetime-local"
                  value={addItemData.collectionDate}
                  onChange={(e) => setAddItemData({
                    ...addItemData,
                    collectionDate: e.target.value
                  })}
                  className="mt-1"
                />
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAddItemData(null)}
              disabled={addCollectionMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (addItemData) {
                  addCollectionMutation.mutate({
                    profileId: parseInt(selectedProfileId),
                    itemId: addItemData.itemId,
                    collectionDate: addItemData.collectionDate
                  });
                }
              }}
              disabled={addCollectionMutation.isPending}
              className="bg-green-600 hover:bg-green-700"
            >
              {addCollectionMutation.isPending ? "Adding..." : "Add Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Collection Confirmation Dialog */}
      <Dialog open={!!deleteCollectionData} onOpenChange={() => setDeleteCollectionData(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              Remove Item from Collection
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this item from the profile's collection? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          
          {deleteCollectionData && (
            <div className="my-4 p-3 bg-gray-50 rounded border">
              <p><strong>Item:</strong> {deleteCollectionData.itemName}</p>
              <p><strong>Collector:</strong> {deleteCollectionData.profileName}</p>
            </div>
          )}
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteCollectionData(null)}
              disabled={deleteCollectionMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteCollectionData) {
                  deleteCollectionMutation.mutate(deleteCollectionData.collectionId);
                }
              }}
              disabled={deleteCollectionMutation.isPending}
            >
              {deleteCollectionMutation.isPending ? "Removing..." : "Remove Item"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteEntry} onOpenChange={() => setDeleteEntry(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              Confirm Deletion
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this raffle entry? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          
          {deleteEntry && (
            <div className="my-4 p-3 bg-gray-50 rounded border">
              <p><strong>Collector:</strong> {deleteEntry.profileName}</p>
              <p><strong>Entry Type:</strong> {deleteEntry.entryType}</p>
            </div>
          )}
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteEntry(null)}
              disabled={deleteEntryMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={deleteEntryMutation.isPending}
            >
              {deleteEntryMutation.isPending ? "Deleting..." : "Delete Entry"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        </div>
      </Layout>
    </AdminRoute>
  );
}