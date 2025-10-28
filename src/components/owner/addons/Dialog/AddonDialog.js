"use client";

import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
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
import axios from "axios";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SearchIcon, Plus, Trash2, Calculator, ChefHat, Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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

export function AddonDialog({ children, dishes = [], addon = null, ingredients = [], units = [] }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [selectedDishIds, setSelectedDishIds] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("basic"); // "basic" or "recipe"
  const [recipeIngredients, setRecipeIngredients] = useState([]);
  const { data: session } = useSession();
  const router = useRouter();

  const restaurantId = session?.user?.restaurantId;

  useEffect(() => {
    if (open) {
      if (addon) {
        setName(addon.name || "");
        setPrice(addon.price?.toString() || "");
        if (addon.dishes && Array.isArray(addon.dishes)) {
          setSelectedDishIds(addon.dishes.map((da) => da.dish.id));
        } else {
          setSelectedDishIds([]);
        }
        
        // Load existing recipe if available
        if (addon.AddOnRecipe && Array.isArray(addon.AddOnRecipe)) {
          setRecipeIngredients(
            addon.AddOnRecipe.map((recipe) => ({
              ingredientId: recipe.ingredientId.toString(),
              quantity: recipe.quantity.toString(),
              unitId: recipe.unitId.toString(),
              isOptional: recipe.isOptional || false,
              notes: recipe.notes || "",
              wasteFactor: recipe.wasteFactor || 0,
            }))
          );
        } else {
          setRecipeIngredients([]);
        }
      } else {
        setName("");
        setPrice("");
        setSelectedDishIds([]);
        setRecipeIngredients([]);
      }
      setActiveTab("basic");
    }
  }, [addon, open]);

  // Memoize filtered dishes to improve performance
  const filteredDishes = useMemo(() => {
    if (!searchQuery.trim()) {
      return dishes;
    }
    const lowercasedQuery = searchQuery.toLowerCase();
    return dishes.filter(dish =>
      dish.name.toLowerCase().includes(lowercasedQuery)
    );
  }, [dishes, searchQuery]);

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

  // Calculate total recipe cost with proper unit conversion
  const recipeCost = useMemo(() => {
    return recipeIngredients.reduce((total, item) => {
      if (!item.ingredientId || !item.quantity || !item.unitId) return total;
      
      const cost = calculateIngredientCost(
        item.ingredientId,
        item.quantity,
        item.unitId
      );
      return total + cost;
    }, 0);
  }, [recipeIngredients, ingredients, units]);

  const handleDishChange = (dishId, isChecked) => {
    setSelectedDishIds((prevIds) => {
      if (isChecked) {
        return [...prevIds, dishId];
      } else {
        return prevIds.filter((id) => id !== dishId);
      }
    });
  };

  // Recipe ingredient functions
  const addRecipeIngredient = () => {
    setRecipeIngredients([
      ...recipeIngredients,
      {
        ingredientId: "",
        quantity: "",
        unitId: "",
        isOptional: false,
        notes: "",
        wasteFactor: 0,
      },
    ]);
  };

  const updateRecipeIngredient = (index, field, value) => {
    const updatedIngredients = [...recipeIngredients];
    
    if (field === "quantity" || field === "wasteFactor") {
      if (value === "" || /^\d*\.?\d*$/.test(value)) {
        updatedIngredients[index][field] = value;
      }
    } else if (field === "isOptional") {
      updatedIngredients[index][field] = value === "true";
    } else {
      updatedIngredients[index][field] = value;
      
      // Auto-select compatible units when ingredient is selected
      if (field === "ingredientId" && value) {
        const ingredient = ingredients.find((i) => i.id === parseInt(value));
        if (ingredient) {
          const ingredientBaseUnit = units.find(u => u.id === ingredient.unitId);
          if (ingredientBaseUnit) {
            const compatibleUnits = units.filter(u => u.unitType === ingredientBaseUnit.unitType);
            if (compatibleUnits.length > 0 && !updatedIngredients[index].unitId) {
              updatedIngredients[index].unitId = ingredient.unitId.toString();
            }
          }
        }
      }
    }
    
    setRecipeIngredients(updatedIngredients);
  };

  const removeRecipeIngredient = (index) => {
    setRecipeIngredients(recipeIngredients.filter((_, i) => i !== index));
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

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Please enter a name for the add-on.");
      return;
    }

    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      toast.error("Please enter a valid price.");
      return;
    }

    // Validate recipe ingredients if on recipe tab
    if (activeTab === "recipe" && recipeIngredients.length > 0) {
      const invalidIngredients = recipeIngredients.filter(item => !isValidIngredient(item));
      if (invalidIngredients.length > 0) {
        toast.error("Please fill in all ingredient fields with valid quantities in the recipe tab.");
        setActiveTab("recipe");
        return;
      }
    }

    const payload = {
      name,
      price: parsedPrice,
      restaurantId,
      dishIds: selectedDishIds,
      recipeItems: recipeIngredients.map((item) => {
        const ingredient = ingredients.find(i => i.id === parseInt(item.ingredientId));
        let finalQuantity = parseFloat(item.quantity) || 0;
        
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
    };

    try {
      setIsLoading(true);
      const response = addon
        ? await axios.patch(`/api/admin/setup/addons/${addon.id}`, payload)
        : await axios.post("/api/admin/setup/addons/[id]", payload);

      if (response.data.success) {
        toast.success(addon ? "Add-on Updated" : "Add-on Created");
        setOpen(false);
        router.refresh();
      } else {
        toast.error(response.data.error || "Something went wrong.");
      }
    } catch (err) {
      toast.error(err.message || "Request failed.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-scroll">
        <DialogHeader>
          <DialogTitle className="text-popover-foreground">
            {addon ? "Edit Add-on" : "Add New Add-on"}
          </DialogTitle>
        </DialogHeader>
        
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="border bg-card rounded-full">
            <TabsTrigger value="basic" className={'w-1/2 rounded-full'}>Basic Info</TabsTrigger>
            <TabsTrigger value="recipe" className={'w-1/2 rounded-full'}>Recipe & Ingredients</TabsTrigger>
          </TabsList>
          
          <TabsContent value="basic" className="space-y-4 mt-4">
            <Input
              placeholder="Add-on Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              type="number"
              placeholder="Price"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
            <div className="space-y-2">
              <h3 className="font-medium text-sm text-popover-foreground">
                Attach to Dishes (Optional)
              </h3>
              <div className="relative">
                <SearchIcon className="absolute left-2.5 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search dishes..."
                  className="pl-8"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            
                <div className="grid grid-cols-2 gap-4">
                  {filteredDishes.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center col-span-2 mt-4">No dishes found.</p>
                  ) : (
                    filteredDishes.map((dish) => (
                      <div key={dish.id} className="flex items-center space-x-2">
                        <Checkbox
                          id={`dish-${dish.id}`}
                          checked={selectedDishIds.includes(dish.id)}
                          onCheckedChange={(checked) => handleDishChange(dish.id, checked)}
                        />
                        <Label htmlFor={`dish-${dish.id}`} className="text-sm">{dish.name}</Label>
                      </div>
                    ))
                  )}
                </div>
         
            </div>
          </TabsContent>
          
          <TabsContent value="recipe" className="space-y-4 mt-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Add-on Ingredients</Label>
                <p className="text-sm text-muted-foreground">
                  Define what ingredients this add-on uses
                </p>
              </div>
              <Button onClick={addRecipeIngredient} size="sm">
                <Plus className="w-4 h-4 mr-1" /> Add
              </Button>
            </div>

            {recipeIngredients.length === 0 ? (
              <Card className="border-2 border-dashed">
                <CardContent className="p-6 text-center">
                  <ChefHat className="w-8 h-8 mx-auto opacity-40 mb-2" />
                  <p className="text-muted-foreground">No ingredients added</p>
                  <p className="text-sm text-muted-foreground">
                    Add ingredients to track stock usage for this add-on
                  </p>
                </CardContent>
              </Card>
            ) : (
            
                <div className="space-y-3 pr-4 ">
                  {recipeIngredients.map((item, index) => {
                    const ingredient = ingredients.find((i) => i.id === parseInt(item.ingredientId));
                    const selectedUnit = units.find((u) => u.id === parseInt(item.unitId));
                    const baseUnit = ingredient ? units.find(u => u.id === ingredient.unitId) : null;
                    const compatibleUnits = getCompatibleUnits(item.ingredientId);
                    const isValid = isValidIngredient(item);
                    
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
                      <Card key={index} className={`p-3`}>
                        <div className="grid grid-cols-2 gap-2 mb-2">
                          <div>
                            <Label htmlFor={`ingredient-${index}`}>Ingredient</Label>
                            <Select
                              value={item.ingredientId}
                              onValueChange={(value) => updateRecipeIngredient(index, "ingredientId", value)}
                            >
                              <SelectTrigger id={`ingredient-${index}`}>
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
                                onChange={(e) => updateRecipeIngredient(index, "quantity", e.target.value)}
                                placeholder="0.00"
                              />
                            </div>
                            <div className="flex-1">
                              <Label htmlFor={`unit-${index}`}>Unit</Label>
                              <Select
                                value={item.unitId}
                                onValueChange={(value) => updateRecipeIngredient(index, "unitId", value)}
                                disabled={!item.ingredientId}
                              >
                                <SelectTrigger id={`unit-${index}`}>
                                  <SelectValue placeholder={item.ingredientId ? "Select unit" : ""} />
                                </SelectTrigger>
                                <SelectContent>
                                  {compatibleUnits.map((unit) => (
                                    <SelectItem key={unit.id} value={unit.id.toString()}>
                                      {unit.symbol} ({unit.name})
                                      {unit.id === baseUnit?.id && " (Base)"}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                        </div>

                        {/* Conversion and Cost Info */}
                        {item.ingredientId && item.unitId && baseUnit && selectedUnit && (
                          <div className="bg-blue-50 border border-blue-200 rounded p-2 mb-2">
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

                        <div className="flex justify-between items-center text-xs text-muted-foreground mt-2">
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-1">
                              <Checkbox
                                id={`optional-${index}`}
                                checked={item.isOptional}
                                onCheckedChange={(checked) => updateRecipeIngredient(index, "isOptional", checked.toString())}
                              />
                              <Label htmlFor={`optional-${index}`} className="text-xs">Optional</Label>
                            </div>
                          </div>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => removeRecipeIngredient(index)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </div>
                      </Card>
                    );
                  })}
                </div>
         
            )}

            {/* Cost Summary */}
            {recipeIngredients.length > 0 && (
              <Card className="bg-blue-50 border-blue-200">
                <CardContent className="p-3">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-blue-600" />
                      <span className="text-sm font-medium text-blue-800">Total Ingredient Cost</span>
                    </div>
                    <Badge variant="secondary" className="text-blue-800">
                      ETB {recipeCost.toFixed(2)}
                    </Badge>
                  </div>
                  {price && (
                    <div className="flex justify-between items-center mt-2 text-xs text-blue-700">
                      <span>Add-on Price:</span>
                      <span>ETB {parseFloat(price).toFixed(2)}</span>
                    </div>
                  )}
                  {price && recipeCost > 0 && (
                    <div className="flex justify-between items-center mt-1 text-xs text-blue-700">
                      <span>Profit Margin:</span>
                      <span>
                        ETB {(parseFloat(price) - recipeCost).toFixed(2)} (
                        {((parseFloat(price) - recipeCost) / parseFloat(price) * 100).toFixed(1)}%)
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>

        <Button
          className="bg-primary text-white w-full hover:bg-primary/90 mt-4"
          onClick={handleSubmit}
          disabled={isLoading}
        >
          {isLoading ? "Saving..." : (addon ? "Update Add-on" : "Create Add-on")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}