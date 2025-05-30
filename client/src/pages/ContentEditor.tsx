import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Image as ImageIcon } from "lucide-react";
import Layout from "@/components/Layout";
import ImageUpload from "@/components/ImageUpload";

export default function ContentEditor() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [mainImageUrl, setMainImageUrl] = useState<string | null>(null);
  const [mainImagePath, setMainImagePath] = useState<string | null>(null);

  // Fetch current content settings
  const { data: contentSettings, isLoading } = useQuery({
    queryKey: ["/api/content/settings"],
    queryFn: async () => {
      const response = await fetch("/api/content/settings");
      if (!response.ok) throw new Error("Failed to fetch content settings");
      return response.json();
    }
  });

  // Initialize with current settings when data loads
  useEffect(() => {
    if (contentSettings?.mainImageUrl && !contentSettings.mainImageUrl.startsWith('/src/assets/')) {
      setMainImageUrl(contentSettings.mainImageUrl);
    }
  }, [contentSettings]);

  const handleImageUploaded = async (url: string, path: string) => {
    setMainImageUrl(url);
    setMainImagePath(path);
    
    // Update the backend content settings
    await updateContentSettings(url);
  };

  const handleImageRemoved = async () => {
    setMainImageUrl(null);
    setMainImagePath(null);
    
    // Reset to default image and invalidate queries immediately
    await updateContentSettings("/src/assets/Untitled design (7).png");
    
    // Force immediate UI update by invalidating the query
    queryClient.invalidateQueries({ queryKey: ["/api/content/settings"] });
  };

  const updateContentSettings = async (imageUrl: string) => {
    try {
      const response = await fetch("/api/content/settings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ mainImageUrl: imageUrl }),
      });

      if (response.ok) {
        // Invalidate queries to refresh the data
        queryClient.invalidateQueries({ queryKey: ["/api/content/settings"] });
        
        toast({
          title: "Success",
          description: "Main image updated successfully! The login page will now show the new image.",
        });
      }
    } catch (error) {
      console.error("Failed to update content settings:", error);
      toast({
        title: "Error",
        description: "Failed to update content settings",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="container mx-auto p-6">
          <div className="flex items-center justify-center min-h-[400px]">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container mx-auto p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-primary/10 p-2 rounded-lg">
            <ImageIcon className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Content Editor</h1>
            <p className="text-muted-foreground">
              Manage visual content and branding elements
            </p>
          </div>
        </div>

        <div className="grid gap-6">
          {/* Current Main Image Section */}
          <Card>
            <CardHeader>
              <CardTitle>Current Login Page Image</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="border rounded-lg overflow-hidden bg-gray-50">
                  <img 
                    src={
                      mainImageUrl && mainImageUrl !== "/src/assets/Untitled design (7).png" 
                        ? mainImageUrl 
                        : contentSettings?.mainImageUrl || "/src/assets/Untitled design (7).png"
                    } 
                    alt="Current main image"
                    className="w-full h-48 object-cover"
                  />
                </div>
                <div className="text-sm text-muted-foreground">
                  This image appears at the top of the login page below the navigation header.
                  {mainImageUrl && mainImageUrl !== "/src/assets/Untitled design (7).png" ? " (Custom image uploaded)" : " (Default image)"}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Image Upload Section */}
          <Card>
            <CardHeader>
              <CardTitle>Update Main Image</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <Label className="text-sm font-medium">
                  Upload New Login Page Image
                </Label>
                
                <ImageUpload
                  onImageUploaded={handleImageUploaded}
                  onImageRemoved={handleImageRemoved}
                  currentImageUrl={mainImageUrl}
                  currentImagePath={mainImagePath}
                  folder="content-images"
                  maxSizeMB={5}
                />

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-medium text-blue-900 mb-2">Guidelines:</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• Recommended size: 1200x400 pixels or similar wide aspect ratio</li>
                    <li>• Supported formats: JPEG, PNG, WebP</li>
                    <li>• Maximum file size: 5MB</li>
                    <li>• Image will be displayed full-width on the login page</li>
                    <li>• Consider mobile responsiveness when choosing images</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}