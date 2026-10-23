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
import axios from "axios";
import { toast } from "react-hot-toast";
import { Label } from "@/components/ui/label";
import { ChangePasswordDialog } from "@/components/shared/fields/changePassword";
import { ChangePinDialog } from "@/components/shared/fields/changePin";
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
import { getApiErrorMessage, unwrapApiData } from "@/lib/api-client";

export default function KitchenSettings() {
  const router = useRouter();
  const { update } = useSession();

  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(null);
  const [changedFields, setChangedFields] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [changingPin, setChangingPin] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Fetch kitchen profile + settings
  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axios.get("/api/user/info");
        const data = unwrapApiData(res.data);
        setSettings(data);
        setUser(data.user);
      } catch (err) {
        toast.error(getApiErrorMessage(err, "Failed to load kitchen profile."));
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleChange = (field, value) => {
    setChangedFields((prev) => ({ ...prev, [field]: value }));
    setSettings((prev) => ({ ...prev, [field]: value }));
  };

  // Save Preferences
  const handleSaveSettings = async () => {
    if (!Object.keys(changedFields).length) return;
    setSavingSettings(true);
    try {
      await axios.patch("/api/kitchen/settings/update", changedFields);
      setChangedFields({});
      toast.success("Preferences updated");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to save preferences"));
    } finally {
      setSavingSettings(false);
    }
  };

  // Change Password
  const handleChangePassword = async (data, closeDialog) => {
    if (data.newPassword !== data.confirmPassword) {
      return toast.error("New passwords do not match.");
    }
    if (data.newPassword.length < 8) {
      return toast.error("Password must be at least 8 characters.");
    }
    setChangingPassword(true);
    try {
      await axios.post("/api/user/changePassword", data);
      await update();
      toast.success("Password updated successfully!");
      closeDialog();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to change password"));
    } finally {
      setChangingPassword(false);
    }
  };

  // Change PIN
  const handleChangePin = async (data, closeDialog) => {
    if (data.newPin.length < 4 || data.newPin.length > 6) {
      return toast.error("PIN must be 4–6 digits.");
    }
    setChangingPin(true);
    try {
      await axios.post("/api/user/changePin", data);
      toast.success("PIN updated successfully!");
      closeDialog();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to change PIN"));
    } finally {
      setChangingPin(false);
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
      <div className="flex items-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.back()}
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Button>
      </div>

      <div className="w-full max-w-2xl mx-auto space-y-6">
        {/* Profile Card */}
        <Card>
          <CardContent className="flex items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <AvatarInitials name={user?.name} size={70} />
              <div className="text-center space-y-1">
                <CardTitle className="text-xl font-semibold text-foreground">
                  {user?.name || "Kitchen User"}
                </CardTitle>
                <CardDescription className="text-sm text-muted-foreground">
                  {user?.email || "No email available"}
                </CardDescription>
                <p className="text-xs text-secondary font-medium mt-1">
                  Role: Kitchen
                </p>
              </div>
              <ChangePasswordDialog
                onSubmit={handleChangePassword}
                loading={changingPassword}
              />
            </div>
          </CardContent>
          <CardFooter className="flex justify-end">
            <Button
              variant="ghost"
              onClick={() => logout(router)}
              className="text-destructive"
              loading={loggingOut}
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
              Customize your kitchen experience and security.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Language */}
            <div className="flex justify-between items-center">
              <Label className="text-foreground mr-4">Preferred Language</Label>
              <Select
                value={settings?.preferredLanguage || "English"}
                onValueChange={(value) =>
                  handleChange("preferredLanguage", value)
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

            {/* Kitchen PIN */}
            <div className="pt-2 border-t space-y-2">
              <Label className="text-sm font-medium text-foreground">
                Kitchen Login PIN
              </Label>
              <div className="flex items-center justify-between">
                <p className="tracking-widest font-mono text-foreground">
                  ••••
                </p>
                <ChangePinDialog
                  onSubmit={handleChangePin}
                  loading={changingPin}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Used for quick kitchen login.
              </p>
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
