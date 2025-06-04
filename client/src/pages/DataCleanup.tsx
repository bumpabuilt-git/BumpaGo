import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Trash2, Database, AlertTriangle, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CleanupResult {
  success: boolean;
  message: string;
  deletedCount?: number;
}

export default function DataCleanup() {
  const [isCleaningCollections, setIsCleaningCollections] = useState(false);
  const [isCleaningProfiles, setIsCleaningProfiles] = useState(false);
  const [collectionsResult, setCollectionsResult] = useState<CleanupResult | null>(null);
  const [profilesResult, setProfilesResult] = useState<CleanupResult | null>(null);
  const { toast } = useToast();

  const cleanupOrphanedCollections = async () => {
    setIsCleaningCollections(true);
    setCollectionsResult(null);
    
    try {
      const response = await fetch('/api/admin/cleanup/orphaned-collections', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      
      if (result.success) {
        setCollectionsResult({
          success: true,
          message: `Successfully removed ${result.deletedCount} orphaned collections`,
          deletedCount: result.deletedCount
        });
        toast({
          title: "Cleanup Complete",
          description: `Removed ${result.deletedCount} orphaned collections`,
        });
      } else {
        throw new Error(result.message || 'Failed to cleanup collections');
      }
    } catch (error: any) {
      const errorMessage = error.message || 'Failed to cleanup orphaned collections';
      setCollectionsResult({
        success: false,
        message: errorMessage
      });
      toast({
        title: "Cleanup Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsCleaningCollections(false);
    }
  };

  const cleanupOrphanedProfiles = async () => {
    setIsCleaningProfiles(true);
    setProfilesResult(null);
    
    try {
      const response = await fetch('/api/admin/cleanup/orphaned-profiles', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      
      if (result.success) {
        setProfilesResult({
          success: true,
          message: `Successfully removed ${result.deletedCount} orphaned profiles`,
          deletedCount: result.deletedCount
        });
        toast({
          title: "Cleanup Complete",
          description: `Removed ${result.deletedCount} orphaned profiles`,
        });
      } else {
        throw new Error(result.message || 'Failed to cleanup profiles');
      }
    } catch (error: any) {
      const errorMessage = error.message || 'Failed to cleanup orphaned profiles';
      setProfilesResult({
        success: false,
        message: errorMessage
      });
      toast({
        title: "Cleanup Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsCleaningProfiles(false);
    }
  };

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2 flex items-center gap-2">
          <Database className="w-8 h-8" />
          Data Cleanup Tools
        </h1>
        <p className="text-gray-600">
          Clean up orphaned data and maintain database integrity. Use these tools carefully as deletions are permanent.
        </p>
      </div>

      <Alert className="mb-6 border-orange-200 bg-orange-50">
        <AlertTriangle className="h-4 w-4 text-orange-600" />
        <AlertDescription className="text-orange-800">
          <strong>Warning:</strong> These operations permanently delete data and cannot be undone. 
          Always ensure you have a backup before proceeding.
        </AlertDescription>
      </Alert>

      <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-2">
        {/* Orphaned Collections Cleanup */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-red-600" />
              Orphaned Collections
            </CardTitle>
            <CardDescription>
              Remove collections where the profile ID no longer exists in the profiles collection.
              This happens when profiles are deleted but their collections remain.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              onClick={cleanupOrphanedCollections}
              disabled={isCleaningCollections}
              variant="destructive"
              className="w-full"
            >
              {isCleaningCollections ? "Cleaning up..." : "Remove Orphaned Collections"}
            </Button>
            
            {collectionsResult && (
              <Alert className={collectionsResult.success ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}>
                {collectionsResult.success ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                )}
                <AlertDescription className={collectionsResult.success ? "text-green-800" : "text-red-800"}>
                  {collectionsResult.message}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Orphaned Profiles Cleanup */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-red-600" />
              Orphaned Profiles
            </CardTitle>
            <CardDescription>
              Remove profiles where the user ID no longer exists in the users collection.
              This happens when users are deleted but their profiles remain.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              onClick={cleanupOrphanedProfiles}
              disabled={isCleaningProfiles}
              variant="destructive"
              className="w-full"
            >
              {isCleaningProfiles ? "Cleaning up..." : "Remove Orphaned Profiles"}
            </Button>
            
            {profilesResult && (
              <Alert className={profilesResult.success ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}>
                {profilesResult.success ? (
                  <CheckCircle className="h-4 w-4 text-green-600" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                )}
                <AlertDescription className={profilesResult.success ? "text-green-800" : "text-red-800"}>
                  {profilesResult.message}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-8 text-sm text-gray-500">
        <p>
          <strong>Best Practices:</strong>
        </p>
        <ul className="list-disc list-inside mt-2 space-y-1">
          <li>Run cleanup operations during low-traffic periods</li>
          <li>Monitor the results and verify expected deletion counts</li>
          <li>Keep regular database backups</li>
          <li>Test cleanup operations in a staging environment first</li>
        </ul>
      </div>
    </div>
  );
}