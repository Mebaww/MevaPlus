"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import toast from "react-hot-toast";
import { useState, useEffect } from "react";
import { Utensils, Cpu, Plus, Trash2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function PurchaseReceive({
  ingredients,
  assets,
  units,
  suppliers,
  onSubmit,
  onCancel,
  editPurchase = null,
  isDuplicate = false,
}) {
  // Determine initial active tab based on editPurchase data
  const getInitialActiveTab = () => {
    if (editPurchase) {
      // If editing, check which type of items exist
      if (editPurchase.ingredientPurchases?.length > 0) {
        return "ingredients";
      } else if (editPurchase.assetPurchases?.length > 0) {
        return "assets";
      }
    }
    // Default to ingredients for new purchases
    return "ingredients";
  };

  const [activeTab, setActiveTab] = useState(getInitialActiveTab());
  const [formData, setFormData] = useState({
    supplierId: "",
    orderNotes: "Direct purchase receive",
    taxRate: 0.15,
    ingredientPurchases: [],
    assetPurchases: [],
  });

  const [loading, setLoading] = useState(false);

  // Initialize form with edit data
  useEffect(() => {
    if (editPurchase) {
      const initialFormData = {
        supplierId: editPurchase.supplierId?.toString() || "",
        orderNotes: editPurchase.notes || "Direct purchase receive",
        taxRate: editPurchase.taxRate || 0.15,
        ingredientPurchases:
          editPurchase.ingredientPurchases?.map((item) => ({
            ingredientId: item.ingredientId?.toString() || "",
            ingredientName: item.ingredient?.name || "",
            quantity: item.orderQuantity?.toString() || "",
            unitId: item.unitId?.toString() || "",
            unitCost: item.unitCost?.toString() || "",
            category: item.ingredient?.category || "",
            description: item.ingredient?.description || "",
            minStock: item.ingredient?.minStock?.toString() || "",
            trackExpiry: item.ingredient?.trackExpiry || false,
            batchNumber: item.batchNumber || "",
            expiryDate: item.expiryDate
              ? new Date(item.expiryDate).toISOString().split("T")[0]
              : "",
            useExisting: !!item.ingredientId,
          })) || [],
        assetPurchases:
          editPurchase.assetPurchases?.map((item) => ({
            assetId: item.assetId?.toString() || "",
            assetName: item.asset?.name || "",
            quantity: item.orderQuantity?.toString() || "",
            unitCost: item.unitCost?.toString() || "",
            serialNumber: item.serialNumber || "",
            warrantyUntil: item.warrantyUntil
              ? new Date(item.warrantyUntil).toISOString().split("T")[0]
              : "",
            location: item.location || "",
            notes: item.notes || "",
            assetType: item.asset?.assetType || item.assetType || "", // Make sure to get assetType
            useExisting: !!item.assetId,
          })) || [],
      };
      
      setFormData(initialFormData);
      
      // Auto-switch tab based on the data
      if (editPurchase.ingredientPurchases?.length > 0) {
        setActiveTab("ingredients");
      } else if (editPurchase.assetPurchases?.length > 0) {
        setActiveTab("assets");
      }
    } else {
      // Initialize with one empty purchase for each tab
      setFormData((prev) => ({
        ...prev,
        ingredientPurchases: [
          {
            ingredientId: "",
            ingredientName: "",
            quantity: "",
            unitId: "",
            unitCost: "",
            category: "",
            description: "",
            minStock: "",
            trackExpiry: false,
            batchNumber: "",
            expiryDate: "",
            useExisting: true,
          },
        ],
        assetPurchases: [
          {
            assetId: "",
            assetName: "",
            quantity: "",
            unitCost: "",
            serialNumber: "",
            warrantyUntil: "",
            location: "",
            assetType: "",
            notes: "",
            useExisting: true,
          },
        ],
      }));
    }
  }, [editPurchase]);

  // Add purchase item based on active tab
  const addPurchase = () => {
    if (activeTab === "ingredients") {
      setFormData((prev) => ({
        ...prev,
        ingredientPurchases: [
          ...prev.ingredientPurchases,
          {
            ingredientId: "",
            ingredientName: "",
            quantity: "",
            unitId: "",
            unitCost: "",
            category: "",
            description: "",
            minStock: "",
            trackExpiry: false,
            batchNumber: "",
            expiryDate: "",
            useExisting: true,
          },
        ],
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        assetPurchases: [
          ...prev.assetPurchases,
          {
            assetId: "",
            assetName: "",
            quantity: "",
            unitCost: "",
            serialNumber: "",
            warrantyUntil: "",
            location: "",
            assetType: "",
            notes: "",
            useExisting: true,
          },
        ],
      }));
    }
  };

  const removePurchase = (index) => {
    if (activeTab === "ingredients") {
      setFormData((prev) => ({
        ...prev,
        ingredientPurchases: prev.ingredientPurchases.filter(
          (_, i) => i !== index
        ),
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        assetPurchases: prev.assetPurchases.filter((_, i) => i !== index),
      }));
    }
  };

  const updatePurchase = (index, field, value) => {
    if (activeTab === "ingredients") {
      setFormData((prev) => ({
        ...prev,
        ingredientPurchases: prev.ingredientPurchases.map((purchase, i) =>
          i === index ? { ...purchase, [field]: value } : purchase
        ),
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        assetPurchases: prev.assetPurchases.map((purchase, i) =>
          i === index ? { ...purchase, [field]: value } : purchase
        ),
      }));
    }
  };

  const toggleUseExisting = (index, value) => {
    if (activeTab === "ingredients") {
      setFormData((prev) => ({
        ...prev,
        ingredientPurchases: prev.ingredientPurchases.map((purchase, i) =>
          i === index
            ? {
                ...purchase,
                useExisting: value,
                ingredientId: value ? purchase.ingredientId : "",
                ingredientName: value ? "" : purchase.ingredientName,
              }
            : purchase
        ),
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        assetPurchases: prev.assetPurchases.map((purchase, i) =>
          i === index
            ? {
                ...purchase,
                useExisting: value,
                assetId: value ? purchase.assetId : "",
                assetName: value ? "" : purchase.assetName,
              }
            : purchase
        ),
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // Filter valid purchases for each type
    const validIngredientPurchases = formData.ingredientPurchases.filter(
      (purchase) =>
        purchase.quantity &&
        purchase.unitId &&
        purchase.unitCost &&
        (purchase.useExisting ? purchase.ingredientId : purchase.ingredientName)
    );

    const validAssetPurchases = formData.assetPurchases.filter(
      (purchase) =>
        purchase.quantity &&
        purchase.unitCost &&
        purchase.assetType && // Make assetType required
        (purchase.useExisting ? purchase.assetId : purchase.assetName)
    );

    if (
      validIngredientPurchases.length === 0 &&
      validAssetPurchases.length === 0
    ) {
      toast.error("Please add at least one valid purchase item");
      setLoading(false);
      return;
    }

    const submitData = {
      supplierId: formData.supplierId
        ? parseInt(formData.supplierId)
        : undefined,
      orderNotes: formData.orderNotes,
      taxRate: parseFloat(formData.taxRate) || 0,
      ingredientPurchases: validIngredientPurchases.map((purchase) => ({
        ingredientId: purchase.useExisting
          ? parseInt(purchase.ingredientId)
          : undefined,
        ingredientName: purchase.useExisting
          ? undefined
          : purchase.ingredientName,
        quantity: parseFloat(purchase.quantity),
        unitId: parseInt(purchase.unitId),
        unitCost: parseFloat(purchase.unitCost),
        category: purchase.category || undefined,
        description: purchase.description || undefined,
        minStock: purchase.minStock ? parseFloat(purchase.minStock) : undefined,
        trackExpiry: purchase.trackExpiry || undefined,
        batchNumber: purchase.batchNumber || undefined,
        expiryDate: purchase.expiryDate || undefined,
      })),
      assetPurchases: validAssetPurchases.map((purchase) => ({
        assetId: purchase.useExisting ? parseInt(purchase.assetId) : undefined,
        assetName: purchase.useExisting ? undefined : purchase.assetName,
        assetType: purchase.assetType, // Now required
        quantity: parseInt(purchase.quantity),
        unitCost: parseFloat(purchase.unitCost),
        serialNumber: purchase.serialNumber || undefined,
        warrantyUntil: purchase.warrantyUntil || undefined,
        location: purchase.location || undefined,
        notes: purchase.notes || undefined,
      })),
    };

    // Add edit data if we're editing (not duplicating)
    if (editPurchase && !isDuplicate) {
      submitData.id = editPurchase.id;
    }

    const result = await onSubmit(submitData);

    if (result.success) {
      toast.success(
        editPurchase
          ? isDuplicate
            ? "Purchase duplicated successfully"
            : "Purchase updated successfully"
          : "Purchase received successfully"
      );
      if (!editPurchase) {
        // Reset form for new purchases
        setFormData({
          supplierId: "",
          orderNotes: "Direct purchase receive",
          taxRate: 0.15,
          ingredientPurchases: [
            {
              ingredientId: "",
              ingredientName: "",
              quantity: "",
              unitId: "",
              unitCost: "",
              category: "",
              description: "",
              minStock: "",
              trackExpiry: false,
              batchNumber: "",
              expiryDate: "",
              useExisting: true,
            },
          ],
          assetPurchases: [
            {
              assetId: "",
              assetName: "",
              quantity: "",
              unitCost: "",
              serialNumber: "",
              warrantyUntil: "",
              location: "",
              assetType: "",
              notes: "",
              useExisting: true,
            },
          ],
        });
        setActiveTab("ingredients"); // Reset to default tab
      }
    } else {
      toast.error(result.error);
    }

    setLoading(false);
  };

  const getCurrentPurchases = () => {
    return activeTab === "ingredients"
      ? formData.ingredientPurchases
      : formData.assetPurchases;
  };

  // Get display text for asset type select
  const getAssetTypeDisplay = (assetType) => {
    const typeMap = {
      EQUIPMENT: "Equipment",
      UTENSIL: "Utensil",
      SUPPLY: "Supply",
      ELECTRONIC: "Electronic",
      FURNITURE: "Furniture"
    };
    return typeMap[assetType] || "Select Type";
  };

  return (
    <div className="p-6">
      <Card className="shadow-md border">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-foreground">
            {editPurchase
              ? isDuplicate
                ? "Duplicate Purchase Order"
                : "Edit Purchase Order"
              : "Quick Purchase Receive"}
          </CardTitle>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Purchase Type Tabs */}
            <Tabs
              value={activeTab}
              onValueChange={setActiveTab}
              className="w-fit border rounded-full"
            >
              <TabsList className="">
                <TabsTrigger
                  value="ingredients"
                  className="flex items-center gap-2 rounded-full"
                >
                  <Utensils className="w-4 h-4" />
                  Ingredients
                </TabsTrigger>
                <TabsTrigger
                  value="assets"
                  className="flex items-center gap-2 rounded-full"
                >
                  <Cpu className="w-4 h-4" />
                  Assets
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <Separator />

            {/* Supplier + Tax */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label className="text-foreground">Supplier</Label>
                <select
                  value={formData.supplierId}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      supplierId: e.target.value,
                    }))
                  }
                  className="w-full border rounded-lg px-3 py-2 bg-card text-foreground"
                >
                  <option value="">No Supplier</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.id} value={supplier.id}>
                      {supplier.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <Label className="text-foreground">Tax Rate (%)</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={formData.taxRate}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      taxRate: parseFloat(e.target.value) || 0,
                    }))
                  }
                  className="text-foreground"
                />
              </div>
            </div>

            <div className="border p-6 rounded-xl">
              <Label className="text-foreground">Notes</Label>
              <textarea
                value={formData.orderNotes}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    orderNotes: e.target.value,
                  }))
                }
                className="w-full text-foreground py-2 text-sm bg-transparent border-none focus:outline-none resize-none"
                placeholder="Notes about this purchase..."
                rows={2}
              />
            </div>

            <Separator />

            {/* Purchase Items */}
            <div>
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-lg font-semibold text-foreground">
                  {activeTab === "ingredients"
                    ? "Ingredient Purchases"
                    : "Asset Purchases"}
                </h3>
                <Button
                  type="button"
                  onClick={addPurchase}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Item
                </Button>
              </div>

              <div className="space-y-6">
                {getCurrentPurchases().map((purchase, index) => (
                  <Card key={index} className="border p-4 bg-card">
                    {/* Toggle Existing vs New */}
                    <div className="flex flex-wrap gap-4 mb-4">
                      <label className="flex items-center space-x-2">
                        <input
                          type="radio"
                          checked={purchase.useExisting}
                          onChange={() => toggleUseExisting(index, true)}
                          className="accent-[#03513e]"
                        />
                        <span className="text-sm font-medium text-muted-foreground">
                          Use Existing{" "}
                          {activeTab === "ingredients" ? "Ingredient" : "Asset"}
                        </span>
                      </label>
                      <label className="flex items-center space-x-2">
                        <input
                          type="radio"
                          checked={!purchase.useExisting}
                          onChange={() => toggleUseExisting(index, false)}
                          className="accent-[#03513e]"
                        />
                        <span className="text-sm font-medium text-muted-foreground">
                          Create New{" "}
                          {activeTab === "ingredients" ? "Ingredient" : "Asset"}
                        </span>
                      </label>
                    </div>

                    {activeTab === "ingredients" ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {purchase.useExisting ? (
                          <div>
                            <Label className="text-foreground">
                              Ingredient *
                            </Label>
                            <select
                              value={purchase.ingredientId}
                              onChange={(e) =>
                                updatePurchase(
                                  index,
                                  "ingredientId",
                                  e.target.value
                                )
                              }
                              className="w-full border rounded-lg px-3 py-2 bg-card text-foreground"
                              required
                            >
                              <option value="">Select Ingredient</option>
                              {ingredients.map((ingredient) => (
                                <option
                                  key={ingredient.id}
                                  value={ingredient.id}
                                >
                                  {ingredient.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div>
                            <Label className="text-foreground">
                              New Ingredient Name *
                            </Label>
                            <Input
                              value={purchase.ingredientName}
                              onChange={(e) =>
                                updatePurchase(
                                  index,
                                  "ingredientName",
                                  e.target.value
                                )
                              }
                              placeholder="Enter ingredient name"
                              className="text-foreground"
                              required
                            />
                          </div>
                        )}

                        <div>
                          <Label className="text-foreground">Quantity *</Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={purchase.quantity}
                            onChange={(e) =>
                              updatePurchase(index, "quantity", e.target.value)
                            }
                            className="text-foreground"
                            required
                          />
                        </div>

                        <div>
                          <Label className="text-foreground">Unit *</Label>
                          <select
                            value={purchase.unitId}
                            onChange={(e) =>
                              updatePurchase(index, "unitId", e.target.value)
                            }
                            className="w-full border rounded-lg px-3 py-2 bg-card text-foreground"
                            required
                          >
                            <option value="">Select Unit</option>
                            {units.map((unit) => (
                              <option key={unit.id} value={unit.id}>
                                {unit.name} ({unit.symbol})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <Label className="text-foreground">
                            Unit Cost (ETB) *
                          </Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={purchase.unitCost}
                            onChange={(e) =>
                              updatePurchase(index, "unitCost", e.target.value)
                            }
                            className="text-foreground"
                            required
                          />
                        </div>

                        {!purchase.useExisting && (
                          <>
                            <div>
                              <Label className="text-foreground">
                                Category
                              </Label>
                              <Input
                                value={purchase.category}
                                onChange={(e) =>
                                  updatePurchase(
                                    index,
                                    "category",
                                    e.target.value
                                  )
                                }
                                placeholder="Category"
                                className="text-foreground"
                              />
                            </div>

                            <div>
                              <Label className="text-foreground">
                                Description
                              </Label>
                              <Input
                                value={purchase.description}
                                onChange={(e) =>
                                  updatePurchase(
                                    index,
                                    "description",
                                    e.target.value
                                  )
                                }
                                placeholder="Description"
                                className="text-foreground"
                              />
                            </div>
                          </>
                        )}

                        <div>
                          <Label className="text-foreground">
                            Batch Number
                          </Label>
                          <Input
                            value={purchase.batchNumber}
                            onChange={(e) =>
                              updatePurchase(
                                index,
                                "batchNumber",
                                e.target.value
                              )
                            }
                            placeholder="Optional"
                            className="text-foreground"
                          />
                        </div>

                        <div>
                          <Label className="text-foreground">Expiry Date</Label>
                          <Input
                            type="date"
                            value={purchase.expiryDate}
                            onChange={(e) =>
                              updatePurchase(
                                index,
                                "expiryDate",
                                e.target.value
                              )
                            }
                            className="text-foreground"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {purchase.useExisting ? (
                          <div>
                            <Label className="text-foreground">Asset *</Label>
                            <select
                              value={purchase.assetId}
                              onChange={(e) =>
                                updatePurchase(index, "assetId", e.target.value)
                              }
                              className="w-full border rounded-lg px-3 py-2 bg-card text-foreground"
                              required
                            >
                              <option value="">Select Asset</option>
                              {assets.map((asset) => (
                                <option key={asset.id} value={asset.id}>
                                  {asset.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div>
                            <Label className="text-foreground">
                              New Asset Name *
                            </Label>
                            <Input
                              value={purchase.assetName}
                              onChange={(e) =>
                                updatePurchase(
                                  index,
                                  "assetName",
                                  e.target.value
                                )
                              }
                              placeholder="Enter asset name"
                              className="text-foreground"
                              required
                            />
                          </div>
                        )}
                        
                        <div>
                          <Label className="text-foreground">
                            Asset Type *
                          </Label>
                          <select
                            value={purchase.assetType}
                            onChange={(e) =>
                              updatePurchase(
                                index,
                                "assetType",
                                e.target.value
                              )
                            }
                            className="w-full border rounded-lg px-3 py-2 bg-card text-foreground"
                            required
                          >
                            <option value="">Select Type</option>
                            <option value="EQUIPMENT">Equipment</option>
                            <option value="UTENSIL">Utensil</option>
                            <option value="SUPPLY">Supply</option>
                            <option value="ELECTRONIC">Electronic</option>
                            <option value="FURNITURE">Furniture</option>
                          </select>
                        </div>

                        <div>
                          <Label className="text-foreground">Quantity *</Label>
                          <Input
                            type="number"
                            min="1"
                            value={purchase.quantity}
                            onChange={(e) =>
                              updatePurchase(index, "quantity", e.target.value)
                            }
                            className="text-foreground"
                            required
                          />
                        </div>

                        <div>
                          <Label className="text-foreground">
                            Unit Cost (ETB) *
                          </Label>
                          <Input
                            type="number"
                            step="0.01"
                            min="0"
                            value={purchase.unitCost}
                            onChange={(e) =>
                              updatePurchase(index, "unitCost", e.target.value)
                            }
                            className="text-foreground"
                            required
                          />
                        </div>

                        <div>
                          <Label className="text-foreground">
                            Serial Number
                          </Label>
                          <Input
                            value={purchase.serialNumber}
                            onChange={(e) =>
                              updatePurchase(
                                index,
                                "serialNumber",
                                e.target.value
                              )
                            }
                            placeholder="Optional"
                            className="text-foreground"
                          />
                        </div>

                        <div>
                          <Label className="text-foreground">
                            Warranty Until
                          </Label>
                          <Input
                            type="date"
                            value={purchase.warrantyUntil}
                            onChange={(e) =>
                              updatePurchase(
                                index,
                                "warrantyUntil",
                                e.target.value
                              )
                            }
                            className="text-foreground"
                          />
                        </div>

                        <div>
                          <Label className="text-foreground">Location</Label>
                          <Input
                            value={purchase.location}
                            onChange={(e) =>
                              updatePurchase(index, "location", e.target.value)
                            }
                            placeholder="Storage location"
                            className="text-foreground"
                          />
                        </div>
                      </div>
                    )}

                    <div className="mt-3 flex justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => removePurchase(index)}
                        className="flex items-center gap-2 border-destructive text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="w-4 h-4" />
                        Remove
                      </Button>
                    </div>
                  </Card>
                ))}

                {getCurrentPurchases().length === 0 && (
                  <div className="text-center py-8 border-2 border-dashed border-muted rounded-lg">
                    <p className="text-muted-foreground">
                      No {activeTab} added yet. Click Add Item to get started.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-4 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="bg-[#03513e] hover:bg-[#03513e]/90"
              >
                {loading
                  ? editPurchase
                    ? "Updating..."
                    : "Receiving..."
                  : editPurchase
                    ? isDuplicate
                      ? "Duplicate Purchase"
                      : "Update Purchase"
                    : "Receive Purchase"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}