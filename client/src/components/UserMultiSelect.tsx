import { useState, useMemo } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { User } from "@shared/schema";

interface UserMultiSelectProps {
  users: User[];
  selectedUserIds: number[];
  onSelectionChange: (userIds: number[]) => void;
  placeholder?: string;
  disabled?: boolean;
}

export default function UserMultiSelect({
  users,
  selectedUserIds,
  onSelectionChange,
  placeholder = "Select owners...",
  disabled = false,
}: UserMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  // Filter users based on search term
  const filteredUsers = useMemo(() => {
    if (!searchTerm) return users;
    return users.filter(user =>
      `${user.firstName} ${user.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.email.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [users, searchTerm]);

  // Get selected users for display
  const selectedUsers = users.filter(user => selectedUserIds.includes(user.id));

  const handleUserToggle = (userId: number) => {
    const newSelection = selectedUserIds.includes(userId)
      ? selectedUserIds.filter(id => id !== userId)
      : [...selectedUserIds, userId];
    onSelectionChange(newSelection);
  };

  const removeUser = (userId: number) => {
    onSelectionChange(selectedUserIds.filter(id => id !== userId));
  };

  return (
    <div className="space-y-2">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className={cn(
              "w-full justify-between text-left font-normal",
              selectedUsers.length === 0 && "text-muted-foreground"
            )}
            disabled={disabled}
          >
            {selectedUsers.length === 0 ? (
              placeholder
            ) : (
              `${selectedUsers.length} owner${selectedUsers.length === 1 ? '' : 's'} selected`
            )}
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-full p-0" align="start">
          <div className="p-3 border-b">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search users..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
          <div className="max-h-60 overflow-y-auto">
            {filteredUsers.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground text-center">
                No users found
              </div>
            ) : (
              filteredUsers.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center space-x-3 p-3 hover:bg-accent cursor-pointer"
                  onClick={() => handleUserToggle(user.id)}
                >
                  <div className={cn(
                    "h-4 w-4 border rounded flex items-center justify-center",
                    selectedUserIds.includes(user.id) 
                      ? "bg-primary border-primary text-primary-foreground" 
                      : "border-muted-foreground"
                  )}>
                    {selectedUserIds.includes(user.id) && (
                      <Check className="h-3 w-3" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium">
                      {user.firstName} {user.lastName}
                    </div>
                    <div className="text-sm text-muted-foreground truncate">
                      {user.email}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>

      {/* Selected users badges */}
      {selectedUsers.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedUsers.map((user) => (
            <Badge key={user.id} variant="secondary" className="px-2 py-1">
              {user.firstName} {user.lastName}
              <button
                onClick={() => removeUser(user.id)}
                className="ml-2 hover:bg-secondary/80 rounded-full p-0.5"
                type="button"
              >
                <X className="h-3 w-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}