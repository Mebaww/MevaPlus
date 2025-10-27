"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import toast from "react-hot-toast";
import { useState, useEffect } from "react";

export default function PurchaseReceive({
  ingredients,
  units,
  suppliers,
  onSubmit,
  onCancel,
  editPurchase = null, // Add this prop for editing
  isDuplicate = false // Add this prop for duplication
}) {
  const [formData, setFormData] = useState({
    supplierId: "",
    orderNotes: "Direct purchase receive",
    taxRate: 0.15,
    purchases: [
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
      },
    ],
  });

  const [useExisting, setUseExisting] = useState(true);
  const [loading, setLoading] = useState(false);

  // Initialize form with edit data
  useEffect(() => {
    if (editPurchase) {
      setFormData({
        supplierId: editPurchase.supplierId || "",
        orderNotes: editPurchase.notes || "Direct purchase receive",
        taxRate: editPurchase.taxRate || 0.15,
        purchases: editPurchase.items?.map(item => ({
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
          expiryDate: item.expiryDate || "",
        })) || [{
          ingredientId: "",
          ingredientName: "",
          quantity: "",
          unitId: "",
          unitCost: "",
        }]
      });
      
      // Set useExisting based on whether we have ingredient IDs
      if (editPurchase.items?.some(item => item.ingredientId)) {
        setUseExisting(true);
      }
    }
  }, [editPurchase]);

  const addPurchase = () =>
    setFormData((prev) => ({
      ...prev,
      purchases: [
        ...prev.purchases,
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
        },
      ],
    }));

  const removePurchase = (index) =>
    setFormData((prev) => ({
      ...prev,
      purchases: prev.purchases.filter((_, i) => i !== index),
    }));

  const updatePurchase = (index, field, value) =>
    setFormData((prev) => ({
      ...prev,
      purchases: prev.purchases.map((purchase, i) =>
        i === index ? { ...purchase, [field]: value } : purchase
      ),
    }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const validPurchases = formData.purchases.filter(
      (purchase) =>
        purchase.quantity &&
        purchase.unitId &&
        purchase.unitCost &&
        (useExisting ? purchase.ingredientId : purchase.ingredientName)
    );

    if (validPurchases.length === 0) {
      toast.error("Please add at least one valid purchase item");
      setLoading(false);
      return;
    }

    const submitData = {
      ...formData,
      purchases: validPurchases.map((purchase) => ({
        ...purchase,
        ingredientId: useExisting ? parseInt(purchase.ingredientId) : undefined,
        ingredientName: useExisting ? undefined : purchase.ingredientName,
        unitId: parseInt(purchase.unitId),
        quantity: parseFloat(purchase.quantity),
        unitCost: parseFloat(purchase.unitCost),
      })),
    };

    // Add edit data if we're editing
    if (editPurchase && !isDuplicate) {
      submitData.id = editPurchase.id;
    }

    const result = await onSubmit(submitData);

    if (result.success) {
      toast.success(
        editPurchase 
          ? (isDuplicate ? "Purchase duplicated successfully" : "Purchase updated successfully")
          : "Purchase received successfully"
      );
      if (!editPurchase) {
        // Only reset if it's a new purchase
        setFormData({
          supplierId: "",
          orderNotes: "Direct purchase receive",
          taxRate: 0.15,
          purchases: [
            {
              ingredientId: "",
              ingredientName: "",
              quantity: "",
              unitId: "",
              unitCost: "",
            },
          ],
        });
      }
    } else {
      toast.error(result.error);
    }

    setLoading(false);
  };

  return (
    <div className="p-6">
      <Card className="shadow-md border">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-foreground">
            {editPurchase 
              ? (isDuplicate ? "Duplicate Purchase Order" : "Edit Purchase Order")
              : "Quick Purchase Receive"
            }
          </CardTitle>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Toggle Existing vs New */}
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center space-x-2">
                <input
                  type="radio"
                  checked={useExisting}
                  onChange={() => setUseExisting(true)}
                  className="accent-[#03513e]"
                />
                <span className="text-sm font-medium text-muted-foreground">
                  Use Existing Ingredient
                </span>
              </label>
              <label className="flex items-center space-x-2">
                <input
                  type="radio"
                  checked={!useExisting}
                  onChange={() => setUseExisting(false)}
                  className="accent-[#03513e]"
                />
                <span className="text-sm font-medium text-muted-foreground">
                  Create New Ingredient
                </span>
              </label>
            </div>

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
                  Purchase Items
                </h3>
                <Button
                  type="button"
                  onClick={addPurchase}
                  variant="outline"
                >
                  + Add Item
                </Button>
              </div>

              <div className="space-y-6">
                {formData.purchases.map((purchase, index) => (
                  <Card key={index} className="border p-4 bg-card">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                      {useExisting ? (
                        <div>
                          <Label className="text-foreground">Ingredient *</Label>
                          <select
                            value={purchase.ingredientId}
                            onChange={(e) =>
                              updatePurchase(index, "ingredientId", e.target.value)
                            }
                            className="w-full border rounded-lg px-3 py-2 bg-card text-foreground"
                            required
                          >
                            <option value="">Select Ingredient</option>
                            {ingredients.map((ingredient) => (
                              <option key={ingredient.id} value={ingredient.id}>
                                {ingredient.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div>
                          <Label className="text-foreground">New Ingredient Name *</Label>
                          <Input
                            value={purchase.ingredientName}
                            onChange={(e) =>
                              updatePurchase(index, "ingredientName", e.target.value)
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
                        <Label className="text-foreground">Unit Cost (ETB) *</Label>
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
                    </div>

                    {formData.purchases.length > 1 && (
                      <div className="mt-3 flex justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => removePurchase(index)}
                          className="border-destructive text-destructive hover:bg-destructive/10"
                        >
                          Remove
                        </Button>
                      </div>
                    )}
                  </Card>
                ))}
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
                {loading ? (
                  editPurchase ? "Updating..." : "Receiving..."
                ) : (
                  editPurchase 
                    ? (isDuplicate ? "Duplicate Purchase" : "Update Purchase")
                    : "Receive Purchase"
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}