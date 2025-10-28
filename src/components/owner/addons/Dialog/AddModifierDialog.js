"use client";

import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import axios from "axios";
import { useRouter } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  SearchIcon,
  Plus,
  Trash2,
  ChefHat,
  Utensils,
  Settings,
  Info,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";

// Add the same convertUnit function from RecipeBuilder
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

export function AddModifierGroupDialog({
  children,
  dishes = [],
  existingGroup = null,
  ingredients = [],
  units = [],
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("basic");
  const [formData, setFormData] = useState({
    name: "",
    required: false,
    minSelect: 0,
    maxSelect: 1,
    options: [{ name: "", price: "", recipeItems: [] }],
  });
  const [selectedDishIds, setSelectedDishIds] = useState([]);
  const { data: session } = useSession();

  const restaurantId = session?.user?.restaurantId;

  useEffect(() => {
    if (open && existingGroup) {
      setFormData({
        name: existingGroup.name || "",
        required: existingGroup.required || false,
        minSelect: existingGroup.minSelect || 0,
        maxSelect: existingGroup.maxSelect || 1,
        options: existingGroup.options?.length
          ? existingGroup.options.map((opt) => ({
              name: opt.name,
              price: opt.price,
              id: opt.id,
              recipeItems:
                opt.ModifierOptionRecipe?.map((recipe) => ({
                  ingredientId: recipe.ingredientId.toString(),
                  quantity: recipe.quantity.toString(),
                  unitId: recipe.unitId.toString(),
                  isOptional: recipe.isOptional || false,
                  notes: recipe.notes || "",
                  wasteFactor: recipe.wasteFactor || 0,
                })) || [],
            }))
          : [{ name: "", price: "", recipeItems: [] }],
      });
      if (existingGroup.dishes && Array.isArray(existingGroup.dishes)) {
        setSelectedDishIds(existingGroup.dishes.map((d) => d.dishId));
      } else {
        setSelectedDishIds([]);
      }
    } else if (!open && !existingGroup) {
      setFormData({
        name: "",
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [{ name: "", price: "", recipeItems: [] }],
      });
      setSelectedDishIds([]);
      setActiveTab("basic");
      setSearchQuery("");
    }
  }, [open, existingGroup]);

  const filteredDishes = useMemo(() => {
    if (!searchQuery.trim()) {
      return dishes;
    }
    const lowercasedQuery = searchQuery.toLowerCase();
    return dishes.filter((dish) =>
      dish.name.toLowerCase().includes(lowercasedQuery)
    );
  }, [dishes, searchQuery]);

  // Get selected dishes for display
  const selectedDishes = useMemo(() => {
    return dishes.filter((dish) => selectedDishIds.includes(dish.id));
  }, [dishes, selectedDishIds]);

  // Enhanced cost calculation with unit conversion
  const calculateIngredientCost = (ingredientId, quantity, unitId) => {
    const ingredient = ingredients.find((i) => i.id === parseInt(ingredientId));
    if (!ingredient || !quantity) return 0;

    const baseUnit = units.find(u => u.id === ingredient.unitId);
    if (!baseUnit) return 0;

    // Convert quantity to base unit for cost calculation
    let quantityInBaseUnit;
    if (parseInt(unitId) === baseUnit.id) {
      quantityInBaseUnit = parseFloat(quantity);
    } else {
      quantityInBaseUnit = convertUnit(quantity, parseInt(unitId), baseUnit.id, units);
      if (quantityInBaseUnit === null) return 0;
    }

    return quantityInBaseUnit * (ingredient.costPerUnit || 0);
  };

  const calculateOptionCost = (recipeItems) => {
    return recipeItems.reduce((total, item) => {
      if (!item.ingredientId || !item.quantity || !item.unitId) return total;
      
      const cost = calculateIngredientCost(
        item.ingredientId,
        item.quantity,
        item.unitId
      );
      return total + cost;
    }, 0);
  };

  const updateOption = (index, field, value) => {
    const newOptions = [...formData.options];
    newOptions[index][field] = value;
    setFormData({ ...formData, options: newOptions });
  };

  const addOption = () => {
    setFormData({
      ...formData,
      options: [...formData.options, { name: "", price: "", recipeItems: [] }],
    });
  };

  const removeOption = (index) => {
    if (formData.options.length > 1) {
      const newOptions = formData.options.filter((_, i) => i !== index);
      setFormData({ ...formData, options: newOptions });
    }
  };

  const addRecipeIngredient = (optionIndex) => {
    const newOptions = [...formData.options];
    newOptions[optionIndex].recipeItems.push({
      ingredientId: "",
      quantity: "",
      unitId: "",
      isOptional: false,
      notes: "",
      wasteFactor: 0,
    });
    setFormData({ ...formData, options: newOptions });
  };

  const updateRecipeIngredient = (
    optionIndex,
    ingredientIndex,
    field,
    value
  ) => {
    const newOptions = [...formData.options];
    const recipeItems = [...newOptions[optionIndex].recipeItems];

    if (field === "quantity" || field === "wasteFactor") {
      if (value === "" || /^\d*\.?\d*$/.test(value)) {
        recipeItems[ingredientIndex][field] = value;
      }
    } else if (field === "isOptional") {
      recipeItems[ingredientIndex][field] = value === "true";
    } else {
      recipeItems[ingredientIndex][field] = value;

      if (field === "ingredientId" && value) {
        const ingredient = ingredients.find((i) => i.id === parseInt(value));
        if (ingredient) {
          const ingredientBaseUnit = units.find(
            (u) => u.id === ingredient.unitId
          );
          if (ingredientBaseUnit) {
            const compatibleUnits = units.filter(
              (u) => u.unitType === ingredientBaseUnit.unitType
            );
            if (
              compatibleUnits.length > 0 &&
              !recipeItems[ingredientIndex].unitId
            ) {
              recipeItems[ingredientIndex].unitId =
                ingredient.unitId.toString();
            }
          }
        }
      }
    }

    newOptions[optionIndex].recipeItems = recipeItems;
    setFormData({ ...formData, options: newOptions });
  };

  const removeRecipeIngredient = (optionIndex, ingredientIndex) => {
    const newOptions = [...formData.options];
    newOptions[optionIndex].recipeItems = newOptions[
      optionIndex
    ].recipeItems.filter((_, i) => i !== ingredientIndex);
    setFormData({ ...formData, options: newOptions });
  };

  const getCompatibleUnits = (ingredientId) => {
    if (!ingredientId) return units;
    const ingredient = ingredients.find((i) => i.id === parseInt(ingredientId));
    if (!ingredient) return units;
    const ingredientBaseUnit = units.find((u) => u.id === ingredient.unitId);
    if (!ingredientBaseUnit) return units;
    return units.filter((u) => u.unitType === ingredientBaseUnit.unitType);
  };

  const isValidIngredient = (item) => {
    if (!item.ingredientId || !item.quantity || !item.unitId) return false;
    
    const quantity = parseFloat(item.quantity);
    if (isNaN(quantity) || quantity <= 0) return false;

    // Check if unit conversion is possible
    const ingredient = ingredients.find(i => i.id === parseInt(item.ingredientId));
    if (!ingredient) return false;

    const baseUnit = units.find(u => u.id === ingredient.unitId);
    if (!baseUnit) return false;

    if (parseInt(item.unitId) !== baseUnit.id) {
      const converted = convertUnit(item.quantity, parseInt(item.unitId), baseUnit.id, units);
      if (converted === null) return false;
    }

    return true;
  };

  const handleDishChange = (dishId, isChecked) => {
    setSelectedDishIds((prevIds) => {
      if (isChecked) {
        return [...prevIds, dishId];
      } else {
        return prevIds.filter((id) => id !== dishId);
      }
    });
  };

  const removeSelectedDish = (dishId) => {
    setSelectedDishIds((prev) => prev.filter((id) => id !== dishId));
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      toast.error("Group name is required.");
      return;
    }

    const hasValidOptions = formData.options.some((opt) => opt.name.trim());
    if (!hasValidOptions) {
      toast.error("Please add at least one option with a name.");
      return;
    }

    const min = Number(formData.minSelect);
    const max = Number(formData.maxSelect);
    if (min > max) {
      toast.error("Min select cannot be greater than max select.");
      return;
    }

    for (const option of formData.options) {
      for (const item of option.recipeItems) {
        if (!isValidIngredient(item)) {
          toast.error(
            `Invalid ingredient configuration for option "${option.name}". Please check units and quantities.`
          );
          setActiveTab("recipes");
          return;
        }
      }
    }

    const url = existingGroup
      ? `/api/admin/setup/modifiers/${existingGroup.id}`
      : `/api/admin/setup/modifiers/[id]/`;
    const method = existingGroup ? axios.patch : axios.post;

    try {
      setIsLoading(true);
      const payload = {
        name: formData.name.trim(),
        required: formData.required,
        minSelect: Number(formData.minSelect),
        maxSelect: Number(formData.maxSelect),
        dishIds: selectedDishIds,
        options: formData.options
          .filter((o) => o.name.trim())
          .map((o) => ({
            name: o.name.trim(),
            price: parseFloat(o.price || "0"),
            recipeItems: o.recipeItems.map((item) => {
              const ingredient = ingredients.find(i => i.id === parseInt(item.ingredientId));
              let finalQuantity = parseFloat(item.quantity);
              
              // Convert to base unit if necessary
              if (ingredient && parseInt(item.unitId) !== ingredient.unitId) {
                const converted = convertUnit(item.quantity, parseInt(item.unitId), ingredient.unitId, units);
                if (converted !== null) {
                  finalQuantity = converted;
                }
              }

              return {
                ingredientId: parseInt(item.ingredientId),
                quantity: finalQuantity,
                unitId: ingredient ? ingredient.unitId : parseInt(item.unitId),
                isOptional: item.isOptional,
                notes: item.notes,
                wasteFactor: parseFloat(item.wasteFactor) || 0,
              };
            }),
            ...(o.id && { id: o.id }),
          })),
        restaurantId,
      };

      await method(url, payload);
      toast.success(
        existingGroup ? "Modifier group updated" : "Modifier group created"
      );
      setOpen(false);
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error("Failed to save modifier group");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto bg-card">
        <DialogHeader>
          <DialogTitle className="text-popover-foreground flex items-center gap-2">
            <Settings className="w-5 h-5" />
            {existingGroup ? "Edit Modifier Group" : "Create Modifier Group"}
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="bg-card/50 border rounded-full w-full">
            <TabsTrigger value="basic" className="flex items-center gap-2 rounded-full">
              <Utensils className="w-4 h-4" />
              Basic Info
            </TabsTrigger>
            <TabsTrigger value="recipes" className="flex items-center gap-2 rounded-full">
              <ChefHat className="w-4 h-4" />
              Option Recipes
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-6 mt-4">
            {/* ... (Basic Info tab remains the same) ... */}
            {/* Group Name */}
            <div className="space-y-2">
              <Label htmlFor="group-name">Group Name</Label>
              <Input
                id="group-name"
                placeholder="e.g., Spice Level, Size, Toppings"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
              />
            </div>

            {/* Selection Rules */}
            <div className="grid grid-cols-3 gap-4">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="required"
                  checked={formData.required}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, required: checked })
                  }
                />
                <Label htmlFor="required" className="text-sm">
                  Required
                </Label>
              </div>
              <div className="space-y-1">
                <Label htmlFor="min-select" className="text-sm">
                  Min Select
                </Label>
                <Input
                  id="min-select"
                  type="number"
                  min="0"
                  value={formData.minSelect}
                  onChange={(e) =>
                    setFormData({ ...formData, minSelect: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="max-select" className="text-sm">
                  Max Select
                </Label>
                <Input
                  id="max-select"
                  type="number"
                  min="1"
                  value={formData.maxSelect}
                  onChange={(e) =>
                    setFormData({ ...formData, maxSelect: e.target.value })
                  }
                />
              </div>
            </div>

            <Separator />

            {/* Dish Selection */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-medium">
                  Attach to Dishes
                </Label>
                <Badge variant="outline">
                  {selectedDishIds.length} selected
                </Badge>
              </div>

              {/* Selected Dishes Display */}
              {selectedDishes.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-sm text-muted-foreground">
                    Currently attached to:
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {selectedDishes.map((dish) => (
                      <Badge key={dish.id} variant="secondary" className="pl-2">
                        {dish.name}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-4 w-4 p-0 ml-1 hover:bg-destructive hover:text-destructive-foreground"
                          onClick={() => removeSelectedDish(dish.id)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </Badge>
                    ))}
                  </div>
                  <Separator />
                </div>
              )}

              {/* Dish Search and Selection */}
              {!existingGroup && (
                <>
                  <div className="relative">
                    <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search dishes to add..."
                      className="pl-9"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <ScrollArea className="h-48 border rounded-lg">
                    <div className="p-4 space-y-2">
                      {filteredDishes.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-4">
                          {searchQuery
                            ? "No dishes found"
                            : "No dishes available"}
                        </p>
                      ) : (
                        filteredDishes.map((dish) => (
                          <div
                            key={dish.id}
                            className="flex items-center space-x-3 p-2 rounded-lg hover:bg-accent transition-colors"
                          >
                            <Checkbox
                              id={`dish-${dish.id}`}
                              checked={selectedDishIds.includes(dish.id)}
                              onCheckedChange={(checked) =>
                                handleDishChange(dish.id, checked)
                              }
                            />
                            <Label
                              htmlFor={`dish-${dish.id}`}
                              className="flex-1 cursor-pointer"
                            >
                              {dish.name}
                            </Label>
                            {dish.category && (
                              <Badge variant="outline" className="text-xs">
                                {dish.category}
                              </Badge>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </>
              )}
            </div>

            <Separator />

            {/* Options Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-medium">
                  Modifier Options
                </Label>
                <Badge variant="outline">
                  {formData.options.length} options
                </Badge>
              </div>

              <div className="space-y-3">
                {formData.options.map((opt, idx) => (
                  <Card key={idx} className="p-4 border-2">
                    <div className="flex items-start gap-3 mb-3">
                      <div className="flex-1 grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label
                            htmlFor={`option-name-${idx}`}
                            className="text-sm"
                          >
                            Option Name
                          </Label>
                          <Input
                            id={`option-name-${idx}`}
                            placeholder="e.g., Mild, Large, Extra Cheese"
                            value={opt.name}
                            onChange={(e) =>
                              updateOption(idx, "name", e.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label
                            htmlFor={`option-price-${idx}`}
                            className="text-sm"
                          >
                            Additional Price
                          </Label>
                          <div className="relative">
                           
                            <Input
                              id={`option-price-${idx}`}
                              type="number"
                              placeholder="0.00"
                              className="pl-9"
                              value={opt.price}
                              onChange={(e) =>
                                updateOption(idx, "price", e.target.value)
                              }
                            />
                          </div>
                        </div>
                      </div>
                      {formData.options.length > 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeOption(idx)}
                          className="mt-6 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    {/* Option Summary */}
                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-4">
                        {opt.recipeItems.length > 0 && (
                          <Badge variant="secondary">
                            {opt.recipeItems.length} ingredient(s)
                          </Badge>
                        )}
                        {opt.recipeItems.length > 0 && (
                          <span className="text-muted-foreground">
                            Recipe cost: ETB{" "}
                            {calculateOptionCost(opt.recipeItems).toFixed(2)}
                          </span>
                        )}
                      </div>
                      {opt.recipeItems.length === 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setActiveTab("recipes");
                            setTimeout(() => {
                              document
                                .getElementById(`option-${idx}`)
                                ?.scrollIntoView({ behavior: "smooth" });
                            }, 100);
                          }}
                        >
                          <ChefHat className="w-3 h-3 mr-1" />
                          Add Recipe
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>

              <Button variant="outline" className="w-full" onClick={addOption}>
                <Plus className="w-4 h-4 mr-2" />
                Add Option
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="recipes" className="space-y-6 mt-4">
            <div className="space-y-6">
              {formData.options.map((option, optionIndex) => (
                <Card
                  key={optionIndex}
                  id={`option-${optionIndex}`}
                  className="p-6"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h4 className="font-semibold text-lg flex items-center gap-2">
                        <ChefHat className="w-5 h-5 text-primary" />
                        {option.name || `Option ${optionIndex + 1}`}
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        Define the ingredient composition for this modifier
                        option
                      </p>
                    </div>
                    <Button
                      onClick={() => addRecipeIngredient(optionIndex)}
                      size="sm"
                      disabled={!option.name.trim()}
                    >
                      <Plus className="w-4 h-4 mr-1" /> Add Ingredient
                    </Button>
                  </div>

                  {option.recipeItems.length === 0 ? (
                    <Card className="border-2 border-dashed bg-muted/20">
                      <CardContent className="p-8 text-center">
                        <ChefHat className="w-12 h-12 mx-auto opacity-40 mb-3" />
                        <p className="text-muted-foreground font-medium">
                          No ingredients added
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                          Add ingredients to track stock usage and costs
                        </p>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-4">
                      {option.recipeItems.map((item, ingredientIndex) => {
                        const ingredient = ingredients.find(
                          (i) => i.id === parseInt(item.ingredientId)
                        );
                        const compatibleUnits = getCompatibleUnits(
                          item.ingredientId
                        );
                        const baseUnit = ingredient ? units.find(u => u.id === ingredient.unitId) : null;
                        const selectedUnit = units.find(u => u.id === parseInt(item.unitId));
                        
                        // Calculate cost using proper unit conversion
                        const ingredientCost = calculateIngredientCost(
                          item.ingredientId,
                          item.quantity,
                          item.unitId
                        );

                        // Show conversion info
                        const convertedQty = ingredient && selectedUnit && baseUnit
                          ? convertUnit(
                              parseFloat(item.quantity) || 0,
                              selectedUnit.id,
                              baseUnit.id,
                              units
                            )
                          : 0;

                        return (
                          <Card key={ingredientIndex} className="p-4 border-2">
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-3">
                              {/* Ingredient Selection */}
                              <div className="md:col-span-2">
                                <Label className="text-sm">Ingredient</Label>
                                <Select
                                  value={item.ingredientId}
                                  onValueChange={(value) =>
                                    updateRecipeIngredient(
                                      optionIndex,
                                      ingredientIndex,
                                      "ingredientId",
                                      value
                                    )
                                  }
                                >
                                  <SelectTrigger>
                                    <SelectValue placeholder="Select ingredient" />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {ingredients.map((ingredient) => (
                                      <SelectItem
                                        key={ingredient.id}
                                        value={ingredient.id.toString()}
                                      >
                                        {ingredient.name}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>

                              {/* Quantity and Unit */}
                              <div>
                                <Label className="text-sm">Quantity</Label>
                                <Input
                                  value={item.quantity}
                                  onChange={(e) =>
                                    updateRecipeIngredient(
                                      optionIndex,
                                      ingredientIndex,
                                      "quantity",
                                      e.target.value
                                    )
                                  }
                                  placeholder="0.00"
                                />
                              </div>
                              <div>
                                <Label className="text-sm">Unit</Label>
                                <Select
                                  value={item.unitId}
                                  onValueChange={(value) =>
                                    updateRecipeIngredient(
                                      optionIndex,
                                      ingredientIndex,
                                      "unitId",
                                      value
                                    )
                                  }
                                  disabled={!item.ingredientId}
                                >
                                  <SelectTrigger>
                                    <SelectValue
                                      placeholder={
                                        item.ingredientId
                                          ? "Select unit"
                                          : "Choose ingredient first"
                                      }
                                    />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {compatibleUnits.map((unit) => (
                                      <SelectItem
                                        key={unit.id}
                                        value={unit.id.toString()}
                                      >
                                        {unit.symbol} ({unit.name})
                                        {unit.id === baseUnit?.id && " (Base)"}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>

                            {/* Conversion and Cost Info */}
                            {item.ingredientId && item.unitId && baseUnit && selectedUnit && (
                              <div className="bg-blue-50 border border-blue-200 rounded p-2 mb-3">
                                <div className="flex justify-between items-center text-xs text-blue-700">
                                  <span>
                                    <strong>Conversion:</strong> {item.quantity} {selectedUnit.symbol} → {convertedQty.toFixed(4)} {baseUnit.symbol}
                                  </span>
                                  <span>
                                    <strong>Cost:</strong> ETB {ingredientCost.toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            )}

                            {/* Ingredient Details */}
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-4 text-sm">
                                <div className="flex items-center gap-2">
                                  <Checkbox
                                    id={`optional-${optionIndex}-${ingredientIndex}`}
                                    checked={item.isOptional}
                                    onCheckedChange={(checked) =>
                                      updateRecipeIngredient(
                                        optionIndex,
                                        ingredientIndex,
                                        "isOptional",
                                        checked.toString()
                                      )
                                    }
                                  />
                                  <Label
                                    htmlFor={`optional-${optionIndex}-${ingredientIndex}`}
                                    className="text-sm"
                                  >
                                    Optional
                                  </Label>
                                </div>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  removeRecipeIngredient(
                                    optionIndex,
                                    ingredientIndex
                                  )
                                }
                                className="text-destructive hover:text-destructive"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}

                  {/* Total Cost Summary */}
                  {option.recipeItems.length > 0 && (
                    <Card className="bg-primary/5 border-primary/20 mt-4">
                      <CardContent className="p-4">
                        <div className="flex justify-between items-center">
                          <div>
                            <p className="font-semibold text-primary">
                              Total Option Cost
                            </p>
                            <p className="text-sm text-muted-foreground">
                              Based on current ingredient selections
                            </p>
                          </div>
                          <Badge
                            variant="default"
                            className="text-lg px-3 py-1"
                          >
                            ETB{" "}
                            {calculateOptionCost(option.recipeItems).toFixed(2)}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="flex gap-2 sm:gap-0">
          <Button
            onClick={handleSubmit}
            disabled={isLoading}
            className="w-full sm:w-auto ml-auto"
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
                Saving...
              </>
            ) : existingGroup ? (
              "Update Group"
            ) : (
              "Create Group"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}