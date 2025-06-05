import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Trash2, Database, AlertTriangle, CheckCircle, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";

interface CleanupResult {
  success: boolean;
  message: string;
  deletedCount?: number;
  totalCollections?: number;
  orphanedFound?: number;
}

interface OrphanedProfile {
  id: number;
  firstName: string;
  lastName: string;
  userId: number;
}

interface CleanupInfo {
  type: 'collections' | 'profiles';
  orphanedCount: number;
  totalCount: number;
  orphanedProfiles?: OrphanedProfile[];
}

export default function DataCleanup() {
  const [isCheckingCollections, setIsCheckingCollections] = useState(false);
  const [isCheckingProfiles, setIsCheckingProfiles] = useState(false);
  const [isCleaningCollections, setIsCleaningCollections] = useState(false);
  const [isCleaningProfiles, setIsCleaningProfiles] = useState(false);
  const [collectionsResult, setCollectionsResult] = useState<CleanupResult | null>(null);
  const [profilesResult, setProfilesResult] = useState<CleanupResult | null>(null);
  const [confirmationModal, setConfirmationModal] = useState<CleanupInfo | null>(null);
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const checkOrphanedCollections = async () => {
    setIsCheckingCollections(true);
    
    try {
      const response = await fetch('/api/admin/cleanup/check-orphaned-collections', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      
      if (result.success) {
        setConfirmationModal({
          type: 'collections',
          orphanedCount: result.orphanedFound || 0,
          totalCount: result.totalCollections || 0
        });
      } else {
        throw new Error(result.message || 'Failed to check collections');
      }
    } catch (error: any) {
      toast({
        title: "Check Failed",
        description: error.message || 'Failed to check orphaned collections',
        variant: "destructive",
      });
    } finally {
      setIsCheckingCollections(false);
    }
  };

  const checkOrphanedProfiles = async () => {
    setIsCheckingProfiles(true);
    
    try {
      const response = await fetch('/api/admin/cleanup/check-orphaned-profiles', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      
      if (result.success) {
        setConfirmationModal({
          type: 'profiles',
          orphanedCount: result.orphanedFound || 0,
          totalCount: result.totalProfiles || 0,
          orphanedProfiles: result.orphanedProfiles || []
        });
      } else {
        throw new Error(result.message || 'Failed to check profiles');
      }
    } catch (error: any) {
      toast({
        title: "Check Failed",
        description: error.message || 'Failed to check orphaned profiles',
        variant: "destructive",
      });
    } finally {
      setIsCheckingProfiles(false);
    }
  };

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
      setCollectionsResult(result);
      
      if (result.success) {
        toast({
          title: "Collections Cleaned",
          description: `Deleted ${result.deletedCount} orphaned collections`,
        });
      } else {
        throw new Error(result.message || 'Failed to cleanup collections');
      }
    } catch (error: any) {
      const errorMessage = error.message || 'Failed to cleanup orphaned collections';
      setCollectionsResult({
        success: false,
        message: errorMessage,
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
      setProfilesResult(result);
      
      if (result.success) {
        toast({
          title: "Profiles Cleaned",
          description: `Deleted ${result.deletedCount} orphaned profiles`,
        });
      } else {
        throw new Error(result.message || 'Failed to cleanup profiles');
      }
    } catch (error: any) {
      const errorMessage = error.message || 'Failed to cleanup orphaned profiles';
      setProfilesResult({
        success: false,
        message: errorMessage,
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

  const handleConfirmCleanup = () => {
    if (!confirmationModal) return;
    
    setConfirmationModal(null);
    
    if (confirmationModal.type === 'collections') {
      cleanupOrphanedCollections();
    } else {
      cleanupOrphanedProfiles();
    }
  };

  return (
    <Layout>
      {/* Confirmation Modal */}
      <Dialog open={!!confirmationModal} onOpenChange={() => setConfirmationModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-orange-500" />
              Confirm Data Cleanup
            </DialogTitle>
            <DialogDescription>
              This action will permanently delete orphaned data from the database.
            </DialogDescription>
          </DialogHeader>
          
          {confirmationModal && (
            <div className="py-4">
              <div className="bg-orange-50 dark:bg-orange-950 border border-orange-200 dark:border-orange-800 rounded-lg p-4">
                <div className="space-y-2">
                  <p className="font-medium text-orange-800 dark:text-orange-200">
                    {confirmationModal.type === 'collections' ? 'Collections' : 'Profiles'} to be deleted:
                  </p>
                  <div className="text-2xl font-bold text-orange-600 dark:text-orange-400">
                    {confirmationModal.orphanedCount}
                  </div>
                  <p className="text-sm text-orange-700 dark:text-orange-300">
                    out of {confirmationModal.totalCount} total {confirmationModal.type}
                  </p>
                </div>
              </div>
              
              {confirmationModal.orphanedCount === 0 ? (
                <p className="text-green-600 dark:text-green-400 mt-4">
                  No orphaned {confirmationModal.type} found. Database is clean!
                </p>
              ) : (
                <>
                  <p className="text-gray-600 dark:text-gray-400 mt-4 text-sm">
                    These {confirmationModal.type} have references to {confirmationModal.type === 'collections' ? 'profiles' : 'users'} that no longer exist.
                  </p>
                  
                  {confirmationModal.type === 'profiles' && confirmationModal.orphanedProfiles && confirmationModal.orphanedProfiles.length > 0 && (
                    <div className="mt-4">
                      <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                        Profiles to be deleted:
                      </p>
                      <div className="max-h-40 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-md bg-gray-50 dark:bg-gray-800">
                        <div className="p-3 space-y-1">
                          {confirmationModal.orphanedProfiles.map((profile) => (
                            <div key={profile.id} className="text-sm text-gray-800 dark:text-gray-200 flex justify-between">
                              <span>
                                {profile.firstName || 'Unknown'} {profile.lastName || 'Unknown'}
                              </span>
                              <span className="text-gray-500 dark:text-gray-400 text-xs">
                                ID: {profile.id}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmationModal(null)}
            >
              Cancel
            </Button>
            {confirmationModal && confirmationModal.orphanedCount > 0 && (
              <Button
                variant="destructive"
                onClick={handleConfirmCleanup}
                className="gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Delete {confirmationModal.orphanedCount} {confirmationModal.type === 'collections' ? 'Collections' : 'Profiles'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="p-6">
        {/* Navigation Header */}
        <div className="flex items-center justify-between mb-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation('/admin')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </div>

        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2 flex items-center gap-2">
              <Database className="w-8 h-8" />
              Data Cleanup Tools
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Remove orphaned data that no longer has valid references in the database.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            {/* Orphaned Collections Cleanup */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trash2 className="w-5 h-5" />
                  Orphaned Collections
                </CardTitle>
                <CardDescription>
                  Remove collections that reference non-existent profiles
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  This will identify and remove collections that belong to profiles that have been deleted.
                </p>
                
                <Button
                  onClick={checkOrphanedCollections}
                  disabled={isCheckingCollections || isCleaningCollections}
                  variant="destructive"
                  className="w-full"
                >
                  {isCheckingCollections ? (
                    "Checking Collections..."
                  ) : isCleaningCollections ? (
                    "Cleaning Collections..."
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4 mr-2" />
                      Clean Orphaned Collections
                    </>
                  )}
                </Button>

                {collectionsResult && (
                  <Alert className={collectionsResult.success ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}>
                    <CheckCircle className={`h-4 w-4 ${collectionsResult.success ? "text-green-600" : "text-red-600"}`} />
                    <AlertDescription className={collectionsResult.success ? "text-green-800" : "text-red-800"}>
                      {collectionsResult.message}
                      {collectionsResult.success && collectionsResult.deletedCount !== undefined && (
                        <span className="block mt-1 font-medium">
                          Deleted {collectionsResult.deletedCount} orphaned collections
                        </span>
                      )}
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>

            {/* Orphaned Profiles Cleanup */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trash2 className="w-5 h-5" />
                  Orphaned Profiles
                </CardTitle>
                <CardDescription>
                  Remove profiles that reference non-existent users
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  This will identify and remove profiles that belong to users that have been deleted.
                </p>
                
                <Button
                  onClick={checkOrphanedProfiles}
                  disabled={isCheckingProfiles || isCleaningProfiles}
                  variant="destructive"
                  className="w-full"
                >
                  {isCheckingProfiles ? (
                    "Checking Profiles..."
                  ) : isCleaningProfiles ? (
                    "Cleaning Profiles..."
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4 mr-2" />
                      Clean Orphaned Profiles
                    </>
                  )}
                </Button>

                {profilesResult && (
                  <Alert className={profilesResult.success ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}>
                    <CheckCircle className={`h-4 w-4 ${profilesResult.success ? "text-green-600" : "text-red-600"}`} />
                    <AlertDescription className={profilesResult.success ? "text-green-800" : "text-red-800"}>
                      {profilesResult.message}
                      {profilesResult.success && profilesResult.deletedCount !== undefined && (
                        <span className="block mt-1 font-medium">
                          Deleted {profilesResult.deletedCount} orphaned profiles
                        </span>
                      )}
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Safety Information */}
          <Card className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950 dark:border-yellow-800">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-yellow-800 dark:text-yellow-200">
                <AlertTriangle className="w-5 h-5" />
                Safety Information
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-yellow-800 dark:text-yellow-200">
                <p className="font-medium mb-2">Important considerations before running cleanup operations:</p>
                <ul className="list-disc list-inside mt-2 space-y-1">
                  <li>These operations are irreversible once confirmed</li>
                  <li>A confirmation dialog will show exactly what will be deleted</li>
                  <li>Cleanup operations may take time for large datasets</li>
                  <li>Database integrity will be maintained throughout the process</li>
                </ul>
                
                <p className="font-medium mt-4 mb-2">Best practices:</p>
                <ul className="list-disc list-inside mt-2 space-y-1">
                  <li>Run cleanup operations during low-traffic periods</li>
                  <li>Monitor the results and verify expected deletion counts</li>
                  <li>Keep regular database backups</li>
                  <li>Test cleanup operations in a staging environment first</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}