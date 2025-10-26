"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  Edit,
  Plus,
  Settings,
  Info,
} from "lucide-react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function convertUnit(quantity, fromUnitId, toUnitId, units) {
  if (!quantity || !fromUnitId || !toUnitId || !units?.length) return 0;

  try {
    const fromUnit = units.find(u => u.id === fromUnitId);
    const toUnit = units.find(u => u.id === toUnitId);
    
    if (!fromUnit || !toUnit) {
      console.warn(`Units not found: from=${fromUnitId}, to=${toUnitId}`);
      return quantity;
    }
    
    if (fromUnit.id === toUnit.id) return quantity;
    
    if (fromUnit.unitType !== toUnit.unitType) {
      console.warn(`Incompatible unit types: ${fromUnit.unitType} vs ${toUnit.unitType}`);
      return quantity;
    }

    let quantityInBase = quantity;
    if (!fromUnit.isBaseUnit && fromUnit.conversionFactor) {
      quantityInBase = quantity * fromUnit.conversionFactor;
    }

    if (!toUnit.isBaseUnit && toUnit.conversionFactor) {
      return quantityInBase / toUnit.conversionFactor;
    }

    return quantityInBase;
  } catch (error) {
    console.error("Unit conversion error:", error);
    return quantity;
  }
}

