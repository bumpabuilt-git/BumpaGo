import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Check, X, Image, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";

export default function Moderation() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();

  const { data: pendingCollections, isLoading } = useQuery({
    queryKey: ["/api/collections/pending"],
  });

  const moderatePhotoMutation = useMutation({
    mutationFn: async ({ collectionId, action }: { collectionId: number; action: "approve" | "reject" }) => {
      return apiRequest("PATCH", `/api/collections/${collectionId}/moderate`, { action });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/collections/pending"] });
      toast({
        title: "Photo reviewed",
        description: "The photo has been reviewed successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to review photo. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleModeratePhoto = (collectionId: number, action: "approve" | "reject") => {
    moderatePhotoMutation.mutate({ collectionId, action });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading pending photos...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="px-4 py-4">
          <h1 className="text-xl font-semibold text-gray-900">Photo Moderation</h1>
          <p className="text-sm text-gray-500">Review and approve submitted photos</p>
        </div>
      </header>

      <div className="p-4">
        <Card>
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">Pending Reviews</h2>
              <Badge variant="secondary" className="bg-amber-100 text-amber-800">
                {pendingCollections?.length || 0} pending
              </Badge>
            </div>
          </div>

          {pendingCollections?.length === 0 ? (
            <CardContent className="p-8 text-center">
              <Image className="text-gray-400 h-12 w-12 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">All caught up!</h3>
              <p className="text-gray-600">No photos pending review at the moment.</p>
            </CardContent>
          ) : (
            <div className="divide-y divide-gray-200">
              {pendingCollections?.map((collection: any) => (
                <div key={collection.id} className="p-4">
                  <div className="flex items-start space-x-4">
                    {/* Photo placeholder */}
                    <div className="w-24 h-24 bg-gray-200 rounded-lg flex items-center justify-center flex-shrink-0">
                      {collection.photoUrl ? (
                        <img
                          src={collection.photoUrl}
                          alt="Submitted photo"
                          className="w-full h-full object-cover rounded-lg"
                        />
                      ) : (
                        <Image className="text-gray-400 h-8 w-8" />
                      )}
                    </div>
                    
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-medium text-gray-900">
                          {collection.location?.itemName || "Unknown Item"}
                        </h3>
                        <span className="text-sm text-gray-500">
                          {new Date(collection.submittedAt).toLocaleDateString('en-US', { timeZone: 'UTC' })}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mb-3">
                        Submitted by {collection.profile?.firstName} {collection.profile?.lastName}
                      </p>
                      <p className="text-sm text-gray-500 mb-4">
                        Location: {collection.location?.name}
                      </p>
                      
                      <div className="flex space-x-2">
                        <Button
                          onClick={() => handleModeratePhoto(collection.id, "approve")}
                          disabled={moderatePhotoMutation.isPending}
                          size="sm"
                          className="bg-emerald-500 hover:bg-emerald-600 text-white"
                        >
                          <Check className="mr-1 h-4 w-4" />
                          Approve
                        </Button>
                        <Button
                          onClick={() => handleModeratePhoto(collection.id, "reject")}
                          disabled={moderatePhotoMutation.isPending}
                          size="sm"
                          variant="destructive"
                        >
                          <X className="mr-1 h-4 w-4" />
                          Reject
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
