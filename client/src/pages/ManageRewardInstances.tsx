import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, QrCode, Download, Upload, Trash2, Copy, CheckCircle, XCircle, Clock } from "lucide-react";
import AdminRoute from "@/components/AdminRoute";
import Layout from "@/components/Layout";
import { queryClient, apiRequest } from "@/lib/queryClient";

interface RewardInstance {
  id: number;
  itemId: number;
  rewardTypeId: number;
  qrCode: string;
  status: string;
  claimedBy?: number;
  claimedAt?: string;
  redeemedBy?: string;
  redeemedAt?: string;
  createdAt: string;
  item?: {
    name: string;
    huntId: number;
  };
  rewardType?: {
    name: string;
    rewardType: string;
    rewardValue: string;
  };
}

interface Item {
  id: number;
  name: string;
  huntId: number;
}

interface RewardType {
  id: number;
  name: string;
  rewardType: string;
  rewardValue: string;
}

export default function ManageRewardInstances() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterItem, setFilterItem] = useState("all");
  const [formData, setFormData] = useState({
    itemId: "",
    rewardTypeId: "",
    quantity: "10"
  });

  // Fetch reward instances
  const { data: instances = [], isLoading: instancesLoading } = useQuery({
    queryKey: ["/api/admin/reward-instances"],
    queryFn: async () => {
      const response = await fetch("/api/admin/reward-instances");
      if (!response.ok) throw new Error("Failed to fetch reward instances");
      return response.json();
    }
  });

  // Fetch items for selection
  const { data: items = [] } = useQuery({
    queryKey: ["/api/items"],
    queryFn: async () => {
      const response = await fetch("/api/items");
      if (!response.ok) throw new Error("Failed to fetch items");
      return response.json();
    }
  });

  // Fetch reward types for selection
  const { data: rewardTypes = [] } = useQuery({
    queryKey: ["/api/admin/reward-types"],
    queryFn: async () => {
      const response = await fetch("/api/admin/reward-types");
      if (!response.ok) throw new Error("Failed to fetch reward types");
      return response.json();
    }
  });

  const handleBulkGenerate = async () => {
    if (!formData.itemId || !formData.rewardTypeId || !formData.quantity) {
      toast({
        title: "Error",
        description: "Please fill in all fields",
        variant: "destructive"
      });
      return;
    }

    try {
      await apiRequest("/api/admin/reward-instances/bulk", "POST", {
        itemId: parseInt(formData.itemId),
        rewardTypeId: parseInt(formData.rewardTypeId),
        quantity: parseInt(formData.quantity)
      });

      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-instances"] });
      setShowBulkDialog(false);
      setFormData({ itemId: "", rewardTypeId: "", quantity: "10" });
      
      toast({
        title: "Success",
        description: `Generated ${formData.quantity} reward instances with QR codes`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to generate reward instances",
        variant: "destructive"
      });
    }
  };

  const handleDeleteInstance = async (id: number) => {
    if (!confirm("Are you sure you want to delete this reward instance?")) return;

    try {
      await apiRequest(`/api/admin/reward-instances/${id}`, "DELETE");

      queryClient.invalidateQueries({ queryKey: ["/api/admin/reward-instances"] });
      
      toast({
        title: "Success",
        description: "Reward instance deleted successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete reward instance",
        variant: "destructive"
      });
    }
  };

  const handleCopyQRCode = (qrCode: string) => {
    navigator.clipboard.writeText(qrCode);
    toast({
      title: "Copied",
      description: "QR code copied to clipboard"
    });
  };

  const handleExportQRCodes = async () => {
    try {
      const response = await fetch("/api/admin/reward-instances/export-qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          status: filterStatus === "all" ? undefined : filterStatus,
          itemId: filterItem === "all" ? undefined : parseInt(filterItem)
        })
      });
      
      if (!response.ok) throw new Error("Failed to export QR codes");
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'qr-codes.zip';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Success",
        description: "QR codes exported successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to export QR codes",
        variant: "destructive"
      });
    }
  };

  // Filter instances based on status and item
  const filteredInstances = instances.filter((instance: RewardInstance) => {
    const statusMatch = filterStatus === "all" || instance.status === filterStatus;
    const itemMatch = filterItem === "all" || instance.itemId === parseInt(filterItem);
    return statusMatch && itemMatch;
  });

  const getStatusBadge = (instance: RewardInstance) => {
    if (instance.redeemedBy) {
      return <Badge className="bg-green-100 text-green-800">Redeemed</Badge>;
    }
    if (instance.claimedBy) {
      return <Badge className="bg-blue-100 text-blue-800">Claimed</Badge>;
    }
    if (instance.status === "active") {
      return <Badge className="bg-gray-100 text-gray-800">Available</Badge>;
    }
    return <Badge variant="secondary">{instance.status}</Badge>;
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "-";
    return new Date(dateString).toLocaleDateString();
  };

  const stats = {
    total: instances.length,
    available: instances.filter((i: RewardInstance) => i.status === "active" && !i.claimedBy).length,
    claimed: instances.filter((i: RewardInstance) => i.claimedBy && !i.redeemedBy).length,
    redeemed: instances.filter((i: RewardInstance) => i.redeemedBy).length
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
                  <QrCode className="h-8 w-8 text-indigo-600" />
                  Reward Instances
                </h1>
                <p className="text-gray-600 mt-1">
                  Manage individual reward instances and QR codes
                </p>
              </div>
              
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleExportQRCodes} data-testid="button-export-qr">
                  <Download className="h-4 w-4 mr-2" />
                  Export QR Codes
                </Button>
                
                <Dialog open={showBulkDialog} onOpenChange={setShowBulkDialog}>
                  <DialogTrigger asChild>
                    <Button className="bg-indigo-600 hover:bg-indigo-700" data-testid="button-bulk-generate">
                      <Plus className="h-4 w-4 mr-2" />
                      Bulk Generate
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-md">
                    <DialogHeader>
                      <DialogTitle>Bulk Generate Reward Instances</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="itemId">Item</Label>
                        <Select value={formData.itemId} onValueChange={(value) => setFormData(prev => ({ ...prev, itemId: value }))}>
                          <SelectTrigger data-testid="select-item">
                            <SelectValue placeholder="Select item" />
                          </SelectTrigger>
                          <SelectContent>
                            {items.map((item: Item) => (
                              <SelectItem key={item.id} value={item.id.toString()}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div>
                        <Label htmlFor="rewardTypeId">Reward Type</Label>
                        <Select value={formData.rewardTypeId} onValueChange={(value) => setFormData(prev => ({ ...prev, rewardTypeId: value }))}>
                          <SelectTrigger data-testid="select-reward-type">
                            <SelectValue placeholder="Select reward type" />
                          </SelectTrigger>
                          <SelectContent>
                            {rewardTypes.map((type: RewardType) => (
                              <SelectItem key={type.id} value={type.id.toString()}>
                                {type.name} - {type.rewardValue}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div>
                        <Label htmlFor="quantity">Quantity</Label>
                        <Input
                          id="quantity"
                          type="number"
                          value={formData.quantity}
                          onChange={(e) => setFormData(prev => ({ ...prev, quantity: e.target.value }))}
                          min="1"
                          max="1000"
                          data-testid="input-quantity"
                        />
                      </div>
                      
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={() => setShowBulkDialog(false)}>
                          Cancel
                        </Button>
                        <Button onClick={handleBulkGenerate} data-testid="button-submit-bulk">
                          Generate
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Instances</p>
                    <p className="text-2xl font-bold" data-testid="text-total-instances">{stats.total}</p>
                  </div>
                  <QrCode className="h-8 w-8 text-indigo-600" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Available</p>
                    <p className="text-2xl font-bold text-green-600" data-testid="text-available-instances">{stats.available}</p>
                  </div>
                  <CheckCircle className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Claimed</p>
                    <p className="text-2xl font-bold text-blue-600" data-testid="text-claimed-instances">{stats.claimed}</p>
                  </div>
                  <Clock className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Redeemed</p>
                    <p className="text-2xl font-bold text-gray-600" data-testid="text-redeemed-instances">{stats.redeemed}</p>
                  </div>
                  <XCircle className="h-8 w-8 text-gray-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Filters */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Filters</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <div className="flex-1">
                  <Label htmlFor="filterStatus">Status</Label>
                  <Select value={filterStatus} onValueChange={setFilterStatus}>
                    <SelectTrigger data-testid="filter-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="active">Available</SelectItem>
                      <SelectItem value="claimed">Claimed</SelectItem>
                      <SelectItem value="redeemed">Redeemed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex-1">
                  <Label htmlFor="filterItem">Item</Label>
                  <Select value={filterItem} onValueChange={setFilterItem}>
                    <SelectTrigger data-testid="filter-item">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Items</SelectItem>
                      {items.map((item: Item) => (
                        <SelectItem key={item.id} value={item.id.toString()}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Instances Table */}
          <Card>
            <CardHeader>
              <CardTitle>Reward Instances ({filteredInstances.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {instancesLoading ? (
                <div className="text-center py-8">Loading reward instances...</div>
              ) : filteredInstances.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  No reward instances found. Generate some instances to get started.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>QR Code</TableHead>
                      <TableHead>Item</TableHead>
                      <TableHead>Reward Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Claimed</TableHead>
                      <TableHead>Redeemed</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredInstances.map((instance: RewardInstance) => (
                      <TableRow key={instance.id} data-testid={`row-instance-${instance.id}`}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <code className="text-sm bg-gray-100 px-2 py-1 rounded" data-testid={`text-qr-code-${instance.id}`}>
                              {instance.qrCode}
                            </code>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCopyQRCode(instance.qrCode)}
                              data-testid={`button-copy-${instance.id}`}
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                        <TableCell data-testid={`text-item-${instance.id}`}>
                          {instance.item?.name || `Item ${instance.itemId}`}
                        </TableCell>
                        <TableCell data-testid={`text-reward-type-${instance.id}`}>
                          <div>
                            <p className="font-medium">{instance.rewardType?.name || `Type ${instance.rewardTypeId}`}</p>
                            <p className="text-sm text-gray-500">{instance.rewardType?.rewardValue}</p>
                          </div>
                        </TableCell>
                        <TableCell>
                          {getStatusBadge(instance)}
                        </TableCell>
                        <TableCell data-testid={`text-claimed-${instance.id}`}>
                          {instance.claimedBy ? formatDate(instance.claimedAt) : "-"}
                        </TableCell>
                        <TableCell data-testid={`text-redeemed-${instance.id}`}>
                          {instance.redeemedBy ? formatDate(instance.redeemedAt) : "-"}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteInstance(instance.id)}
                            className="text-red-600 hover:text-red-700"
                            disabled={!!instance.claimedBy}
                            data-testid={`button-delete-${instance.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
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