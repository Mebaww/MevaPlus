"use client";

import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { MoreVertical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type {
  TeamMember,
  TeamRole,
  UpdateTeamMemberRequest,
} from "@/types/api-contracts";

interface EmployeesCardProps {
  member: TeamMember;
  handleEditEmployee?: (id: number, data: UpdateTeamMemberRequest) => void;
  handleRemoveEmployee?: (id: number) => void;
  /** Role of the current logged-in user. */
  userRole: string;
  /** ID of the current logged-in user. */
  currentUserId?: string;
}

// Utility to get initials for avatar
const getInitials = (name = "") => {
  const parts = name.trim().split(" ");
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

// Assign colors based on ID
const getColorForId = (id: number | string = "") => {
  const colors = ["#03513e", "#F0B949", "#8A2BE2", "#32CD32", "#FF4500"];
  const hash = id
    .toString()
    .split("")
    .reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[hash % colors.length];
};

export default function EmployeesCard({
  member,
  handleEditEmployee,
  handleRemoveEmployee,
  userRole,
  currentUserId,
}: EmployeesCardProps) {
  const initials = getInitials(member.name || member.email);
  const avatarColor = getColorForId(member.id);

  const [openEdit, setOpenEdit] = useState(false);
  const [openDelete, setOpenDelete] = useState(false);
  const [formData, setFormData] = useState<Required<UpdateTeamMemberRequest>>({
    name: member.name || "",
    email: member.email || "",
    phone: member.personalPhone || "",
    role: (member.role as TeamRole) || "waiter",
  });

  const handleSave = () => {
    handleEditEmployee?.(member.id, formData);
    setOpenEdit(false);
  };

  const handleConfirmDelete = () => {
    handleRemoveEmployee?.(member.id);
  };

  // Determine available roles based on current user
  const roleOptions: TeamRole[] = ["waiter", "cashier", "kitchen"];
  if (userRole === "owner") roleOptions.push("manager"); // owner can assign manager
  // Manager cannot assign manager

  return (
    <div className="p-4 bg-card border rounded-lg shadow-sm transition">
      {/* Avatar and Name */}
      <div className="flex items-center gap-4 mb-4">
        <div
          className="w-12 h-12 rounded-full flex items-center justify-center text-white font-semibold text-lg"
          style={{ backgroundColor: avatarColor }}
        >
          {initials}
        </div>
        <h3 className="text-lg font-semibold text-card-foreground">
          {formData.name || "No Name"}
        </h3>
      </div>

      {/* Info Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-sm text-muted-foreground">
        <div>
          <span className="block font-medium text-muted-foreground mb-1">
            Email
          </span>
          <span className="break-words">{formData.email || "—"}</span>
        </div>
        <div>
          <span className="block font-medium text-muted-foreground mb-1">
            Phone
          </span>
          <span>{formData.phone || "—"}</span>
        </div>
        <div>
          <span className="block font-medium text-muted-foreground mb-1">
            Role
          </span>
          <Badge className="uppercase">{formData.role || "—"}</Badge>
        </div>

        {/* Actions Dropdown: Hide if current user */}
        {member.id !== Number(currentUserId) && (
          <div className="flex items-center justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:bg-sidebar-accent"
                >
                  <MoreVertical className="w-5 h-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setOpenEdit(true)}>
                  Edit
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setOpenDelete(true)}
                  variant="destructive"
                >
                  Remove
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {/* Edit Dialog */}
      <Dialog open={openEdit} onOpenChange={setOpenEdit}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Employee</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid gap-2">
              <Label>Name</Label>
              <Input
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label>Email</Label>
              <Input type="email" value={formData.email} disabled />
            </div>
            <div className="grid gap-2">
              <Label>Phone</Label>
              <Input
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
              />
            </div>
            <div className="grid gap-2">
              <Label>Role</Label>
              <Select
                value={formData.role}
                onValueChange={(value) =>
                  setFormData({ ...formData, role: value as TeamRole })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {roleOptions.map((role) => (
                    <SelectItem key={role} value={role}>
                      {role.charAt(0).toUpperCase() + role.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleSave} className="flex w-full">
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <AlertDialog open={openDelete} onOpenChange={setOpenDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Employee</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove <strong>{formData.name}</strong>?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              variant="destructive"
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
