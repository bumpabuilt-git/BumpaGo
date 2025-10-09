import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2, Search, Users, Plus, X } from "lucide-react";
import Layout from "@/components/Layout";
import ModeratorRoute from "@/components/ModeratorRoute";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

interface CollectionWithDetails {
  id: number;
  profileId: number;
  itemId: number;
  photoUrl: string | null;
  photoStatus: string;
  submittedAt: string;
  profileName: string;
  userEmail: string;
  itemName: string;
  locationName: string;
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

export default function CollectionModeration() {
  const [searchTerm, setSearchTerm] = useState("");
  
  // Enhanced Collection Management State
  const [profileSearchTerm, setProfileSearchTerm] = useState<string>("");
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [selectedCollectionHuntId, setSelectedCollectionHuntId] = useState<string>("");
  const [showProfileDropdown, setShowProfileDropdown] = useState<boolean>(false);
  
  // Bottom section filtering state
  const [filterHuntId, setFilterHuntId] = useState<string>("");
  const [filterItemId, setFilterItemId] = useState<string>("");
  const [shouldLoadCollections, setShouldLoadCollections] = useState<boolean>(false);
  
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowProfileDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);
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
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);

  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch filtered collections only when triggered
  const { data: collections, isLoading } = useQuery<CollectionWithDetails[]>({
    queryKey: ['/api/admin/collections/detailed', filterHuntId, filterItemId || null],
    queryFn: async () => {
      const url = `/api/admin/collections/detailed?huntId=${filterHuntId}${filterItemId ? `&itemId=${filterItemId}` : ''}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Failed to fetch collections');
      return response.json();
    },
    enabled: shouldLoadCollections && !!filterHuntId,
  });

  // Enhanced Collection Management Queries
  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ['/api/admin/users'],
  });

  const { data: hunts, isLoading: huntsLoading } = useQuery({
    queryKey: ['/api/admin/hunts'],
  });

  const { data: userProfiles, isLoading: profilesLoading } = useQuery({
    queryKey: ['/api/admin/user-profiles'],
  });



  const { data: profileItems, isLoading: itemsLoading } = useQuery({
    queryKey: [`/api/admin/profiles/${selectedProfileId}/hunt/${selectedCollectionHuntId}/items`],
    enabled: !!selectedProfileId && !!selectedCollectionHuntId,
    staleTime: 0,
    gcTime: 0,
  });

  // Fetch items for the selected hunt in the filter dropdown
  const { data: filterHuntItems } = useQuery({
    queryKey: [`/api/items/hunt/${filterHuntId}`],
    enabled: !!filterHuntId,
  });

  // Delete collection mutation
  const deleteCollectionMutation = useMutation({
    mutationFn: async (collectionId: number) => {
      console.log("🗑️ deleteCollectionMutation called with collectionId:", collectionId);
      const response = await fetch(`/api/admin/collections/${collectionId}`, {
        method: "DELETE",
      });
      console.log("🗑️ DELETE response status:", response.status);
      console.log("🗑️ DELETE response ok:", response.ok);
      if (!response.ok) {
        const errorText = await response.text();
        console.log("🗑️ DELETE error response:", errorText);
        throw new Error("Failed to delete collection");
      }
      const result = await response.json();
      console.log("🗑️ DELETE success result:", result);
      return result;
    },
    onSuccess: () => {
      console.log("🗑️ DELETE mutation onSuccess called");
      toast({
        title: "Collection Deleted",
        description: "The collection has been successfully removed.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/collections/detailed', filterHuntId, filterItemId || null] });
    },
    onError: (error) => {
      console.log("🗑️ DELETE mutation onError called:", error);
      toast({
        title: "Error",
        description: "Failed to delete the collection. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Enhanced Collection Management Mutations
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
      queryClient.invalidateQueries({ queryKey: [`/api/admin/profiles/${selectedProfileId}/hunt/${selectedCollectionHuntId}/items`] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/collections/detailed', filterHuntId, filterItemId || null] });
      toast({ title: "Success", description: "Item added to profile's collection" });
      setAddItemData(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to add item to collection", variant: "destructive" });
      setAddItemData(null);
    },
  });

  const deleteCollectionItemMutation = useMutation({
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
      queryClient.invalidateQueries({ queryKey: [`/api/admin/profiles/${selectedProfileId}/hunt/${selectedCollectionHuntId}/items`] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/collections/detailed', filterHuntId, filterItemId || null] });
      toast({ title: "Success", description: "Item removed from profile's collection" });
      setDeleteCollectionData(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to remove item from collection", variant: "destructive" });
      setDeleteCollectionData(null);
    },
  });

  // Bulk delete duplicates mutation
  const bulkDeleteDuplicatesMutation = useMutation({
    mutationFn: async (collectionIds: number[]) => {
      const results = await Promise.allSettled(
        collectionIds.map(id =>
          fetch(`/api/admin/collections/${id}`, { method: 'DELETE' })
            .then(res => {
              if (!res.ok) throw new Error(`Failed to delete collection ${id}`);
              return res.json();
            })
        )
      );
      
      const failed = results.filter(r => r.status === 'rejected').length;
      const succeeded = results.filter(r => r.status === 'fulfilled').length;
      
      return { succeeded, failed, total: collectionIds.length };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/collections/detailed', filterHuntId, filterItemId || null] });
      setShowBulkDeleteModal(false);
      
      if (result.failed > 0) {
        toast({
          title: "Partial Success",
          description: `Deleted ${result.succeeded} duplicates. ${result.failed} failed.`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Duplicates Deleted",
          description: `Successfully deleted ${result.succeeded} duplicate collection(s).`,
        });
      }
    },
    onError: () => {
      setShowBulkDeleteModal(false);
      toast({
        title: "Error",
        description: "Failed to delete duplicates. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Filter collections based on search term
  const filteredCollections = collections?.filter((collection) =>
    collection.userEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
    collection.profileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    collection.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    collection.locationName.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  // Track duplicates: mark collections that have the same profileId+itemId (but not the EARLIEST occurrence)
  const collectionsWithDuplicateFlag = useMemo(() => {
    // Group collections by profileId+itemId
    const groups = new Map<string, CollectionWithDetails[]>();
    
    filteredCollections.forEach((collection) => {
      const key = `${collection.profileId}_${collection.itemId}`;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(collection);
    });
    
    // For each group, find the original (earliest by submittedAt or smallest id) and mark others as duplicates
    const originalIds = new Set<number>();
    groups.forEach((groupCollections) => {
      if (groupCollections.length > 0) {
        // Sort by submittedAt (earliest first), then by id (smallest first) as tiebreaker
        const sorted = [...groupCollections].sort((a, b) => {
          const dateA = new Date(a.submittedAt).getTime();
          const dateB = new Date(b.submittedAt).getTime();
          if (dateA !== dateB) return dateA - dateB;
          return a.id - b.id;
        });
        // The first one is the original
        originalIds.add(sorted[0].id);
      }
    });
    
    return filteredCollections.map((collection) => ({
      ...collection,
      isDuplicate: !originalIds.has(collection.id) && 
                   (groups.get(`${collection.profileId}_${collection.itemId}`)?.length || 0) > 1,
    }));
  }, [filteredCollections]);

  // Count duplicates for bulk delete
  const duplicateCount = useMemo(() => {
    return collectionsWithDuplicateFlag.filter(c => c.isDuplicate).length;
  }, [collectionsWithDuplicateFlag]);

  // Get duplicate collection IDs for bulk delete
  const duplicateCollectionIds = useMemo(() => {
    return collectionsWithDuplicateFlag
      .filter(c => c.isDuplicate)
      .map(c => c.id);
  }, [collectionsWithDuplicateFlag]);

  // Filter user-profiles for search
  const filteredUserProfiles = useMemo(() => {
    if (!userProfiles || !Array.isArray(userProfiles) || !profileSearchTerm.trim()) return userProfiles;
    
    return userProfiles.filter((up: any) => 
      up.displayName.toLowerCase().includes(profileSearchTerm.toLowerCase()) ||
      up.userEmail.toLowerCase().includes(profileSearchTerm.toLowerCase()) ||
      up.profileName.toLowerCase().includes(profileSearchTerm.toLowerCase())
    );
  }, [userProfiles, profileSearchTerm]);

  const handleDeleteCollection = (collectionId: number) => {
    console.log("🗑️ handleDeleteCollection called with collectionId:", collectionId);
    deleteCollectionMutation.mutate(collectionId);
  };

  return (
    <ModeratorRoute>
      <Layout>
        <div className="px-4 py-8">
          <div className="mb-8">
            <h1 className="text-3xl font-bold mb-2">Collection Moderation</h1>
            <p className="text-gray-600">
              Manage and moderate user collections. Add or remove items from profiles.
            </p>
          </div>

          {/* Enhanced Collection Management */}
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
              {/* Step 1: User-Profile Selection */}
              <div>
                <Label htmlFor="profile-search" className="text-sm font-medium">
                  1. Select User & Collector
                </Label>
                <div className="space-y-2 relative" ref={dropdownRef}>
                  <Input
                    id="profile-search"
                    placeholder="Search by email or collector name..."
                    value={profileSearchTerm}
                    onChange={(e) => setProfileSearchTerm(e.target.value)}
                    onFocus={() => setShowProfileDropdown(true)}
                    className="max-w-md"
                  />
                  
                  {/* Searchable Dropdown */}
                  {showProfileDropdown && profileSearchTerm && filteredUserProfiles && filteredUserProfiles.length > 0 && (
                    <div className="absolute z-50 w-full max-w-md mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
                      {filteredUserProfiles.map((userProfile: any) => (
                        <div
                          key={userProfile.profileId}
                          className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-sm"
                          onClick={() => {
                            setSelectedProfileId(userProfile.profileId.toString());
                            setSelectedCollectionHuntId("");
                            setProfileSearchTerm(userProfile.displayName);
                            setShowProfileDropdown(false);
                          }}
                        >
                          {userProfile.displayName}
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {/* Selected Profile Display */}
                  {selectedProfileId && !showProfileDropdown && (
                    <div className="text-sm text-gray-600 max-w-md">
                      Selected: {filteredUserProfiles?.find((up: any) => up.profileId.toString() === selectedProfileId)?.displayName || 'Unknown'}
                    </div>
                  )}
                </div>
              </div>

              {/* Step 2: Collection Selection */}
              {selectedProfileId && (
                <div>
                  <Label className="text-sm font-medium">
                    2. Select Collection
                  </Label>
                  <select
                    value={selectedCollectionHuntId}
                    onChange={(e) => {
                      setSelectedCollectionHuntId(e.target.value);
                    }}
                    disabled={huntsLoading}
                    className="w-full max-w-md p-2 border border-gray-300 rounded-md bg-white"
                  >
                    <option value="">{huntsLoading ? "Loading collections..." : "Select a collection"}</option>
                    {hunts && Array.isArray(hunts) && hunts.map((hunt: any) => (
                      <option key={hunt.id} value={hunt.id.toString()}>
                        {hunt.name}
                      </option>
                    ))}
                  </select>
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
                      {profileItems.map((item: ItemWithStatus) => {
                        console.log("Rendering item:", item);
                        return (
                          <div key={item.id} className="flex items-center justify-between p-3 border rounded-lg">
                            <div className="flex-1">
                              <h4 className="font-medium">{item.name || "Unnamed Item"}</h4>
                            {item.isExclusive && (
                              <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">
                                Exclusive
                              </span>
                            )}
                            {item.isCollected && item.collectionDate && (
                              <p className="text-sm text-gray-600">
                                Collected: {(() => {
                                  try {
                                    // Handle Firebase Timestamp format
                                    if (item.collectionDate && typeof item.collectionDate === 'object' && '_seconds' in item.collectionDate) {
                                      const date = new Date(item.collectionDate._seconds * 1000);
                                      return date.toLocaleString();
                                    }
                                    // Handle regular date string/ISO format
                                    const date = new Date(item.collectionDate);
                                    return isNaN(date.getTime()) ? 'Invalid Date' : date.toLocaleString();
                                  } catch {
                                    return 'Invalid Date';
                                  }
                                })()}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {item.isCollected ? (
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => {
                                  const selectedProfile = Array.isArray(userProfiles) ? userProfiles.find(p => p.profileId.toString() === selectedProfileId) : null;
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
                                  const selectedProfile = Array.isArray(userProfiles) ? userProfiles.find(p => p.profileId.toString() === selectedProfileId) : null;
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
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-gray-500">No items found for this collection</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

        {/* Collection Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Filter Collections</CardTitle>
            <CardDescription>
              Select a collection and optionally an item to load specific collections
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="filter-hunt">Collection *</Label>
                  <Select
                    value={filterHuntId}
                    onValueChange={(value) => {
                      setFilterHuntId(value);
                      setFilterItemId("");
                      setShouldLoadCollections(false);
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a collection" />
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

                <div>
                  <Label htmlFor="filter-item">Item (Optional)</Label>
                  <Select
                    value={filterItemId}
                    onValueChange={(value) => {
                      setFilterItemId(value);
                      setShouldLoadCollections(false);
                    }}
                    disabled={!filterHuntId}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={filterHuntId ? "Select an item (or leave empty for all)" : "Select a collection first"} />
                    </SelectTrigger>
                    <SelectContent>
                      {filterHuntItems && Array.isArray(filterHuntItems) && filterHuntItems.map((item: any) => (
                        <SelectItem key={item.id} value={item.id.toString()}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button
                onClick={() => setShouldLoadCollections(true)}
                disabled={!filterHuntId}
                className="w-full md:w-auto"
              >
                Load Collections
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Search Bar and Bulk Actions (for loaded collections) */}
        {shouldLoadCollections && collections && (
          <div className="mb-6 space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search by email, profile name, item name, or location..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            
            {duplicateCount > 0 && (
              <div className="flex items-center justify-between p-4 bg-orange-50 border border-orange-200 rounded-lg">
                <div>
                  <p className="font-medium text-orange-900">
                    {duplicateCount} duplicate collection{duplicateCount !== 1 ? 's' : ''} found
                  </p>
                  <p className="text-sm text-orange-700">
                    These are extra collections of the same item by the same profile
                  </p>
                </div>
                <Button
                  onClick={() => setShowBulkDeleteModal(true)}
                  variant="destructive"
                  className="bg-orange-600 hover:bg-orange-700"
                  data-testid="button-delete-duplicates"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete All Duplicates
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Collections List */}
        {shouldLoadCollections && (
          <Card>
            <CardHeader>
              <CardTitle>
                Collections ({collectionsWithDuplicateFlag.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">Loading collections...</p>
                </div>
              ) : collectionsWithDuplicateFlag.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">
                    {searchTerm ? "No collections found matching your search." : "No collections found."}
                  </p>
                </div>
              ) : (
              <div className="space-y-4">
                {collectionsWithDuplicateFlag.map((collection) => (
                  <div
                    key={collection.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 flex-1">
                      <div>
                        <p className="text-sm font-medium text-gray-900">User Email</p>
                        <p className="text-sm text-gray-600">{collection.userEmail}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 flex items-center gap-2">
                          Profile Name
                          {collection.isDuplicate && (
                            <span className="text-xs bg-orange-100 text-orange-800 px-2 py-0.5 rounded font-normal">
                              Duplicate
                            </span>
                          )}
                        </p>
                        <p className="text-sm text-gray-600">{collection.profileName}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">Item Collected</p>
                        <p className="text-sm text-gray-600">{collection.itemName}</p>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">Location</p>
                        <p className="text-sm text-gray-600">{collection.locationName}</p>
                      </div>
                    </div>
                    
                    <div className="ml-4">
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete Collection</AlertDialogTitle>
                            <AlertDialogDescription>
                              Are you sure you want to delete this collection for {collection.profileName}? 
                              This action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => handleDeleteCollection(collection.id)}
                              className="bg-red-600 hover:bg-red-700"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
        )}

        {/* Summary Information */}
        {shouldLoadCollections && !isLoading && collections && (
          <div className="mt-6 text-sm text-gray-600">
            Showing {collectionsWithDuplicateFlag.length} of {collections.length} total collections
          </div>
        )}

        {/* Add Item Confirmation Modal */}
        {addItemData && (
          <AlertDialog open={!!addItemData} onOpenChange={() => setAddItemData(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Add Item to Collection</AlertDialogTitle>
                <AlertDialogDescription>
                  Add "{addItemData.itemName}" to {addItemData.profileName}'s collection?
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-2">
                <Label htmlFor="collection-date">Collection Date/Time</Label>
                <Input
                  id="collection-date"
                  type="datetime-local"
                  value={addItemData.collectionDate}
                  onChange={(e) => setAddItemData(prev => prev ? {...prev, collectionDate: e.target.value} : null)}
                />
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setAddItemData(null)}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    if (addItemData) {
                      addCollectionMutation.mutate({
                        profileId: parseInt(selectedProfileId),
                        itemId: addItemData.itemId,
                        collectionDate: addItemData.collectionDate
                      });
                    }
                  }}
                  className="bg-green-600 hover:bg-green-700"
                >
                  Add Item
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}

        {/* Delete Collection Confirmation Modal */}
        {deleteCollectionData && (
          <AlertDialog open={!!deleteCollectionData} onOpenChange={() => setDeleteCollectionData(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove Item from Collection</AlertDialogTitle>
                <AlertDialogDescription>
                  Remove "{deleteCollectionData.itemName}" from {deleteCollectionData.profileName}'s collection?
                  This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setDeleteCollectionData(null)}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    if (deleteCollectionData) {
                      deleteCollectionItemMutation.mutate(deleteCollectionData.collectionId);
                    }
                  }}
                  className="bg-red-600 hover:bg-red-700"
                >
                  Remove Item
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}

        {/* Bulk Delete Duplicates Confirmation Modal */}
        <AlertDialog open={showBulkDeleteModal} onOpenChange={setShowBulkDeleteModal}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete All Duplicate Collections</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete <strong>{duplicateCount}</strong> duplicate collection{duplicateCount !== 1 ? 's' : ''}.
                The original collection for each profile/item combination will be kept.
                <br /><br />
                <strong>This action cannot be undone.</strong>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel 
                onClick={() => setShowBulkDeleteModal(false)}
                data-testid="button-cancel-bulk-delete"
              >
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  bulkDeleteDuplicatesMutation.mutate(duplicateCollectionIds);
                }}
                className="bg-orange-600 hover:bg-orange-700"
                disabled={bulkDeleteDuplicatesMutation.isPending}
                data-testid="button-confirm-bulk-delete"
              >
                {bulkDeleteDuplicatesMutation.isPending ? 'Deleting...' : `Delete ${duplicateCount} Duplicate${duplicateCount !== 1 ? 's' : ''}`}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        </div>
      </Layout>
    </ModeratorRoute>
  );
}