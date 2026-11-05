"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
import { Settings, Loader2, ArrowLeft } from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import { AvatarInitials } from "@/components/shared/avatar-initials";
import { WorkspaceNavigator } from "@/components/shared/WorkspaceNavigator";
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
import { api, getApiErrorMessage } from "@/lib/api-client";
import type {
  AccountUser,
  ChangePasswordRequest,
  UpdateUserSettingsRequest,
  UpdateUserSettingsResponse,
  UserInfoResponse,
} from "@/types/api-contracts";

export default function CashierSettings() {
  const router = useRouter();
  const { update } = useSession();

  const [user, setUser] = useState<AccountUser | null>(null);
  const [settings, setSettings] = useState<UserInfoResponse | null>(null);
  const [changedFields, setChangedFields] = useState<UpdateUserSettingsRequest>({});
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Fetch cashier profile + settings
  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await api.get<UserInfoResponse>("/api/user/info");
        setSettings(data);
        setUser(data.user);
      } catch (err) {
        toast.error(getApiErrorMessage(err, "Failed to load cashier profile."));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleChange = <K extends keyof UpdateUserSettingsRequest>(
    field: K,
    value: UpdateUserSettingsRequest[K]
  ) => {
    setChangedFields((prev) => ({ ...prev, [field]: value }));
    setSettings((prev) => (prev ? { ...prev, [field]: value } : prev));
  };

  // Save Preferences
  const handleSaveSettings = async () => {
    if (!Object.keys(changedFields).length) return;
    setSavingSettings(true);
    try {
      await api.patch<UpdateUserSettingsResponse, UpdateUserSettingsRequest>(
        "/api/cashier/settings/update",
        changedFields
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
    if (data.newPassword.length < 8) {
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

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-background flex-col">
        <Loader2 className="animate-spin text-primary mb-2" />
        <p className="text-lg">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full min-h-screen bg-background px-4 lg:px-12 py-6 space-y-6">
      {/* Back Button */}
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.back()}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
        <WorkspaceNavigator />
      </div>

      <div className="w-full max-w-2xl mx-auto space-y-6">
        {/* Profile Card */}
        <Card>
          <CardContent className="flex items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <AvatarInitials name={user?.name} size={70} />
              <div className="text-center space-y-1">
                <CardTitle className="text-xl font-semibold text-foreground">
                  {user?.name || "Cashier User"}
                </CardTitle>
                <CardDescription className="text-sm text-muted-foreground">
                  {user?.email || "No email available"}
                </CardDescription>
                <p className="text-xs text-secondary font-medium mt-1">
                  Role: Cashier
                </p>
              </div>
              <ChangePasswordDialog
                onSubmit={handleChangePassword}
                loading={changingPassword}
              />
            </div>
          </CardContent>
          <CardFooter className={"flex justify-end"}>
            <Button
              variant="ghost"
              onClick={() => {
                setLoggingOut(true);
                void logout(router).finally(() => setLoggingOut(false));
              }}
              className={"text-destructive"}
              disabled={loggingOut}
            >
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
              Customize your cashier experience and security.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Language */}
            <div className="flex justify-between items-center">
              <Label className="text-foreground mr-4">Preferred Language</Label>
              <Select
                value={settings?.preferredLanguage || "English"}
                onValueChange={(value) =>
                  handleChange(
                    "preferredLanguage",
                    value as UpdateUserSettingsRequest["preferredLanguage"]
                  )
                }
              >
                <SelectTrigger>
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
                checked={settings?.notificationsEnabled}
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
  );
}
