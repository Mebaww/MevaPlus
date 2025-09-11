"use client";

import React, { useState, useEffect } from "react";
import axios from "axios";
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

export default function TenantSettingsPage() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [changedFields, setChangedFields] = useState({});

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const response = await axios.get("/api/admin/restaurantSettings");
        setSettings(response.data);
      } catch (err) {
        console.error("Failed to fetch settings:", err);
        setError("Failed to load settings. Please try again later.");
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleChange = (field, value) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
    setChangedFields((prev) => ({ ...prev, [field]: value }));
  };
  const handleSave = async () => {
    setSaving(true);
    try {
      await axios.patch("/api/admin/restaurantSettings", changedFields);
      toast.success("Settings updated successfully!");
    } catch (err) {
      console.error("Failed to update restaurant settings:", err);
      setError("Failed to save settings. Please try again.");
    } finally {
      setSaving(false);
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
    <div className="m bg-background p-2 pb-24">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="right-0 mb-4 flex justify-end">
          
          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </div>

        {/* Financial Settings */}

        <Card className="shadow-xl">
          <CardHeader>
            <CardTitle className="text-2xl font-bold">
              💰 Financial Settings
            </CardTitle>
            <CardDescription>
              Configure financial rules and currency preferences for your
              restaurant.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Tax Rate */}
            <div className="space-y-2">
              <Label htmlFor="taxRate">Tax Rate (%)</Label>
              <Input
                id="taxRate"
                type="number"
                value={settings.taxRate}
                onChange={(e) =>
                  handleChange("taxRate", parseFloat(e.target.value.toString()))
                }
              />
              <p className="text-sm text-muted-foreground">
                This percentage will be applied to all customer bills.
              </p>
            </div>

            {/* Currency */}
            <div className="space-y-2">
              <Label htmlFor="currencyCode">Currency</Label>
              <Select
                value={settings.currencyCode}
                onValueChange={(value) => handleChange("currencyCode", value)}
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
              <p className="text-sm text-muted-foreground">
                All financial records will be displayed in the selected
                currency.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Operational Settings */}
        <Card>
          <CardHeader>
            <CardTitle>⚙️ Operational Settings</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Upfront Payment */}
            <div className="flex items-start justify-between">
              <div>
                <Label htmlFor="upfrontPayment">Require Upfront Payment</Label>
                <p className="text-sm text-muted-foreground">
                  Customers must pay before their order is confirmed.
                </p>
              </div>
              <Switch
                id="upfrontPayment"
                checked={settings.upfrontPaymentRequired}
                onCheckedChange={(checked) =>
                  handleChange("upfrontPaymentRequired", checked)
                }
              />
            </div>

            {/* Low Stock Notifications */}
            <div className="flex items-start justify-between">
              <div>
                <Label htmlFor="lowStock">Low Stock Notifications</Label>
                <p className="text-sm text-muted-foreground">
                  Get alerts when inventory reaches low levels.
                </p>
              </div>
              <Switch
                id="lowStock"
                checked={settings.lowStockNotificationsEnabled}
                onCheckedChange={(checked) =>
                  handleChange("lowStockNotificationsEnabled", checked)
                }
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
