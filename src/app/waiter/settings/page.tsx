"use client";

import React, { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Settings, Loader2 } from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import ResponsiveLayout from "@/components/layouts/ResponsiveLayout";
import TopBar from "@/components/shared/topbar";
import { AvatarInitials } from "@/components/shared/avatar-initials";
import { toast } from "react-hot-toast";
import { Label } from "@/components/ui/label";
import {
  ChangePasswordDialog,
  type ChangePasswordFormData,
} from "@/components/shared/fields/changePassword";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { logout } from "@/lib/logout";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { api, getApiErrorMessage } from "@/lib/api-client";
import type {
  ChangePasswordRequest,
  UpdateUserSettingsRequest,
  UpdateUserSettingsResponse,
  UserInfoResponse,
} from "@/types/api-contracts";

interface UserProfile {
  id?: number;
  name?: string | null;
  email?: string | null;
  role?: string;
}

interface UserSettingsData {
  theme?: string;
  preferredLanguage?: string;
  notificationsEnabled?: boolean;
  user?: UserProfile;
}

export default function ProfilePage() {
  const router = useRouter();
  const { update } = useSession();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettingsData | null>(null);
  const [changedFields, setChangedFields] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);
  const [changingPassword, setChangingPassword] = useState<boolean>(false);

  // Fetch user + settings
  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await api.get<UserInfoResponse>("/api/user/info");
        setSettings(data);
        setUser(data.user || null);
      } catch (err) {
        toast.error(getApiErrorMessage(err, "Failed to load user profile."));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleChange = (field: string, value: unknown) => {
    setChangedFields((prev) => ({ ...prev, [field]: value }));
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  // Save Preferences
  const handleSaveSettings = async () => {
    if (!Object.keys(changedFields).length) return;
    setSavingSettings(true);
    try {
      await api.patch<UpdateUserSettingsResponse, UpdateUserSettingsRequest>(
        "/api/waiter/settings/update",
        changedFields as UpdateUserSettingsRequest
      );
      setChangedFields({});
      toast.success("Preferences updated");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to save preferences"));
    } finally {
      setSavingSettings(false);
    }
  };

  // Change Password
  const handleChangePassword = async (
    data: ChangePasswordFormData,
    closeDialog: () => void
  ) => {
    if (data.newPassword !== data.confirmPassword) {
      return toast.error("New passwords do not match.");
    }
    if (!data.newPassword || data.newPassword.length < 8) {
      return toast.error("Password must be at least 8 characters.");
    }
    setChangingPassword(true);
    try {
      const payload: ChangePasswordRequest = {
        oldPassword: data.oldPassword,
        newPassword: data.newPassword,
      };
      await api.post<null, ChangePasswordRequest>(
        "/api/user/changePassword",
        payload
      );
      await update();
      toast.success("Password updated successfully!");
      closeDialog();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to change password"));
    } finally {
      setChangingPassword(false);
    }
  };


  // Loading state
  if (loading) {
    return (
      <ResponsiveLayout>
        <TopBar />
        <div className="flex justify-center items-center min-h-screen bg-background flex-col">
          <Loader2 className="animate-spin text-primary mb-2" />
          <p className="text-lg">Loading settings...</p>
        </div>
      </ResponsiveLayout>
    );
  }

  return (
    <ResponsiveLayout>
      <TopBar />
      <div className="flex justify-center w-full px-4 lg:px-12 lg:pb-8 bg-background">
        <div className="w-full space-y-6">
          {/* Profile Card */}
          <Card>
            <CardContent className="flex items-center justify-center pt-6">
              <div className="flex flex-col items-center gap-2">
                <AvatarInitials name={user?.name ?? undefined} size={70} />
                <div className="text-center space-y-1">
                  <CardTitle className="text-xl font-semibold text-foreground">
                    {user?.name || "Loading..."}
                  </CardTitle>
                  <CardDescription className="text-sm text-muted-foreground">
                    {user?.email || "No email available"}
                  </CardDescription>
                </div>
                <ChangePasswordDialog
                  onSubmit={handleChangePassword}
                  loading={changingPassword}
                />
              </div>
            </CardContent>
            <CardFooter className={"flex justify-end"}>
              <Button variant="ghost" onClick={() => logout(router)} className={"text-destructive"}>
                Logout
              </Button>
            </CardFooter>
          </Card>

          {/* Preferences Card */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Settings size={20} className="text-muted-foreground" />
                <CardTitle className="text-foreground">Preferences</CardTitle>
              </div>
              <CardDescription>
                Customize your experience and security.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center">
                <Label className="text-foreground mr-4">Preferred Language</Label>
                <Select
                  value={settings?.preferredLanguage || "English"}
                  onValueChange={(value) =>
                    handleChange("preferredLanguage", value)
                  }
                >
                  <SelectTrigger className="w-[180px]">
                    <SelectValue>
                      {settings?.preferredLanguage || "English"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectLabel>Language</SelectLabel>
                      <SelectItem value="English">English</SelectItem>
                      <SelectItem value="Amharic">Amharic</SelectItem>
                      <SelectItem value="Afaan Oromo">Afaan Oromo</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
              {/* Dark Mode */}
              <div className="flex items-center justify-between">
                <Label htmlFor="darkmode" className="text-foreground">
                  Appearance
                </Label>
                <ModeToggle />
              </div>

              {/* Notifications */}
              <div className="flex items-center justify-between">
                <Label htmlFor="notifications" className="text-foreground">
                  Enable Notifications
                </Label>
                <Switch
                  id="notifications"
                  checked={settings?.notificationsEnabled ?? true}
                  onCheckedChange={(checked) =>
                    handleChange("notificationsEnabled", checked)
                  }
                />
              </div>



              {/* Save Preferences */}
              {Object.keys(changedFields).length > 0 && (
                <Button
                  onClick={handleSaveSettings}
                  className="w-full"
                  disabled={savingSettings}
                >
                  {savingSettings ? "Saving..." : "Save Preferences"}
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </ResponsiveLayout>
  );
}
