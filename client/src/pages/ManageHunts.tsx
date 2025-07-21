import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import ImageUpload from "@/components/ImageUpload";
import { ArrowLeft, Plus, Calendar, Eye, EyeOff, Edit2, Search } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import Layout from "@/components/Layout";

interface Hunt {
  id: number;
  name: string;
  description: string;
  isActive: boolean;
  startDate: Date | null;
  endDate: Date | null;
  bannerImageUrl: string | null;
  bannerImagePath: string | null;
  showNameOnBanner: boolean;
  hasGrandPrize: boolean;
  grandPrizeDescription: string | null;
  isDefault: boolean;
  isSecret: boolean;
  welcomeEmailTemplate: string | null;
  createdAt: Date;
}

interface HuntFormData {
  name: string;
  description: string;
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
  bannerImageUrl?: string;
  bannerImagePath?: string;
  showNameOnBanner: boolean;
  hasGrandPrize: boolean;
  grandPrizeDescription?: string;
  isDefault: boolean;
  isSecret: boolean;
  welcomeEmailTemplate?: string;
}

const huntFormSchema = z.object({
  name: z.string().min(1, "Hunt name is required"),
  description: z.string().min(1, "Description is required"),
  isActive: z.boolean(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  showNameOnBanner: z.boolean(),
  hasGrandPrize: z.boolean(),
  grandPrizeDescription: z.string().optional(),
  isDefault: z.boolean(),
  isSecret: z.boolean(),
  welcomeEmailTemplate: z.string().optional(),
}).refine((data) => {
  if (data.hasGrandPrize && (!data.grandPrizeDescription || data.grandPrizeDescription.trim() === "")) {
    return false;
  }
  return true;
}, {
  message: "Grand prize description is required when grand prize is enabled",
  path: ["grandPrizeDescription"],
});

export default function ManageHunts() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editingHunt, setEditingHunt] = useState<Hunt | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [bannerImageUrl, setBannerImageUrl] = useState<string | null>(null);
  const [bannerImagePath, setBannerImagePath] = useState<string | null>(null);

  // Form setup
  const form = useForm<HuntFormData>({
    resolver: zodResolver(huntFormSchema),
    defaultValues: {
      name: "",
      description: "",
      isActive: true,
      startDate: "",
      endDate: "",
      showNameOnBanner: true,
      hasGrandPrize: true,
      grandPrizeDescription: "",
      isDefault: false,
      isSecret: false,
      welcomeEmailTemplate: "default",
    },
  });

  const resetForm = () => {
    form.reset({
      name: "",
      description: "",
      isActive: true,
      startDate: "",
      endDate: "",
      showNameOnBanner: true,
      hasGrandPrize: true,
      grandPrizeDescription: "",
      isDefault: false,
      isSecret: false,
      welcomeEmailTemplate: "default",
    });
    setBannerImageUrl(null);
    setBannerImagePath(null);
  };

  // Fetch hunts
  const { data: hunts, isLoading } = useQuery({
    queryKey: ["/api/admin/hunts"],
  });

  // Fetch email templates
  const { data: emailTemplates, isLoading: emailTemplatesLoading } = useQuery({
    queryKey: ["/api/email-templates"],
  });

  // Add hunt mutation
  const addHuntMutation = useMutation({
    mutationFn: async (huntData: HuntFormData) => {
      return await apiRequest("POST", "/api/admin/hunts", huntData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/hunts"] });
      setShowAddDialog(false);
      resetForm();
      toast({
        title: "Success",
        description: "Hunt created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create hunt",
        variant: "destructive",
      });
    },
  });

  // Edit hunt mutation
  const editHuntMutation = useMutation({
    mutationFn: async (huntData: HuntFormData) => {
      return await apiRequest("PATCH", `/api/admin/hunts/${editingHunt?.id}`, huntData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/hunts"] });
      setShowEditDialog(false);
      setEditingHunt(null);
      resetForm();
      toast({
        title: "Success",
        description: "Hunt updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update hunt",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (data: HuntFormData) => {
    const huntData = {
      ...data,
      startDate: data.startDate && data.startDate.trim() !== "" ? data.startDate : null,
      endDate: data.endDate && data.endDate.trim() !== "" ? data.endDate : null,
      bannerImageUrl: bannerImageUrl || undefined,
      bannerImagePath: bannerImagePath || undefined,
      welcomeEmailTemplate: data.welcomeEmailTemplate === "default" ? null : data.welcomeEmailTemplate,
    };
    
    console.log("Form submission data:", huntData);
    
    if (editingHunt) {
      editHuntMutation.mutate(huntData);
    } else {
      addHuntMutation.mutate(huntData);
    }
  };

  const openEditDialog = (hunt: Hunt) => {
    setEditingHunt(hunt);
    setBannerImageUrl(hunt.bannerImageUrl);
    setBannerImagePath(hunt.bannerImagePath);
    form.reset({
      name: hunt.name,
      description: hunt.description,
      isActive: hunt.isActive,
      startDate: hunt.startDate ? new Date(hunt.startDate).toISOString().split('T')[0] : "",
      endDate: hunt.endDate ? new Date(hunt.endDate).toISOString().split('T')[0] : "",
      showNameOnBanner: hunt.showNameOnBanner ?? true,
      hasGrandPrize: hunt.hasGrandPrize ?? true,
      grandPrizeDescription: hunt.grandPrizeDescription ?? "",
      isDefault: hunt.isDefault ?? false,
      isSecret: hunt.isSecret ?? false,
      welcomeEmailTemplate: hunt.welcomeEmailTemplate ?? "default",
    });
    setShowEditDialog(true);
  };

  const filteredHunts = hunts?.filter((hunt: Hunt) =>
    hunt.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    hunt.description.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading hunts...</p>
        </div>
      </div>
    );
  }

  return (
    <Layout>
      <div className="p-6">
        {/* Inline Navigation Header */}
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

          <Dialog open={showAddDialog} onOpenChange={(open) => {
            setShowAddDialog(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button className="flex items-center gap-2">
                <Plus className="h-4 w-4" />
                Add Collection
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Create New Collection</DialogTitle>
                <DialogDescription>
                  Add a new scavenger collection with details and schedule.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Collection Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter collection name..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea placeholder="Enter collection description..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="space-y-2">
                    <Label>Banner Image</Label>
                    <ImageUpload
                      onImageUploaded={(url, path) => {
                        setBannerImageUrl(url);
                        setBannerImagePath(path);
                      }}
                      onImageRemoved={() => {
                        setBannerImageUrl(null);
                        setBannerImagePath(null);
                      }}
                      currentImageUrl={bannerImageUrl}
                      currentImagePath={bannerImagePath}
                      folder="hunts"
                      maxSizeMB={5}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="startDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Start Date (Optional)</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} value={field.value || ""} />
                          </FormControl>
                          <div className="text-sm text-muted-foreground">
                            Leave empty for ongoing collections
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="endDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>End Date (Optional)</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} value={field.value || ""} />
                          </FormControl>
                          <div className="text-sm text-muted-foreground">
                            Leave empty for ongoing collections
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Active Collection</FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Collection is available for participants
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="showNameOnBanner"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Collection Name on Banner Image</FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Show collection name and description overlay on banner images
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="hasGrandPrize"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Grand Prize Enabled</FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Enable grand prize raffle entries for collection completion
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  {form.watch("hasGrandPrize") && (
                    <FormField
                      control={form.control}
                      name="grandPrizeDescription"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Grand Prize Description</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="Describe the grand prize (required when grand prize is enabled)..." 
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}

                  <FormField
                    control={form.control}
                    name="welcomeEmailTemplate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Welcome Email Template</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select email template (optional)" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="default">Default welcome template</SelectItem>
                            {emailTemplates?.map((template: any) => (
                              <SelectItem key={template.templateKey} value={template.templateKey}>
                                {template.emailTitle || template.templateKey}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <div className="text-sm text-gray-600 mt-1">
                          Choose which email template to use when users collect their first item in this collection
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="isDefault"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Default Collection</FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Set this as the default collection shown to all users
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="isSecret"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Secret Collection</FormLabel>
                          <div className="text-sm text-muted-foreground">
                            Hide collection from dashboard unless user has collected at least one item
                          </div>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setShowAddDialog(false);
                        resetForm();
                      }}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={addHuntMutation.isPending}
                    >
                      {addHuntMutation.isPending ? "Creating..." : "Create Collection"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search collections..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Hunts List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHunts.map((hunt: Hunt) => (
            <Card key={hunt.id} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Calendar className="h-5 w-5 text-blue-600" />
                      {hunt.name}
                    </CardTitle>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge variant={hunt.isActive ? "default" : "secondary"}>
                        {hunt.isActive ? (
                          <>
                            <Eye className="h-3 w-3 mr-1" />
                            Active
                          </>
                        ) : (
                          <>
                            <EyeOff className="h-3 w-3 mr-1" />
                            Inactive
                          </>
                        )}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(hunt)}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
                  {hunt.description}
                </p>
                
                <div className="space-y-2 text-xs text-gray-500">
                  {hunt.startDate && (
                    <div>
                      <span className="font-medium">Start:</span> {(() => {
                        const dateStr = typeof hunt.startDate === 'string' && hunt.startDate.includes('T') ? hunt.startDate.split('T')[0] : hunt.startDate;
                        const [year, month, day] = String(dateStr).split('-');
                        return new Date(parseInt(year), parseInt(month) - 1, parseInt(day)).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        });
                      })()}
                    </div>
                  )}
                  {hunt.endDate && (
                    <div>
                      <span className="font-medium">End:</span> {(() => {
                        const dateStr = typeof hunt.endDate === 'string' && hunt.endDate.includes('T') ? hunt.endDate.split('T')[0] : hunt.endDate;
                        const [year, month, day] = String(dateStr).split('-');
                        return new Date(parseInt(year), parseInt(month) - 1, parseInt(day)).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        });
                      })()} at 11:59 PM ET
                    </div>
                  )}
                  {!hunt.startDate && !hunt.endDate && (
                    <div>
                      <span className="font-medium text-green-600">Ongoing Collection</span>
                    </div>
                  )}
                  <div>
                    <span className="font-medium">Created:</span> {(() => {
                      try {
                        // Handle Firebase Timestamp objects
                        if (hunt.createdAt && typeof hunt.createdAt === 'object' && hunt.createdAt._seconds) {
                          const date = new Date(hunt.createdAt._seconds * 1000);
                          return date.toLocaleDateString('en-US', { 
                            timeZone: 'America/New_York',
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric'
                          });
                        }
                        // Handle regular date strings
                        return new Date(hunt.createdAt).toLocaleDateString('en-US', { 
                          timeZone: 'America/New_York',
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric'
                        });
                      } catch (error) {
                        return 'Date unavailable';
                      }
                    })()}
                  </div>
                  <div>
                    <span className="font-medium">Grand Prize:</span> 
                    <span className={hunt.hasGrandPrize ? "text-green-600" : "text-gray-400"}>
                      {hunt.hasGrandPrize ? " Enabled" : " Disabled"}
                    </span>
                  </div>
                  {hunt.hasGrandPrize && hunt.grandPrizeDescription && (
                    <div className="text-xs text-gray-600 dark:text-gray-400 italic line-clamp-1">
                      "{hunt.grandPrizeDescription}"
                    </div>
                  )}
                  <div>
                    <span className="font-medium">Default Collection:</span> 
                    <span className={hunt.isDefault ? "text-blue-600 font-medium" : "text-gray-400"}>
                      {hunt.isDefault ? " Yes" : " No"}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredHunts.length === 0 && !isLoading && (
          <div className="text-center py-12">
            <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              {searchTerm ? "No hunts found" : "No hunts created yet"}
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {searchTerm 
                ? "Try adjusting your search terms" 
                : "Create your first scavenger hunt to get started"
              }
            </p>
            {!searchTerm && (
              <Button onClick={() => setShowAddDialog(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Create Your First Hunt
              </Button>
            )}
          </div>
        )}

        {/* Edit Dialog */}
        <Dialog open={showEditDialog} onOpenChange={(open) => {
          setShowEditDialog(open);
          if (!open) {
            resetForm();
            setEditingHunt(null);
          }
        }}>
          <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Collection</DialogTitle>
              <DialogDescription>
                Update collection details and schedule.
              </DialogDescription>
            </DialogHeader>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Collection Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter collection name..." {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Enter collection description..." 
                          className="min-h-[120px] resize-y"
                          {...field} 
                        />
                      </FormControl>
                      <div className="text-sm text-gray-600 mt-1">
                        Add links using markdown format: [Link Text](https://example.com)
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-2">
                  <Label>Banner Image</Label>
                  <ImageUpload
                    onImageUploaded={(url, path) => {
                      setBannerImageUrl(url);
                      setBannerImagePath(path);
                    }}
                    onImageRemoved={() => {
                      setBannerImageUrl(null);
                      setBannerImagePath(null);
                    }}
                    currentImageUrl={bannerImageUrl}
                    currentImagePath={bannerImagePath}
                    folder="hunts"
                    maxSizeMB={5}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="startDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Date</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} value={field.value || ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="endDate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>End Date</FormLabel>
                        <FormControl>
                          <Input type="date" {...field} value={field.value || ""} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Active Collection</FormLabel>
                        <div className="text-sm text-muted-foreground">
                          Collection is available for participants
                        </div>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="showNameOnBanner"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Collection Name on Banner Image</FormLabel>
                        <div className="text-sm text-muted-foreground">
                          Show collection name and description overlay on banner images
                        </div>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="hasGrandPrize"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Grand Prize Enabled</FormLabel>
                        <div className="text-sm text-muted-foreground">
                          Enable grand prize raffle entries for collection completion
                        </div>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                {form.watch("hasGrandPrize") && (
                  <FormField
                    control={form.control}
                    name="grandPrizeDescription"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Grand Prize Description</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Describe the grand prize (required when grand prize is enabled)..." 
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}

                <FormField
                  control={form.control}
                  name="welcomeEmailTemplate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Welcome Email Template</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select email template (optional)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="default">Default welcome template</SelectItem>
                          {emailTemplates?.map((template: any) => (
                            <SelectItem key={template.templateKey} value={template.templateKey}>
                              {template.emailTitle || template.templateKey}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="text-sm text-gray-600 mt-1">
                        Choose which email template to use when users collect their first item in this collection
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isDefault"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Default Collection</FormLabel>
                        <div className="text-sm text-muted-foreground">
                          Set this as the default collection shown to all users
                        </div>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isSecret"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base">Secret Collection</FormLabel>
                        <div className="text-sm text-muted-foreground">
                          Hide collection from dashboard unless user has collected at least one item
                        </div>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowEditDialog(false);
                      setEditingHunt(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={editHuntMutation.isPending}
                  >
                    {editHuntMutation.isPending ? "Updating..." : "Update Collection"}
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}