export default function RecipeBuilderDialog({
  open,
  onClose,
  dishes = [],
  units = [],
  ingredients = [],
  initialRecipe = null,
  onSaved = () => {},
}) {
  const [step, setStep] = useState(1);
  const [selectedDish, setSelectedDish] = useState(null);
  const [selectedIngredients, setSelectedIngredients] = useState([]);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("main"); // "main", "addons", "modifiers"

  // Reset when opening
  useEffect(() => {
    if (!open) return;

    if (initialRecipe) {
      setSelectedDish(initialRecipe.dish || initialRecipe.item);
      setSelectedIngredients(
        initialRecipe.recipeItems?.map((item) => ({
          ingredientId: item.ingredient.id.toString(),
          quantity: item.quantity.toString(),
          unit: item.unit.id.toString(),
          isOptional: item.isOptional || false,
          notes: item.notes || "",
          wasteFactor: item.wasteFactor || 0,
        })) || []
      );
    } else {
      setSelectedDish(null);
      setSelectedIngredients([]);
      setActiveTab("main");
    }
    setStep(1);
  }, [open, initialRecipe]);

  // Memoized ingredient + cost calculations
  const { totalCost, ingredientsWithCost } = useMemo(() => {
    const ingredientsWithCost = selectedIngredients.map((item) => {
      const ingredient = ingredients.find((i) => i.id === parseInt(item.ingredientId));
      const selectedUnit = units.find((u) => u.id === parseInt(item.unit));
      const quantity = parseFloat(item.quantity) || 0;

      if (!ingredient || !selectedUnit) {
        return {
          ...item,
          name: "",
          displayUnit: "",
          baseUnit: "",
          convertedQty: 0,
          cost: 0,
        };
      }

      const baseUnit = units.find(u => u.id === ingredient.unitId);
      
      if (!baseUnit) {
        return {
          ...item,
          name: ingredient.name,
          displayUnit: selectedUnit.symbol,
          baseUnit: "Unknown",
          convertedQty: 0,
          cost: 0,
        };
      }

      const quantityInBase = convertUnit(
        quantity,
        parseInt(item.unit),
        ingredient.unitId,
        units
      );

      const cost = quantityInBase * (ingredient.costPerUnit || 0);

      return {
        ...item,
        name: ingredient.name,
        displayUnit: selectedUnit.symbol,
        baseUnit: baseUnit.symbol,
        convertedQty: quantityInBase,
        cost,
      };
    });

    const totalCost = ingredientsWithCost.reduce((sum, item) => sum + item.cost, 0);
    return { totalCost, ingredientsWithCost };
  }, [selectedIngredients, ingredients, units]);

  const dishPrice = selectedDish?.price || 0;
  const profitMargin = dishPrice - totalCost;
  const profitPercentage = dishPrice > 0 ? (profitMargin / dishPrice) * 100 : 0;

  // Add / update / remove ingredients
  const addIngredient = () => {
    setSelectedIngredients([
      ...selectedIngredients,
      {
        ingredientId: "",
        quantity: "",
        unit: "",
        isOptional: false,
        notes: "",
        wasteFactor: 0,
      },
    ]);
  };

  const updateIngredient = (index, field, value) => {
    const updatedIngredients = [...selectedIngredients];
    
    if (field === "quantity" || field === "wasteFactor") {
      if (value === "" || /^\d*\.?\d*$/.test(value)) {
        updatedIngredients[index][field] = value;
      }
    } else if (field === "isOptional") {
      updatedIngredients[index][field] = value === "true";
    } else {
      updatedIngredients[index][field] = value;
      
      if (field === "ingredientId" && value) {
        const ingredient = ingredients.find((i) => i.id === parseInt(value));
        if (ingredient) {
          const ingredientBaseUnit = units.find(u => u.id === ingredient.unitId);
          if (ingredientBaseUnit) {
            const compatibleUnits = units.filter(u => u.unitType === ingredientBaseUnit.unitType);
            if (compatibleUnits.length > 0 && !updatedIngredients[index].unit) {
              updatedIngredients[index].unit = ingredient.unitId.toString();
            }
          }
        }
      }
    }
    
    setSelectedIngredients(updatedIngredients);
  };

  const removeIngredient = (index) => {
    setSelectedIngredients(selectedIngredients.filter((_, i) => i !== index));
  };

  // Get compatible units for an ingredient
  const getCompatibleUnits = (ingredientId) => {
    if (!ingredientId) return units;
    
    const ingredient = ingredients.find((i) => i.id === parseInt(ingredientId));
    if (!ingredient) return units;
    
    const ingredientBaseUnit = units.find(u => u.id === ingredient.unitId);
    if (!ingredientBaseUnit) return units;
    
    return units.filter(u => u.unitType === ingredientBaseUnit.unitType);
  };

  // Validation helpers
  const isValidIngredient = (item) => {
    return item.ingredientId && item.quantity && item.unit && parseFloat(item.quantity) > 0;
  };

  const canProceedToNextStep = () => {
    switch (step) {
      case 1:
        return !!selectedDish;
      case 2:
        return selectedIngredients.length > 0 && selectedIngredients.every(isValidIngredient);
      default:
        return true;
    }
  };

  // Save recipe
  const handleSaveRecipe = async () => {
    if (!selectedDish) {
      toast.error("Please select a dish");
      return;
    }

    if (selectedIngredients.length === 0) {
      toast.error("Add at least one ingredient");
      return;
    }

    const invalidIngredients = selectedIngredients.filter(item => !isValidIngredient(item));
    if (invalidIngredients.length > 0) {
      toast.error("Please fill in all ingredient fields with valid quantities");
      return;
    }

    try {
      setSaving(true);

      const recipeItems = selectedIngredients.map((item) => {
        const quantity = parseFloat(item.quantity) || 0;

        return {
          ingredientId: parseInt(item.ingredientId),
          quantity: quantity,
          unitId: parseInt(item.unit),
          isOptional: item.isOptional,
          notes: item.notes,
          wasteFactor: parseFloat(item.wasteFactor) || 0,
        };
      });

      const response = await fetch(`/api/admin/setup/recipe`, {
        method: initialRecipe ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipeItems, dishId: selectedDish.id }),
      });

      const data = await response.json();
      
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to save recipe");
      }

      toast.success(initialRecipe ? "Recipe updated successfully!" : "Recipe created successfully!");
      onSaved();
      onClose();
    } catch (error) {
      console.error("Error saving recipe:", error);
      toast.error(error.message || "Error saving recipe");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  const renderStepContent = () => {
    switch (step) {
      case 1:
        return (
          <div className="p-4 space-y-4">
            <Label htmlFor="dish-select">Select Dish</Label>
            <Select
              value={selectedDish?.id?.toString() || ""}
              onValueChange={(value) => 
                setSelectedDish(dishes.find((d) => d.id === parseInt(value)))
              }
            >
              <SelectTrigger id="dish-select">
                <SelectValue placeholder="Choose a dish" />
              </SelectTrigger>
              <SelectContent>
                {dishes.map((dish) => (
                  <SelectItem key={dish.id} value={dish.id.toString()}>
                    <div className="flex justify-between items-center w-full">
                      <span>{dish.name}</span>
                      <span className="text-muted-foreground ml-2">
                        ETB {dish.price}
                      </span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            {selectedDish && (
              <Card className="mt-4">
                <CardContent className="p-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold">{selectedDish.name}</h3>
                      {selectedDish.description && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {selectedDish.description}
                        </p>
                      )}
                      <p className="text-sm font-medium mt-2">
                        Selling Price: ETB {selectedDish.price}
                      </p>
                      {/* Show if dish has add-ons or modifiers */}
                      {(selectedDish.addOns?.length > 0 || selectedDish.modifierGroups?.length > 0) && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          {selectedDish.addOns?.length > 0 && (
                            <p>• {selectedDish.addOns.length} add-on(s) available</p>
                          )}
                          {selectedDish.modifierGroups?.length > 0 && (
                            <p>• {selectedDish.modifierGroups.length} modifier group(s) available</p>
                          )}
                        </div>
                      )}
                    </div>
                    {initialRecipe && (
                      <Badge variant="secondary" className="ml-2">
                        Editing
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        );

      case 2:
        return (
          <div className="p-4 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <Label>Main Dish Ingredients</Label>
                <p className="text-sm text-muted-foreground">
                  Define the base ingredients for {selectedDish?.name}
                </p>
              </div>
              <Button onClick={addIngredient} size="sm">
                <PlusCircle className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>

            {selectedIngredients.length === 0 ? (
              <div className="text-center text-muted-foreground py-6">
                <Calculator className="w-8 h-8 mx-auto opacity-40 mb-2" />
                <p>No ingredients yet</p>
                <p className="text-sm">Add ingredients to build your recipe</p>
              </div>
            ) : (
              selectedIngredients.map((item, index) => {
                const ingredient = ingredients.find((i) => i.id === parseInt(item.ingredientId));
                const selectedUnit = units.find((u) => u.id === parseInt(item.unit));
                const baseUnit = ingredient ? units.find(u => u.id === ingredient.unitId) : null;
                const compatibleUnits = getCompatibleUnits(item.ingredientId);
                const isValid = isValidIngredient(item);
                
                const convertedQty = ingredient && selectedUnit && baseUnit
                  ? convertUnit(
                      parseFloat(item.quantity) || 0,
                      selectedUnit.id,
                      baseUnit.id,
                      units
                    )
                  : 0;

                return (
                  <Card key={index} className={`p-3 ${!isValid ? 'border-warning ' : ''}`}>
                    <div className="grid grid-cols-2 gap-2 mb-2">
                      <div>
                        <Label htmlFor={`ingredient-${index}`}>Ingredient</Label>
                        <Select
                          value={item.ingredientId}
                          onValueChange={(value) => updateIngredient(index, "ingredientId", value)}
                        >
                          <SelectTrigger id={`ingredient-${index}`} className={!item.ingredientId ? 'border-warning' : ''}>
                            <SelectValue placeholder="Select ingredient" />
                          </SelectTrigger>
                          <SelectContent>
                            {ingredients.map((ingredient) => (
                              <SelectItem key={ingredient.id} value={ingredient.id.toString()}>
                                {ingredient.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="flex gap-2">
                        <div className="flex-1">
                          <Label htmlFor={`quantity-${index}`}>Quantity</Label>
                          <Input
                            id={`quantity-${index}`}
                            value={item.quantity}
                            onChange={(e) => updateIngredient(index, "quantity", e.target.value)}
                            placeholder="0.00"
                            className={!item.quantity || parseFloat(item.quantity) <= 0 ? 'border-warning' : ''}
                          />
                        </div>
                        <div className="flex-1">
                          <Label htmlFor={`unit-${index}`}>Unit</Label>
                          <Select
                            value={item.unit}
                            onValueChange={(value) => updateIngredient(index, "unit", value)}
                            disabled={!item.ingredientId}
                          >
                            <SelectTrigger id={`unit-${index}`} className={!item.unit ? 'border-warning' : ''}>
                              <SelectValue placeholder={item.ingredientId ? "Select unit" : ""} />
                            </SelectTrigger>
                            <SelectContent>
                              {compatibleUnits.map((unit) => (
                                <SelectItem key={unit.id} value={unit.id.toString()}>
                                  {unit.symbol} {unit.isBaseUnit && "(Base)"}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="col-span-2 flex justify-between items-center text-xs text-muted-foreground mt-1">
                        <span>
                          {item.quantity} {selectedUnit?.symbol || ""} → {convertedQty.toFixed(4)} {baseUnit?.symbol || ""}
                          {ingredient && (
                            <span className="ml-2">(Cost: ETB {((convertedQty * (ingredient.costPerUnit || 0)) || 0).toFixed(2)})</span>
                          )}
                        </span>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => removeIngredient(index)}
                          aria-label="Remove ingredient"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })
            )}

            {/* Note about add-ons and modifiers */}
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="p-3">
                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-blue-600 mt-0.5" />
                  <div className="text-sm text-blue-700">
                    <p className="font-medium">Note about Add-ons & Modifiers</p>
                    <p>Add-ons and modifiers are managed separately in the menu setup. Their ingredient costs are automatically calculated when added to orders.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        );

      case 3:
        return (
          <div className="p-4 space-y-4 overflow-y-auto">
            {/* Dish Summary */}
            <Card>
              <CardContent className="p-3">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-medium">{selectedDish?.name}</div>
                    <div className="text-sm text-muted-foreground">
                      Selling Price: ETB {selectedDish?.price?.toFixed(2) || "0.00"}
                    </div>
                  </div>
                  {initialRecipe && (
                    <Badge variant="secondary">
                      <Edit className="w-3 h-3 mr-1" />
                      Editing
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Ingredients List */}
            <div className="space-y-2">
              <Label>Recipe Ingredients</Label>
              {ingredientsWithCost.map((item, index) => (
                <Card key={index} className="p-3">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="font-medium">{item.name}</span>
                      <div className="text-sm text-muted-foreground">
                        {item.quantity} {item.displayUnit} → {item.convertedQty.toFixed(4)} {item.baseUnit}
                        {item.isOptional && (
                          <Badge variant="outline" className="ml-2 text-xs">
                            Optional
                          </Badge>
                        )}
                      </div>
                    </div>
                    <span className="font-medium">ETB {item.cost.toFixed(2)}</span>
                  </div>
                </Card>
              ))}
            </div>

            {/* Cost Analysis */}
            <Card>
              <CardContent className="p-3 space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Total Cost:</span>
                  <span className="font-medium">ETB {totalCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Profit:</span>
                  <span className="font-medium">ETB {profitMargin.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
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
                    {profitPercentage.toFixed(1)}%
                  </span>
                </div>
                
                {/* Profitability Indicator */}
                <div className="mt-3 pt-2 border-t">
                  <div className="flex items-center justify-between text-xs">
                    <span>Profitability:</span>
                    <Badge
                      variant={
                        profitPercentage > 30
                          ? "default"
                          : profitPercentage > 15
                          ? "secondary"
                          : "destructive"
                      }
                    >
                      {profitPercentage > 30
                        ? "Excellent"
                        : profitPercentage > 15
                        ? "Good"
                        : "Low"}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="bg-card rounded-lg w-full max-w-md max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">
            {initialRecipe ? "Edit Recipe" : "Create Recipe"}
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close dialog">
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Steps Indicator */}
        <div className="flex justify-center p-4 border-b">
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((stepNumber) => (
              <div key={stepNumber} className="flex items-center">
                <div
                  className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium",
                    step === stepNumber 
                      ? "bg-primary text-white" 
                      : "border text-muted-foreground"
                  )}
                >
                  {stepNumber}
                </div>
                {stepNumber < 3 && (
                  <div 
                    className={cn(
                      "w-8 h-1 mx-1", 
                      step > stepNumber ? "bg-primary" : "bg-border"
                    )} 
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Step Content */}
        {renderStepContent()}

        {/* Footer Navigation */}
        <div className="p-4 border-t flex gap-2">
          {step > 1 && (
            <Button 
              variant="outline" 
              onClick={() => setStep(step - 1)} 
              className="flex-1"
            >
              <ChevronLeft className="w-4 h-4 mr-1" /> Back
            </Button>
          )}
          {step < 3 ? (
            <Button
              onClick={() => setStep(step + 1)}
              disabled={!canProceedToNextStep()}
              className="flex-1"
            >
              {step === 2 ? "Review" : "Continue"} <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          ) : (
            <Button 
              onClick={handleSaveRecipe} 
              disabled={saving} 
              className="flex-1"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin mr-1" />}
              {initialRecipe ? "Update Recipe" : "Create Recipe"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}