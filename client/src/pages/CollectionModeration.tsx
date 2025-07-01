import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2, Search, Users, Plus, X } from "lucide-react";
import Layout from "@/components/Layout";
import AdminRoute from "@/components/AdminRoute";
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

  // Fetch all collections with detailed information
  const { data: collections, isLoading } = useQuery<CollectionWithDetails[]>({
    queryKey: ["/api/admin/collections/detailed"],
  });

  // Enhanced Collection Management Queries
  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ['/api/admin/users'],
  });

  const { data: hunts, isLoading: huntsLoading } = useQuery({
    queryKey: ['/api/admin/hunts'],
  });

  const { data: userProfiles, isLoading: profilesLoading } = useQuery({
    queryKey: ['/api/admin/users', selectedUserId, 'profiles'],
    enabled: !!selectedUserId,
  });

  const { data: profileItems, isLoading: itemsLoading } = useQuery({
    queryKey: ['/api/admin/profiles', selectedProfileId, 'hunt', selectedCollectionHuntId, 'items'],
    enabled: !!selectedProfileId && !!selectedCollectionHuntId,
    staleTime: 0,
    gcTime: 0,
  });

  // Delete collection mutation
  const deleteCollectionMutation = useMutation({
    mutationFn: async (collectionId: number) => {
      const response = await fetch(`/api/admin/collections/${collectionId}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error("Failed to delete collection");
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Collection Deleted",
        description: "The collection has been successfully removed.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/collections/detailed"] });
    },
    onError: () => {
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
      queryClient.invalidateQueries({ queryKey: ['/api/admin/profiles', selectedProfileId, 'hunt', selectedCollectionHuntId, 'items'] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/collections/detailed"] });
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
      queryClient.invalidateQueries({ queryKey: ['/api/admin/profiles', selectedProfileId, 'hunt', selectedCollectionHuntId, 'items'] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/collections/detailed"] });
      toast({ title: "Success", description: "Item removed from profile's collection" });
      setDeleteCollectionData(null);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to remove item from collection", variant: "destructive" });
      setDeleteCollectionData(null);
    },
  });

  // Filter collections based on search term
  const filteredCollections = collections?.filter((collection) =>
    collection.userEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
    collection.profileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    collection.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    collection.locationName.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  // Filtered users for enhanced collection management search
  const filteredUsers = useMemo(() => {
    if (!users || !Array.isArray(users) || !userSearchTerm.trim()) return users;
    
    return users.filter((user: User) => 
      user.email.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      `${user.firstName} ${user.lastName}`.toLowerCase().includes(userSearchTerm.toLowerCase())
    );
  }, [users, userSearchTerm]);

  const handleDeleteCollection = (collectionId: number) => {
    deleteCollectionMutation.mutate(collectionId);
  };

  return (
    <Layout>
      <div className="px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Collection Moderation</h1>
          <p className="text-gray-600">
            Manage and moderate user collections. Search and delete collections as needed.
          </p>
        </div>

        {/* Search Bar */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search by email, profile name, item name, or location..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Collections List */}
        <Card>
          <CardHeader>
            <CardTitle>
              Collections ({filteredCollections.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <p className="text-gray-500">Loading collections...</p>
              </div>
            ) : filteredCollections.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500">
                  {searchTerm ? "No collections found matching your search." : "No collections found."}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredCollections.map((collection) => (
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
                        <p className="text-sm font-medium text-gray-900">Profile Name</p>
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

        {/* Summary Information */}
        {!isLoading && collections && (
          <div className="mt-6 text-sm text-gray-600">
            Showing {filteredCollections.length} of {collections.length} total collections
          </div>
        )}
      </div>
    </Layout>
  );
}