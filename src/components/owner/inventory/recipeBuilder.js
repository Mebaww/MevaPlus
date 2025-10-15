"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  PlusCircle,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Calculator,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function RecipeBuilderDialog({
  open,
  onClose,
  dishes = [],
  units = [],
  ingredients = [],
  initialDishId = null,
  initialRecipe = null,
  onSaved = () => {},
}) {
  const [step, setStep] = useState(1);
  const [selectedDish, setSelectedDish] = useState(null);
  const [selectedIngredients, setSelectedIngredients] = useState([]);
  const [saving, setSaving] = useState(false);

  // Reset when opening
  useEffect(() => {
    if (!open) return;

    if (initialRecipe) {
      setSelectedDish(initialRecipe.dish);
      setSelectedIngredients(
        initialRecipe.recipeItems.map((item) => ({
          ingredientId: item.ingredient.id.toString(),
          quantity: item.quantity.toString(),
          unit: item.unit.id.toString(),
          isOptional: item.isOptional || false,
          notes: item.notes || "",
          wasteFactor: item.wasteFactor || 0,
        }))
      );
    } else {
      setSelectedDish(null);
      setSelectedIngredients([]);
    }
    setStep(1);
  }, [open, initialRecipe]);

  // Calculate costs
  const costs = selectedIngredients.reduce(
    (acc, item) => {
      const ingredient = ingredients.find(
        (ing) => ing.id === parseInt(item.ingredientId)
      );
      const quantity = parseFloat(item.quantity) || 0;
      const cost = ingredient ? quantity * ingredient.costPerUnit : 0;

      acc.totalCost += cost;
      acc.ingredientsWithCost.push({
        ...item,
        name: ingredient?.name || "Unknown",
        unitName:
          units.find((u) => u.id === parseInt(item.unit))?.name || "Unknown",
        cost,
      });

      return acc;
    },
    { totalCost: 0, ingredientsWithCost: [] }
  );

  const dishPrice = selectedDish?.price || 0;
  const profitMargin = dishPrice - costs.totalCost;
  const profitPercentage = dishPrice > 0 ? (profitMargin / dishPrice) * 100 : 0;

  const addIngredient = () => {
    setSelectedIngredients([
      {
        ingredientId: "",
        quantity: "",
        unit: "",
        isOptional: false,
        notes: "",
        wasteFactor: 0,
      },
      ...selectedIngredients,
    ]);
  };

  const updateIngredient = (index, field, value) => {
    const copy = [...selectedIngredients];

    if (field === "quantity" || field === "wasteFactor") {
      if (value === "" || /^\d*\.?\d*$/.test(value)) {
        copy[index][field] = value;
      }
    } else if (field === "isOptional") {
      copy[index][field] = value === "true";
    } else {
      copy[index][field] = value;
    }

    setSelectedIngredients(copy);
  };

  const removeIngredient = (index) => {
    setSelectedIngredients(selectedIngredients.filter((_, i) => i !== index));
  };

  const handleSaveRecipe = async () => {
    try {
      setSaving(true);

      if (!selectedDish) {
        toast.error("Please select a dish");
        return;
      }

      if (selectedIngredients.length === 0) {
        toast.error("Please add at least one ingredient");
        return;
      }

      // Validate all ingredients
      const invalidIngredients = selectedIngredients.filter(
        (item) => !item.ingredientId || !item.quantity || !item.unit
      );

      if (invalidIngredients.length > 0) {
        toast.error("Please fill in all ingredient fields");
        return;
      }

      const recipeItems = selectedIngredients.map((item) => ({
        ingredientId: parseInt(item.ingredientId),
        quantity: parseFloat(item.quantity) || 0,
        unitId: parseInt(item.unit),
        isOptional: item.isOptional || false,
        notes: item.notes || "",
        wasteFactor: parseFloat(item.wasteFactor) || 0,
      }));

      const url = `/api/admin/setup/dishes/${selectedDish.id}/recipe`;
      const res = await fetch(url, {
        method: initialRecipe ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeItems }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success(initialRecipe ? "Recipe updated!" : "Recipe created!");
        onSaved();
        onClose();
      } else {
        toast.error(data.error || "Failed to save recipe.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error saving recipe.");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="bg-card rounded-lg w-full max-w-md max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">
            {initialRecipe ? "Edit Recipe" : "Create Recipe"}
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Progress */}
        <div className="flex items-center justify-center p-4 border-b">
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((stepNumber) => (
              <div key={stepNumber} className="flex items-center">
                <div
                  className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium",
                    step === stepNumber
                      ? "bg-primary text-secondary"
                      : "bg-card border text-muted-foreground"
                  )}
                >
                  {stepNumber}
                </div>
                {stepNumber < 3 && (
                  <div
                    className={cn(
                      "w-8 h-1 mx-1",
                      step > stepNumber ? "bg-secondary" : "bg-card border"
                    )}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {/* Step 1: Select Dish */}
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <Label className="text-sm font-medium">Select Dish</Label>
                <Select
                  value={selectedDish?.id?.toString() || ""}
                  onValueChange={(value) => {
                    const dish = dishes.find((d) => d.id === parseInt(value));
                    setSelectedDish(dish);
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a dish" />
                  </SelectTrigger>
                  <SelectContent>
                    {dishes.map((dish) => (
                      <SelectItem key={dish.id} value={dish.id.toString()}>
                        {dish.name} - ETB {dish.price || 0}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedDish && (
                <Card>
                  <CardContent className="p-3 text-sm">
                    <div className="font-medium">{selectedDish.name}</div>
                    <div className="text-muted-foreground">
                      Price: ETB {selectedDish.price || 0}
                      {selectedDish.category && ` • ${selectedDish.category}`}
                    </div>
                    {selectedDish.description && (
                      <div className="text-gray-500 mt-1">
                        {selectedDish.description}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Step 2: Ingredients */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-medium">Ingredients</Label>
                <Button onClick={addIngredient} size="sm">
                  <PlusCircle className="w-4 h-4 mr-1" />
                  Add
                </Button>
              </div>

              {selectedIngredients.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <Calculator className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>No ingredients added</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedIngredients.map((item, idx) => {
                    const ingredient = ingredients.find(
                      (ing) => ing.id === parseInt(item.ingredientId)
                    );
                    const cost = ingredient
                      ? (parseFloat(item.quantity) || 0) *
                        ingredient.costPerUnit
                      : 0;

                    return (
                      <Card key={idx} className="p-3">
                        <div className="space-y-3">
                          {/* Ingredient Row */}
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <Label className="text-xs">Ingredient</Label>
                              <Select
                                value={item.ingredientId}
                                onValueChange={(v) =>
                                  updateIngredient(idx, "ingredientId", v)
                                }
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Select" />
                                </SelectTrigger>
                                <SelectContent>
                                  {ingredients.map((ing) => (
                                    <SelectItem
                                      key={ing.id}
                                      value={ing.id.toString()}
                                    >
                                      {ing.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="flex gap-2">
                              <div className="flex-1">
                                <Label className="text-xs">Qty</Label>
                                <Input
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateIngredient(
                                      idx,
                                      "quantity",
                                      e.target.value
                                    )
                                  }
                                  placeholder="0"
                                  className="text-sm"
                                />
                              </div>
                              <div className="flex-1">
                                <Label className="text-xs">Unit</Label>
                                <Select
                                  value={item.unit}
                                  onValueChange={(v) =>
                                    updateIngredient(idx, "unit", v)
                                  }
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Unit" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {units.map((u) => (
                                      <SelectItem
                                        key={u.id}
                                        value={u.id.toString()}
                                      >
                                        {u.symbol}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          </div>

                          {/* Options Row */}
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <Label className="text-xs">Waste %</Label>
                              <Input
                                value={item.wasteFactor}
                                onChange={(e) =>
                                  updateIngredient(
                                    idx,
                                    "wasteFactor",
                                    e.target.value
                                  )
                                }
                                placeholder="0"
                                className="text-sm"
                              />
                            </div>
                            <div>
                              <Label className="text-xs">Optional</Label>
                              <Select
                                value={item.isOptional?.toString() || "false"}
                                onValueChange={(v) =>
                                  updateIngredient(idx, "isOptional", v)
                                }
                              >
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="false">No</SelectItem>
                                  <SelectItem value="true">Yes</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>

                          {/* Notes and Actions */}
                          <div className="flex items-end gap-2">
                            <div className="flex-1">
                              <Label className="text-xs">Notes</Label>
                              <Input
                                value={item.notes}
                                onChange={(e) =>
                                  updateIngredient(idx, "notes", e.target.value)
                                }
                                placeholder="Notes..."
                                className="text-sm"
                              />
                            </div>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => removeIngredient(idx)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>

                          {cost > 0 && (
                            <div className="text-xs text-muted-foreground">
                              Cost: ETB {cost.toFixed(2)}
                            </div>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Step 3: Review */}
          {step === 3 && (
            <div className="space-y-4">
              {/* Dish Summary */}
              <Card>
                <CardContent className="p-3">
                  <div className="font-medium">{selectedDish?.name}</div>
                  <div className="text-sm text-muted-foreground">
                    Selling Price: ETB {selectedDish?.price || 0}
                  </div>
                </CardContent>
              </Card>

              {/* Ingredients Summary */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Ingredients</Label>
                {costs.ingredientsWithCost.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between items-center py-2 border-b text-sm"
                  >
                    <div>
                      <div className="font-medium">{item.name}</div>
                      <div className="text-muted-foreground text-xs">
                        {item.quantity} {item.unitName}
                        {item.isOptional && " • Optional"}
                        {item.wasteFactor > 0 &&
                          ` • ${item.wasteFactor * 100}% waste`}
                      </div>
                    </div>
                    <div className="font-medium">
                      ETB {item.cost.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Cost Summary */}
              <Card>
                <CardContent className="p-3 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Total Cost:</span>
                    <span className="font-medium">
                      ETB {costs.totalCost.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Profit Margin:</span>
                    <span
                      className={cn(
                        "font-medium",
                        profitPercentage > 30
                          ? "text-green-600"
                          : profitPercentage > 15
                            ? "text-yellow-600"
                            : "text-red-600"
                      )}
                    >
                      ETB {profitMargin.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Profit %:</span>
                    <span
                      className={cn(
                        "font-medium",
                        profitPercentage > 30
                          ? "text-green-600"
                          : profitPercentage > 15
                            ? "text-yellow-600"
                            : "text-red-600"
                      )}
                    >
                      {profitPercentage.toFixed(1)}%
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>

        {/* Navigation */}
        <div className="border-t p-4">
          <div className="flex gap-3">
            {step > 1 && (
              <Button
                variant="outline"
                onClick={() => setStep(step - 1)}
                className="flex-1"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
            )}

            {step < 3 ? (
              <Button
                onClick={() => setStep(step + 1)}
                disabled={
                  (step === 1 && !selectedDish) ||
                  (step === 2 && selectedIngredients.length === 0)
                }
                className="flex-1"
              >
                Continue
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button
                onClick={handleSaveRecipe}
                disabled={saving}
                className="flex-1"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                ) : null}
                {initialRecipe ? "Update Recipe" : "Create Recipe"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
