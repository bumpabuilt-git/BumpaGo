import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Plus, User, Edit, Trash2, Search, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient } from "@/lib/queryClient";
import { generateRewardCode } from "@/lib/utils";
import AdminRoute from "@/components/AdminRoute";
import Layout from "@/components/Layout";

// User interface based on schema
interface User {
  id: number;
  firebaseUid: string;
  firstName: string;
  lastName: string;
  email: string;
  zipcode: string;
  roles: string[];
  status: string;
  createdAt: Date;
  uniqueItemsCollected: number;
  lastCollected: string | null;
}

interface UserFormData {
  firstName: string;
  lastName: string;
  email: string;
  zipcode: string;
  roles: string[];
  status: string;
}

export default function ManageUsers() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [generatedPassword, setGeneratedPassword] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [formData, setFormData] = useState<UserFormData>({
    firstName: "",
    lastName: "",
    email: "",
    zipcode: "",
    roles: [],
    status: "active",
  });

  // Fetch all users
  const { data: users, isLoading } = useQuery({
    queryKey: ["/api/admin/users"],
    queryFn: async () => {
      const response = await fetch("/api/admin/users", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("Failed to fetch users");
      return response.json();
    },
  });

  // Update user mutation
  const updateUserMutation = useMutation({
    mutationFn: async (data: { userId: number; updates: Partial<User> }) => {
      console.log("=== CLIENT UPDATE DEBUG ===");
      console.log("Updating user with data:", data);
      
      const response = await fetch(`/api/admin/users/${data.userId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data.updates),
      });

      console.log("Response status:", response.status);
      console.log("Response ok:", response.ok);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.log("Error response:", errorText);
        throw new Error(`Failed to update user: ${errorText}`);
      }
      
      const result = await response.json();
      console.log("Update result:", result);
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setShowEditDialog(false);
      setSelectedUser(null);
      toast({
        title: "Success",
        description: "User updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update user",
        variant: "destructive",
      });
    },
  });

  // Generate a secure password
  const generatePassword = (): string => {
    const length = 12;
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let password = "";
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return password;
  };

  // Add user mutation
  const addUserMutation = useMutation({
    mutationFn: async (userData: UserFormData) => {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(userData),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to add user: ${errorText}`);
      }
      
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        return response.json();
      } else {
        const text = await response.text();
        console.error("Non-JSON response:", text);
        throw new Error("Server returned non-JSON response");
      }
    },
    onSuccess: async () => {
      // After successful database creation, sign out the new user to prevent auto-login
      const { auth } = await import('@/lib/firebase');
      try {
        await auth.signOut();
        console.log("Signed out newly created user to prevent auto-login");
      } catch (error) {
        console.warn("Failed to sign out new user:", error);
      }
      
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setShowAddDialog(false);
      toast({
        title: "Success",
        description: "User added successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add user",
        variant: "destructive",
      });
    },
  });

  // Delete user mutation
  const deleteUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Failed to delete user: ${errorText}`);
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setShowDeleteDialog(false);
      setSelectedUser(null);
      toast({
        title: "Success",
        description: "User deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete user",
        variant: "destructive",
      });
    },
  });

  const openEditDialog = (user: User) => {
    setSelectedUser(user);
    setIsEditing(true);
    setFormData({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      zipcode: user.zipcode,
      roles: user.roles || [],
      status: user.status,
    });
    setShowEditDialog(true);
  };

  const openAddDialog = () => {
    setSelectedUser(null);
    setIsEditing(false);
    setFormData({
      firstName: "",
      lastName: "",
      email: "",
      zipcode: "",
      roles: [],
      status: "active",
    });
    setShowAddDialog(true);
  };

  const openDeleteDialog = (user: User) => {
    setSelectedUser(user);
    setShowDeleteDialog(true);
  };

  const handleDeleteUser = () => {
    if (selectedUser) {
      deleteUserMutation.mutate(selectedUser.id);
    }
  };

  const handleSubmit = async () => {
    if (isEditing && selectedUser) {
      const updates = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        zipcode: formData.zipcode,
        roles: formData.roles,
        status: formData.status,
      };
      updateUserMutation.mutate({ userId: selectedUser.id, updates });
    } else {
      // Adding new user - create Firebase user first
      try {
        const password = generatePassword();
        setGeneratedPassword(password);
        
        // Import Firebase auth functions
        const { createUserWithEmailAndPassword } = await import('firebase/auth');
        const { auth } = await import('@/lib/firebase');
        
        // Store current admin user info
        const currentUser = auth.currentUser;
        
        // Create Firebase user
        const userCredential = await createUserWithEmailAndPassword(auth, formData.email, password);
        const firebaseUser = userCredential.user;
        
        // Important: Sign out the new user and restore admin session
        // We'll do this after creating the database record
        
        // Create user in our database with the Firebase UID
        const userData = {
          ...formData,
          firebaseUid: firebaseUser.uid
        };
        
        // Show password dialog first
        setShowPasswordDialog(true);
        
        // Create the database record
        addUserMutation.mutate(userData);
        
      } catch (error: any) {
        toast({
          title: "Error",
          description: error.message || "Failed to create Firebase user",
          variant: "destructive",
        });
      }
    }
  };

  const handleRoleChange = (role: string, checked: boolean) => {
    setFormData(prev => ({
      ...prev,
      roles: checked 
        ? [...prev.roles, role]
        : prev.roles.filter(r => r !== role)
    }));
  };

  const getRoleBadgeVariant = (role: string) => {
    switch (role) {
      case 'admin': return 'destructive';
      case 'moderator': return 'default';
      case 'participant': return 'secondary';
      default: return 'outline';
    }
  };

  // Filter users based on search term
  const filteredUsers = users?.filter((user: User) => {
    const term = searchTerm.toLowerCase();
    
    return (
      user.firstName.toLowerCase().includes(term) ||
      user.lastName.toLowerCase().includes(term) ||
      user.email.toLowerCase().includes(term) ||
      user.zipcode.toLowerCase().includes(term) ||
      user.roles.some(role => role.toLowerCase().includes(term)) ||
      user.status.toLowerCase().includes(term)
    );
  }) || [];

  // CSV Export functionality
  const exportUsersToCSV = () => {
    if (!users || users.length === 0) {
      toast({
        title: "No Data",
        description: "No users available to export",
        variant: "destructive",
      });
      return;
    }

    // Create CSV content with headers
    const csvHeaders = "Email Address,Unique Items Collected,Last Collected";
    const csvRows = users.map((user: User) => 
      `"${user.email}",${user.uniqueItemsCollected || 0},"${user.lastCollected || ''}"`
    );
    const csvContent = [csvHeaders, ...csvRows].join('\n');

    // Create and download file
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `users-data-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    toast({
      title: "Export Complete",
      description: `Exported ${users.length} users with collection data to CSV`,
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading users...</p>
        </div>
      </div>
    );
  }

  return (
    <AdminRoute>
      <Layout>
        <div className="p-6 max-w-7xl mx-auto">
          {/* Navigation Header */}
          <div className="flex items-center justify-between mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation('/admin')}
              className="text-navy hover:bg-navy/10"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={exportUsersToCSV}
                className="flex items-center gap-2"
                disabled={!users || users.length === 0}
              >
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
              
              <Button onClick={openAddDialog} className="flex items-center gap-2 bg-navy hover:bg-navy/90">
                <Plus className="h-4 w-4" />
                Add User
              </Button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search users by name, email, ZIP code, role, or status..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

        {/* Users Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredUsers.map((user: User) => (
            <Card key={user.id} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <User className="h-5 w-5 text-blue-600" />
                    <CardTitle className="text-lg">
                      {user.firstName} {user.lastName}
                    </CardTitle>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditDialog(user)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openDeleteDialog(user)}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {user.email}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  ZIP: {user.zipcode}
                </p>
                <div className="mt-2">
                  <div className="flex flex-wrap gap-1">
                    {user.roles.map((role, index) => (
                      <span
                        key={index}
                        className="px-2 py-1 text-xs bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-100 rounded"
                      >
                        {role}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="mt-2">
                  <span className={`px-2 py-1 text-xs rounded ${
                    user.status === 'active' 
                      ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-100'
                      : 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-100'
                  }`}>
                    {user.status}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {filteredUsers.length === 0 && !isLoading && (
          <div className="text-center py-12">
            <User className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              {searchTerm ? "No users found" : "No users yet"}
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              {searchTerm 
                ? "Try adjusting your search terms"
                : "Create your first user to get started"
              }
            </p>
            {!searchTerm && (
              <Button onClick={openAddDialog}>
                <Plus className="h-4 w-4 mr-2" />
                Add First User
              </Button>
            )}
          </div>
        )}

        {/* Edit User Dialog */}
        <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit User</DialogTitle>
              <DialogDescription>
                Update user details and permissions
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-firstName">First Name *</Label>
                  <Input
                    id="edit-firstName"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder="Enter first name"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-lastName">Last Name *</Label>
                  <Input
                    id="edit-lastName"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    placeholder="Enter last name"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="edit-email">Email *</Label>
                  <Input
                    id="edit-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="Enter email address"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-zipcode">ZIP Code *</Label>
                  <Input
                    id="edit-zipcode"
                    value={formData.zipcode}
                    onChange={(e) => setFormData({ ...formData, zipcode: e.target.value })}
                    placeholder="Enter ZIP code"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-status">Status *</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-3">
                <Label>Roles *</Label>
                <div className="space-y-2">
                  {['participant', 'moderator', 'admin'].map(role => (
                    <div key={role} className="flex items-center space-x-2">
                      <Checkbox
                        id={`edit-${role}`}
                        checked={formData.roles.includes(role)}
                        onCheckedChange={(checked) => handleRoleChange(role, checked as boolean)}
                      />
                      <Label htmlFor={`edit-${role}`} className="capitalize cursor-pointer">
                        {role}
                      </Label>
                      <Badge variant={getRoleBadgeVariant(role)} className="text-xs ml-1">
                        {role === 'admin' ? 'Full Access' : role === 'moderator' ? 'Content Review' : 'Basic Access'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowEditDialog(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={updateUserMutation.isPending}
                >
                  {updateUserMutation.isPending ? "Updating..." : "Update User"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Add User Dialog */}
        <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New User</DialogTitle>
              <DialogDescription>
                Create a new user account with initial password
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="add-firstName">First Name *</Label>
                  <Input
                    id="add-firstName"
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    placeholder="Enter first name"
                  />
                </div>
                <div>
                  <Label htmlFor="add-lastName">Last Name *</Label>
                  <Input
                    id="add-lastName"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    placeholder="Enter last name"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="add-email">Email *</Label>
                  <Input
                    id="add-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="Enter email address"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="add-zipcode">ZIP Code *</Label>
                  <Input
                    id="add-zipcode"
                    value={formData.zipcode}
                    onChange={(e) => setFormData({ ...formData, zipcode: e.target.value })}
                    placeholder="Enter ZIP code"
                  />
                </div>
                <div>
                  <Label htmlFor="add-status">Status *</Label>
                  <Select value={formData.status} onValueChange={(value) => setFormData({ ...formData, status: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-3">
                <Label>Roles *</Label>
                <div className="space-y-2">
                  {['participant', 'moderator', 'admin'].map(role => (
                    <div key={role} className="flex items-center space-x-2">
                      <Checkbox
                        id={`add-${role}`}
                        checked={formData.roles.includes(role)}
                        onCheckedChange={(checked) => handleRoleChange(role, checked as boolean)}
                      />
                      <Label htmlFor={`add-${role}`} className="capitalize cursor-pointer">
                        {role}
                      </Label>
                      <Badge variant={getRoleBadgeVariant(role)} className="text-xs ml-1">
                        {role === 'admin' ? 'Full Access' : role === 'moderator' ? 'Content Review' : 'Basic Access'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={handleSubmit}
                  disabled={addUserMutation.isPending}
                >
                  {addUserMutation.isPending ? "Creating..." : "Add User"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Password Display Dialog */}
        <Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>User Created Successfully</DialogTitle>
              <DialogDescription>
                Please save this temporary password and share it with the user
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="p-4 bg-gray-100 dark:bg-gray-800 rounded-lg">
                <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Temporary Password:
                </Label>
                <div className="mt-2 p-3 bg-white dark:bg-gray-900 border rounded font-mono text-lg break-all select-all">
                  {generatedPassword}
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                  Click the password above to select and copy it
                </p>
              </div>
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3">
                <p className="text-sm text-yellow-800 dark:text-yellow-200">
                  <strong>Important:</strong> This password will only be shown once. 
                  Make sure to save it securely and share it with the user through a secure channel.
                </p>
              </div>
              <div className="flex justify-end">
                <Button onClick={() => setShowPasswordDialog(false)}>
                  I've Saved the Password
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Delete User Confirmation Dialog */}
        <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete User</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this user? This action will permanently remove the user from both the database and Firebase Auth and cannot be undone.
              </DialogDescription>
            </DialogHeader>
            {selectedUser && (
              <div className="py-4">
                <p className="text-sm font-medium">User to be deleted:</p>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {selectedUser.firstName} {selectedUser.lastName} ({selectedUser.email})
                </p>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowDeleteDialog(false)}
                disabled={deleteUserMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDeleteUser}
                disabled={deleteUserMutation.isPending}
              >
                {deleteUserMutation.isPending ? "Deleting..." : "Delete User"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </Layout>
    </AdminRoute>
  );
}