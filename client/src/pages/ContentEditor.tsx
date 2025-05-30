import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Upload, Image as ImageIcon, Save } from "lucide-react";
import Layout from "@/components/Layout";
import { queryClient } from "@/lib/queryClient";

export default function ContentEditor() {
  const { toast } = useToast();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");

  // Fetch current content settings
  const { data: contentSettings, isLoading } = useQuery({
    queryKey: ["/api/content/settings"],
    queryFn: async () => {
      const response = await fetch("/api/content/settings");
      if (!response.ok) throw new Error("Failed to fetch content settings");
      return response.json();
    }
  });

  // Upload and update main image mutation
  const updateMainImageMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch("/api/content/main-image", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error("Failed to update main image");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/content/settings"] });
      toast({
        title: "Success",
        description: "Main image updated successfully",
      });
      setSelectedFile(null);
      setPreviewUrl("");
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update main image",
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file type",
        description: "Please select an image file",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (5MB limit)
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please select an image smaller than 5MB",
        variant: "destructive",
      });
      return;
    }

    setSelectedFile(file);
    
    // Create preview URL
    const reader = new FileReader();
    reader.onload = (e) => {
      setPreviewUrl(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = () => {
    if (!selectedFile) {
      toast({
        title: "No file selected",
        description: "Please select an image to upload",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append("image", selectedFile);
    formData.append("type", "main-hero");
    
    updateMainImageMutation.mutate(formData);
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="p-6">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/4 mb-6"></div>
            <div className="h-64 bg-gray-200 rounded mb-4"></div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Content Editor</h1>
          <p className="text-gray-600 mt-2">Manage images and content for your application</p>
        </div>

        <div className="max-w-4xl">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageIcon className="h-5 w-5" />
                Main Login Page Image
              </CardTitle>
              <p className="text-sm text-gray-600">
                Upload and manage the hero image displayed on the login page
              </p>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Current Image Display */}
              <div>
                <Label className="text-sm font-medium">Current Image</Label>
                <div className="mt-2 border rounded-lg overflow-hidden">
                  {contentSettings?.mainImageUrl ? (
                    <img 
                      src={contentSettings.mainImageUrl} 
                      alt="Current main image"
                      className="w-full h-48 object-cover"
                    />
                  ) : (
                    <div className="w-full h-48 bg-gray-100 flex items-center justify-center">
                      <div className="text-center text-gray-500">
                        <ImageIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
                        <p>No image uploaded</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* File Upload Section */}
              <div>
                <Label htmlFor="image-upload" className="text-sm font-medium">
                  Upload New Image
                </Label>
                <div className="mt-2">
                  <Input
                    id="image-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    className="cursor-pointer"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Supported formats: JPG, PNG, GIF. Max size: 5MB
                  </p>
                </div>
              </div>

              {/* Preview Section */}
              {previewUrl && (
                <div>
                  <Label className="text-sm font-medium">Preview</Label>
                  <div className="mt-2 border rounded-lg overflow-hidden">
                    <img 
                      src={previewUrl} 
                      alt="Preview"
                      className="w-full h-48 object-cover"
                    />
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3">
                <Button 
                  onClick={handleSubmit}
                  disabled={!selectedFile || updateMainImageMutation.isPending}
                  className="flex items-center gap-2"
                >
                  {updateMainImageMutation.isPending ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Update Image
                    </>
                  )}
                </Button>
                
                {selectedFile && (
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setSelectedFile(null);
                      setPreviewUrl("");
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>

              {/* Usage Information */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="text-sm font-medium text-blue-900 mb-2">Image Guidelines</h4>
                <ul className="text-sm text-blue-800 space-y-1">
                  <li>• Recommended dimensions: 1200x400 pixels or larger</li>
                  <li>• The image will be displayed full-width on the login page</li>
                  <li>• Use high-quality images that represent your scavenger hunt theme</li>
                  <li>• Ensure important content is visible on both desktop and mobile</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}