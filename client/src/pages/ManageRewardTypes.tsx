import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, Tag, Edit, Trash2, Calendar, Gift } from "lucide-react";
import AdminRoute from "@/components/AdminRoute";
import Layout from "@/components/Layout";
import { queryClient, apiRequest } from "@/lib/queryClient";

interface RewardType {
  id: number;
  name: string;
  description: string;
  rewardType: string;
  rewardValue: string;
  expiresAt?: string;
  isActive: boolean;
  createdAt: string;
}

export default function ManageRewardTypes() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingRewardType, setEditingRewardType] = useState<RewardType | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    rewardType: "coupon",
    rewardValue: "",
    expiresAt: "",
    isActive: true
  });

  // Fetch reward types
  const { data: rewardTypes = [], isLoading } = useQuery({
    queryKey: ["/api/admin/reward-types"],
    queryFn: async () => {
      const response = await fetch("/api/admin/reward-types");
      if (!response.ok) throw new Error("Failed to fetch reward types");
      return response.json();
    }
  });

  const handleCreateRewardType = async () => {
    try {
      await apiRequest("/api/admin/reward-types", "POST", formData);

      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-types"] });
      setShowCreateDialog(false);
      setFormData({
        name: "",
        description: "",
        rewardType: "coupon",
        rewardValue: "",
        expiresAt: "",
        isActive: true
      });
      
      toast({
        title: "Success",
        description: "Reward type created successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create reward type",
        variant: "destructive"
      });
    }
  };

  const handleUpdateRewardType = async (id: number, updates: Partial<RewardType>) => {
    try {
      await apiRequest(`/api/admin/reward-types/${id}`, "PUT", updates);

      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-types"] });
      setEditingRewardType(null);
      
      toast({
        title: "Success",
        description: "Reward type updated successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update reward type",
        variant: "destructive"
      });
    }
  };

  const handleDeleteRewardType = async (id: number) => {
    if (!confirm("Are you sure you want to delete this reward type?")) return;

    try {
      await apiRequest(`/api/admin/reward-types/${id}`, "DELETE");

      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-types"] });
      
      toast({
        title: "Success",
        description: "Reward type deleted successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete reward type",
        variant: "destructive"
      });
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return "Never";
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <AdminRoute>
      <Layout>
        <div className="p-6 max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/admin")}
              className="text-navy hover:bg-navy/10 mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Admin
            </Button>
            
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
                  <Tag className="h-8 w-8 text-purple-600" />
                  Reward Types
                </h1>
                <p className="text-gray-600 mt-1">
                  Manage reward templates for multi-QR collections
                </p>
              </div>
              
              <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
                <DialogTrigger asChild>
                  <Button className="bg-purple-600 hover:bg-purple-700" data-testid="button-create-reward-type">
                    <Plus className="h-4 w-4 mr-2" />
                    Create Reward Type
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Create New Reward Type</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="name">Name</Label>
                      <Input
                        id="name"
                        value={formData.name}
                        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="e.g., 10% Off Coupon"
                        data-testid="input-reward-name"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        value={formData.description}
                        onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                        placeholder="Describe this reward type..."
                        data-testid="input-reward-description"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="rewardType">Reward Type</Label>
                      <Select value={formData.rewardType} onValueChange={(value) => setFormData(prev => ({ ...prev, rewardType: value }))}>
                        <SelectTrigger data-testid="select-reward-type">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="coupon">Coupon Code</SelectItem>
                          <SelectItem value="discount">Discount Percentage</SelectItem>
                          <SelectItem value="prize">Physical Prize</SelectItem>
                          <SelectItem value="points">Loyalty Points</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div>
                      <Label htmlFor="rewardValue">Reward Value</Label>
                      <Input
                        id="rewardValue"
                        value={formData.rewardValue}
                        onChange={(e) => setFormData(prev => ({ ...prev, rewardValue: e.target.value }))}
                        placeholder="e.g., SAVE10, 15%, Prize Name"
                        data-testid="input-reward-value"
                      />
                    </div>
                    
                    <div>
                      <Label htmlFor="expiresAt">Expiration Date (Optional)</Label>
                      <Input
                        id="expiresAt"
                        type="date"
                        value={formData.expiresAt}
                        onChange={(e) => setFormData(prev => ({ ...prev, expiresAt: e.target.value }))}
                        data-testid="input-expiry-date"
                      />
                    </div>
                    
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                        Cancel
                      </Button>
                      <Button onClick={handleCreateRewardType} data-testid="button-submit-reward-type">
                        Create
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Types</p>
                    <p className="text-2xl font-bold" data-testid="text-total-types">{rewardTypes.length}</p>
                  </div>
                  <Tag className="h-8 w-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Active Types</p>
                    <p className="text-2xl font-bold" data-testid="text-active-types">
                      {rewardTypes.filter((type: RewardType) => type.isActive).length}
                    </p>
                  </div>
                  <Gift className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Expiring Soon</p>
                    <p className="text-2xl font-bold" data-testid="text-expiring-types">
                      {rewardTypes.filter((type: RewardType) => {
                        if (!type.expiresAt) return false;
                        const expiryDate = new Date(type.expiresAt);
                        const oneWeekFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
                        return expiryDate <= oneWeekFromNow;
                      }).length}
                    </p>
                  </div>
                  <Calendar className="h-8 w-8 text-orange-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Reward Types Table */}
          <Card>
            <CardHeader>
              <CardTitle>Reward Types</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8">Loading reward types...</div>
              ) : rewardTypes.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No reward types found. Create your first reward type to get started.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Value</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Expires</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rewardTypes.map((type: RewardType) => (
                      <TableRow key={type.id} data-testid={`row-reward-type-${type.id}`}>
                        <TableCell>
                          <div>
                            <p className="font-medium" data-testid={`text-reward-name-${type.id}`}>{type.name}</p>
                            <p className="text-sm text-gray-500">{type.description}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {type.rewardType}
                          </Badge>
                        </TableCell>
                        <TableCell data-testid={`text-reward-value-${type.id}`}>{type.rewardValue}</TableCell>
                        <TableCell>
                          <Badge variant={type.isActive ? "default" : "secondary"}>
                            {type.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell data-testid={`text-expiry-${type.id}`}>{formatDate(type.expiresAt || "")}</TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingRewardType(type)}
                              data-testid={`button-edit-${type.id}`}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDeleteRewardType(type.id)}
                              className="text-red-600 hover:text-red-700"
                              data-testid={`button-delete-${type.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </Layout>
    </AdminRoute>
  );
}