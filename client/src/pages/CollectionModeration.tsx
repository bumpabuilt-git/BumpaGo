import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2, Search } from "lucide-react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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

export default function CollectionModeration() {
  const [searchTerm, setSearchTerm] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch all collections with detailed information
  const { data: collections, isLoading } = useQuery<CollectionWithDetails[]>({
    queryKey: ["/api/admin/collections/detailed"],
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

  // Filter collections based on search term
  const filteredCollections = collections?.filter((collection) =>
    collection.userEmail.toLowerCase().includes(searchTerm.toLowerCase()) ||
    collection.profileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    collection.itemName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    collection.locationName.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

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