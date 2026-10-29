"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import toast from "react-hot-toast";
import Image from "next/image";
import { AvatarInitials } from "@/components/shared/avatar-initials";
import { api, getApiErrorMessage } from "@/lib/api-client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type {
  RestaurantProfile,
  RestaurantProfileResponse,
  RestaurantSettingsResponse,
  UpdateRestaurantSettingsRequest,
  UpdateRestaurantSettingsResponse,
} from "@/types/api-contracts";

type ProfileFieldKey = "name" | "address" | "primaryPhone" | "secondaryPhone";

type SettingsFormState = {
  currencyCode: string;
  lowStockNotificationsEnabled: boolean;
  trackIngredients: boolean;
  waiterCanMarkVisitAsPaid: boolean;
};

export default function TenantSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [restaurantProfile, setRestaurantProfile] = useState<RestaurantProfile>({
    name: "",
    logo: null,
    primaryPhone: "",
    secondaryPhone: null,
    address: null,
    owner: { name: "" },
  });

  const [settings, setSettings] = useState<SettingsFormState>({
    currencyCode: "ETB",
    lowStockNotificationsEnabled: false,
    trackIngredients: false,
    waiterCanMarkVisitAsPaid: false,
  });

  const [changedProfileFields, setChangedProfileFields] = useState<
    Partial<Record<ProfileFieldKey, string>>
  >({});
  const [changedSettings, setChangedSettings] =
    useState<UpdateRestaurantSettingsRequest>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Fetch restaurant profile & settings
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [profile, settingsRes] = await Promise.all([
          api.get<RestaurantProfileResponse>("/api/admin/restaurant/profile"),
          api.get<RestaurantSettingsResponse>("/api/admin/restaurant/settings"),
        ]);

        setRestaurantProfile(profile);
        setLogoPreview(profile.logo);
        setSettings({
          currencyCode: settingsRes.currencyCode,
          lowStockNotificationsEnabled:
            settingsRes.lowStockNotificationsEnabled,
          trackIngredients: settingsRes.trackIngredients,
          waiterCanMarkVisitAsPaid: settingsRes.waiterCanMarkVisitAsPaid,
        });
      } catch (err) {
        console.error(err);
        setError(
          getApiErrorMessage(err, "Failed to load settings. Please try again.")
        );
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleChangeProfile = (field: ProfileFieldKey, value: string) => {
    setRestaurantProfile((prev) => ({ ...prev, [field]: value }));
    setChangedProfileFields((prev) => ({ ...prev, [field]: value }));
  };

  const handleChangeSettings = <K extends keyof SettingsFormState>(
    field: K,
    value: SettingsFormState[K]
  ) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
    setChangedSettings((prev) => ({ ...prev, [field]: value }));
  };

  const handleSelectLogo = (file?: File | null) => {
    if (!file) return;
    setUploadFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  // Drag & drop handlers
  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files[0];
    handleSelectLogo(file);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      const formData = new FormData();

      Object.entries(changedProfileFields).forEach(([key, value]) => {
        formData.append(key, value);
      });

      if (uploadFile) {
        formData.append("logo", uploadFile);
      }

      const profile = await api.patch<RestaurantProfileResponse, FormData>(
        "/api/admin/restaurant/profile",
        formData,
        {
          headers: { "Content-Type": "multipart/form-data" },
        }
      );

      setRestaurantProfile(profile);
      setLogoPreview(profile.logo);
      setChangedProfileFields({});
      setUploadFile(null);
      toast.success("Profile updated successfully!");
    } catch (err) {
      console.error(err);
      toast.error(getApiErrorMessage(err, "Failed to update profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveSettings = async () => {
    if (Object.keys(changedSettings).length === 0) {
      toast.success("Settings are already up to date.");
      return;
    }
    setSavingSettings(true);
    try {
      const updatedSettings = await api.patch<
        UpdateRestaurantSettingsResponse,
        UpdateRestaurantSettingsRequest
      >("/api/admin/restaurant/settings", changedSettings);
      setSettings({
        currencyCode: updatedSettings.currencyCode,
        lowStockNotificationsEnabled:
          updatedSettings.lowStockNotificationsEnabled,
        trackIngredients: updatedSettings.trackIngredients,
        waiterCanMarkVisitAsPaid: updatedSettings.waiterCanMarkVisitAsPaid,
      });
      setChangedSettings({});
      toast.success("Settings updated successfully!");
    } catch (err) {
      console.error(err);
      toast.error(getApiErrorMessage(err, "Failed to update settings."));
    } finally {
      setSavingSettings(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
        <p className="text-lg">Loading settings...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <p className="text-lg text-red-500">{error}</p>
      </div>
    );
  }

  return (
    <div className="bg-background p-4 pb-24">
      <div className="mx-auto space-y-10">
        {/* Restaurant Profile */}
        <Card className="shadow-sm border border-border">
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-semibold flex items-center gap-2">
              🏠 Restaurant Profile
            </CardTitle>
            <CardDescription>
              Update your restaurant’s branding and contact details.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-6">
              <div
                className="h-20 w-20 rounded-full border border-dashed flex items-center justify-center overflow-hidden cursor-pointer relative"
                onClick={() => fileInputRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
              >
                {logoPreview ? (
                  <Image
                    src={logoPreview}
                    width={100}
                    height={100}
                    alt="Restaurant Logo"
                    className="object-cover h-full w-full rounded-full"
                  />
                ) : (
                  <AvatarInitials name={restaurantProfile.name} />
                )}
                <div className="absolute inset-0 bg-black bg-opacity-20 flex items-center justify-center text-white font-semibold opacity-0 hover:opacity-100 transition-opacity rounded-full">
                  Change
                </div>
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                ref={fileInputRef}
                onChange={(e) => handleSelectLogo(e.target.files?.[0])}
              />

              <div>
                <h1 className="font-medium">{restaurantProfile.name}</h1>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="secondary" size="sm">
                      Edit Profile
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Edit Restaurant Profile</DialogTitle>
                      <DialogDescription>
                        Update your restaurant’s details below.
                      </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-6 py-2">
                      {/* Logo Upload */}
                      <div
                        className="h-32 w-32 mx-auto rounded-full border border-dashed flex items-center justify-center overflow-hidden cursor-pointer relative"
                        onClick={() => fileInputRef.current?.click()}
                        onDrop={handleDrop}
                        onDragOver={handleDragOver}
                      >
                        {logoPreview ? (
                          <Image
                            src={logoPreview}
                            width={128}
                            height={128}
                            alt="Restaurant Logo"
                            className="object-cover h-full w-full rounded-full"
                          />
                        ) : (
                          <AvatarInitials
                            name={restaurantProfile?.name}
                            size={32}
                          />
                        )}
                        <div className="absolute inset-0 bg-black bg-opacity-20 flex items-center justify-center text-white font-semibold opacity-0 hover:opacity-100 transition-opacity rounded-full">
                          Drag or Click
                        </div>
                      </div>

                      {/* Name */}
                      <div className="space-y-2">
                        <Label htmlFor="restaurantName">Restaurant Name</Label>
                        <Input
                          id="restaurantName"
                          value={restaurantProfile?.name || ""}
                          onChange={(e) =>
                            handleChangeProfile("name", e.target.value)
                          }
                        />
                      </div>

                      {/* Address */}
                      <div className="space-y-2">
                        <Label htmlFor="address">Address</Label>
                        <Input
                          id="address"
                          value={restaurantProfile?.address || ""}
                          onChange={(e) =>
                            handleChangeProfile("address", e.target.value)
                          }
                        />
                      </div>

                      {/* Phones */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label htmlFor="primaryPhone">Primary Phone</Label>
                          <Input
                            id="primaryPhone"
                            value={restaurantProfile?.primaryPhone || ""}
                            onChange={(e) =>
                              handleChangeProfile(
                                "primaryPhone",
                                e.target.value
                              )
                            }
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="secondaryPhone">
                            Secondary Phone
                          </Label>
                          <Input
                            id="secondaryPhone"
                            value={restaurantProfile?.secondaryPhone || ""}
                            onChange={(e) =>
                              handleChangeProfile(
                                "secondaryPhone",
                                e.target.value
                              )
                            }
                          />
                        </div>
                      </div>

                      {/* Owner (read-only) */}
                      <div className="space-y-2">
                        <Label htmlFor="ownerName">Owner Name</Label>
                        <Input
                          id="ownerName"
                          value={restaurantProfile?.owner?.name || ""}
                          readOnly
                          className="bg-gray-100 dark:bg-gray-800 cursor-not-allowed"
                        />
                        <p className="text-sm text-muted-foreground">
                          This field cannot be changed.
                        </p>
                      </div>
                    </div>

                    <DialogFooter>
                      <Button
                        onClick={handleSaveProfile}
                        disabled={savingProfile}
                      >
                        {savingProfile ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin mr-2" />
                            Saving...
                          </>
                        ) : (
                          "Save Profile"
                        )}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Drag & drop or click the logo circle to select a new image.
            </p>
          </CardContent>
        </Card>

        {/* Restaurant Settings */}
        <Card className="shadow-sm border border-border">
          <CardHeader>
            <CardTitle className="text-xl font-semibold flex items-center gap-2">
              ⚙️ Restaurant Settings
            </CardTitle>
            <CardDescription>
              Manage financial and operational rules here.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">
            {/* Financial */}
            {/* <div className="space-y-6">
              <h3 className="text-lg font-semibold">💰 Financial Settings</h3>
              <div className="space-y-2">
                <Label htmlFor="currencyCode">Currency</Label>
                <Select
                  value={settings.currencyCode ?? "ETB"}
                  onValueChange={(value) =>
                    handleChangeSettings("currencyCode", value)
                  }
                >
                  <SelectTrigger id="currencyCode">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ETB">ETB (Birr)</SelectItem>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                    <SelectItem value="GBP">GBP (£)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div> */}

            {/* Operational */}
            <div className="space-y-6">
              <h3 className="text-lg font-semibold">🛠 Operational Settings</h3>

              <div className="flex items-start justify-between">
                <div>
                  <Label htmlFor="lowStock">Low Stock Notifications</Label>
                  <p className="text-sm text-muted-foreground">
                    Alerts when inventory reaches low levels.
                  </p>
                </div>
                <Switch
                  id="lowStock"
                  checked={settings.lowStockNotificationsEnabled}
                  onCheckedChange={(checked) =>
                    handleChangeSettings(
                      "lowStockNotificationsEnabled",
                      checked
                    )
                  }
                />
              </div>

              <div className="flex items-start justify-between">
                <div>
                  <Label htmlFor="trackIngredients">
                    Track Ingredient Stock
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Real-time stock tracking when dishes are ordered for dine-in
                    and delivery.
                  </p>
                </div>
                <Switch
                  id="trackIngredients"
                  checked={settings.trackIngredients}
                  onCheckedChange={(checked) =>
                    handleChangeSettings("trackIngredients", checked)
                  }
                />
              </div>

              <div className="flex items-start justify-between">
                <div>
                  <Label htmlFor="waiterCanMarkVisitAsPaid">
                    Allow Waiters to Mark Visit as Paid
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    If enabled, waiters can mark visits as paid directly without
                    cashier approval.
                  </p>
                </div>
                <Switch
                  id="waiterCanMarkVisitAsPaid"
                  checked={settings.waiterCanMarkVisitAsPaid}
                  onCheckedChange={(checked) =>
                    handleChangeSettings("waiterCanMarkVisitAsPaid", checked)
                  }
                />
              </div>
            </div>

            {/* Save All */}
            <div className="flex justify-end">
              <Button onClick={handleSaveSettings} disabled={savingSettings}>
                {savingSettings ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    Saving...
                  </>
                ) : (
                  "Save All Settings"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
