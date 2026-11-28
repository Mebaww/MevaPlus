"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Calculator, ChefHat, Plus, SearchIcon, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, getApiErrorMessage } from "@/lib/api-client";
import { convertUnit } from "@/lib/unitConversions";
import type {
  AddOnWriteResponse,
  CreateAddOnRequest,
} from "@/types/api-contracts";
import type { SetupAddon } from "@/types/addons";
import type {
  InventoryIngredient,
  InventoryUnit,
  RecipeItemDraft,
} from "@/types/inventory";

interface AddonDialogProps {
  children: ReactNode;
  dishes?: Array<{ id: number; name: string }>;
  addon?: SetupAddon | null;
  ingredients?: InventoryIngredient[];
  units?: InventoryUnit[];
  onUpdate?: () => void;
  asChild?: boolean;
}

export function AddonDialog({
  children,
  dishes = [],
  addon = null,
  ingredients = [],
  units = [],
  onUpdate,
}: AddonDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [selectedDishIds, setSelectedDishIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("basic");
  const [recipeIngredients, setRecipeIngredients] = useState<RecipeItemDraft[]>(
    []
  );
  const { data: session } = useSession();
  const router = useRouter();

  const restaurantId = session?.user?.restaurantId;

  useEffect(() => {
    if (!open) return;

    if (addon) {
      setName(addon.name || "");
      setPrice(addon.price !== undefined ? addon.price.toString() : "");
      if (addon.dishes && Array.isArray(addon.dishes)) {
        setSelectedDishIds(addon.dishes.map((relation) => relation.dish.id));
      } else {
        setSelectedDishIds([]);
      }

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
  }, [addon, open]);

  const filteredDishes = useMemo(() => {
    if (!searchQuery.trim()) return dishes;
    const query = searchQuery.toLowerCase();
    return dishes.filter((dish) => dish.name.toLowerCase().includes(query));
  }, [dishes, searchQuery]);

  const calculateIngredientCost = (
    ingredientId: number | string,
    quantity: number | string,
    unitId: number | string
  ): number => {
    const ingredient = ingredients.find(
      (item) => item.id === Number(ingredientId)
    );
    if (!ingredient || !quantity) return 0;

    const baseUnit = units.find((unit) => unit.id === ingredient.unitId);
    if (!baseUnit) return 0;

    const quantityInBaseUnit =
      Number(unitId) === baseUnit.id
        ? parseFloat(String(quantity))
        : convertUnit(quantity, unitId, baseUnit.id, units);

    return quantityInBaseUnit * (ingredient.costPerUnit || 0);
  };

  const recipeCost = useMemo(
    () =>
      recipeIngredients.reduce((total, item) => {
        if (!item.ingredientId || !item.quantity || !item.unitId) return total;
        return (
          total +
          calculateIngredientCost(item.ingredientId, item.quantity, item.unitId)
        );
      }, 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recipeIngredients, ingredients, units]
  );

  const handleDishChange = (dishId: number, isChecked: boolean) => {
    setSelectedDishIds((prevIds) =>
      isChecked
        ? [...prevIds, dishId]
        : prevIds.filter((id) => id !== dishId)
    );
  };

  const addRecipeIngredient = () => {
    setRecipeIngredients((prev) => [
      ...prev,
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

  const updateRecipeIngredient = (
    index: number,
    field: keyof RecipeItemDraft,
    value: string | boolean
  ) => {
    setRecipeIngredients((prev) => {
      const next = [...prev];
      const item = { ...next[index] };

      if (field === "quantity") {
        if (typeof value === "string" && /^\d*\.?\d*$/.test(value)) {
          item.quantity = value;
        }
      } else if (field === "isOptional") {
        item.isOptional = value === true || value === "true";
      } else {
        item[field] = value as never;

        if (field === "ingredientId" && typeof value === "string" && value) {
          const ingredient = ingredients.find(
            (entry) => entry.id === parseInt(value, 10)
          );
          if (ingredient && !item.unitId) {
            item.unitId = ingredient.unitId.toString();
          }
        }
      }

      next[index] = item;
      return next;
    });
  };

  const removeRecipeIngredient = (index: number) => {
    setRecipeIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  const getCompatibleUnits = (ingredientId: string): InventoryUnit[] => {
    if (!ingredientId) return units;

    const ingredient = ingredients.find(
      (item) => item.id === parseInt(ingredientId, 10)
    );
    if (!ingredient) return units;

    const ingredientBaseUnit = units.find(
      (unit) => unit.id === ingredient.unitId
    );
    if (!ingredientBaseUnit) return units;

    return units.filter(
      (unit) => unit.unitType === ingredientBaseUnit.unitType
    );
  };

  const isValidIngredient = (item: RecipeItemDraft): boolean => {
    if (!item.ingredientId || !item.quantity || !item.unitId) return false;

    const quantity = parseFloat(item.quantity);
    if (Number.isNaN(quantity) || quantity <= 0) return false;

    const ingredient = ingredients.find(
      (entry) => entry.id === parseInt(item.ingredientId, 10)
    );
    if (!ingredient) return false;

    const baseUnit = units.find((unit) => unit.id === ingredient.unitId);
    if (!baseUnit) return false;

    if (parseInt(item.unitId, 10) !== baseUnit.id) {
      const converted = convertUnit(
        item.quantity,
        parseInt(item.unitId, 10),
        baseUnit.id,
        units
      );
      if (!converted) return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error("Please enter a name for the add-on.");
      return;
    }

    const parsedPrice = parseFloat(price);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      toast.error("Please enter a valid price.");
      return;
    }

    if (recipeIngredients.length > 0) {
      const invalidIngredients = recipeIngredients.filter(
        (item) => !isValidIngredient(item)
      );
      if (invalidIngredients.length > 0) {
        toast.error(
          "Please fill in all ingredient fields with valid quantities in the recipe tab."
        );
        setActiveTab("recipe");
        return;
      }
    }

    const payload: CreateAddOnRequest = {
      name,
      price: parsedPrice,
      restaurantId: restaurantId ?? null,
      dishIds: selectedDishIds,
      recipeItems: recipeIngredients.map((item) => {
        const ingredient = ingredients.find(
          (entry) => entry.id === parseInt(item.ingredientId, 10)
        );
        let finalQuantity = parseFloat(item.quantity) || 0;

        if (ingredient && parseInt(item.unitId, 10) !== ingredient.unitId) {
          const converted = convertUnit(
            item.quantity,
            parseInt(item.unitId, 10),
            ingredient.unitId,
            units
          );
          if (converted) finalQuantity = converted;
        }

        return {
          ingredientId: parseInt(item.ingredientId, 10),
          quantity: finalQuantity,
          unitId: ingredient ? ingredient.unitId : parseInt(item.unitId, 10),
          isOptional: item.isOptional,
          notes: item.notes,
          wasteFactor: Number(item.wasteFactor) || 0,
        };
      }),
    };

    try {
      setIsLoading(true);
      if (addon) {
        await api.patch<AddOnWriteResponse, CreateAddOnRequest>(
          `/api/admin/setup/addons/${addon.id}`,
          payload
        );
      } else {
        await api.post<AddOnWriteResponse, CreateAddOnRequest>(
          "/api/admin/setup/addons",
          payload
        );
      }
      setOpen(false);
      onUpdate?.();
      router.refresh();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Request failed."));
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
            <TabsTrigger value="basic" className="w-1/2 rounded-full">
              Basic Info
            </TabsTrigger>
            <TabsTrigger value="recipe" className="w-1/2 rounded-full">
              Recipe &amp; Ingredients
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4 mt-4">
            <Input
              placeholder="Add-on Name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Input
              type="number"
              placeholder="Price"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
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
                  onChange={(event) => setSearchQuery(event.target.value)}
                />
              </div>
              <ScrollArea className="h-40 border rounded-md p-4">
                <div className="grid grid-cols-2 gap-4">
                  {filteredDishes.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center col-span-2 mt-4">
                      No dishes found.
                    </p>
                  ) : (
                    filteredDishes.map((dish) => (
                      <div
                        key={dish.id}
                        className="flex items-center space-x-2"
                      >
                        <Checkbox
                          id={`dish-${dish.id}`}
                          checked={selectedDishIds.includes(dish.id)}
                          onCheckedChange={(checked) =>
                            handleDishChange(dish.id, checked === true)
                          }
                        />
                        <Label htmlFor={`dish-${dish.id}`} className="text-sm">
                          {dish.name}
                        </Label>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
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
              <div className="space-y-3 pr-4">
                {recipeIngredients.map((item, index) => {
                  const ingredient = ingredients.find(
                    (entry) => entry.id === parseInt(item.ingredientId, 10)
                  );
                  const selectedUnit = units.find(
                    (unit) => unit.id === parseInt(item.unitId, 10)
                  );
                  const baseUnit = ingredient
                    ? units.find((unit) => unit.id === ingredient.unitId)
                    : undefined;
                  const compatibleUnits = getCompatibleUnits(item.ingredientId);
                  const ingredientCost = calculateIngredientCost(
                    item.ingredientId,
                    item.quantity,
                    item.unitId
                  );
                  const convertedQuantity =
                    ingredient && selectedUnit && baseUnit
                      ? convertUnit(
                          parseFloat(item.quantity) || 0,
                          selectedUnit.id,
                          baseUnit.id,
                          units
                        )
                      : 0;

                  return (
                    <Card key={index} className="p-3">
                      <div className="grid grid-cols-2 gap-2 mb-2">
                        <div>
                          <Label htmlFor={`ingredient-${index}`}>
                            Ingredient
                          </Label>
                          <Select
                            value={item.ingredientId}
                            onValueChange={(value) =>
                              updateRecipeIngredient(
                                index,
                                "ingredientId",
                                value
                              )
                            }
                          >
                            <SelectTrigger id={`ingredient-${index}`}>
                              <SelectValue placeholder="Select ingredient" />
                            </SelectTrigger>
                            <SelectContent>
                              {ingredients.map((entry) => (
                                <SelectItem
                                  key={entry.id}
                                  value={entry.id.toString()}
                                >
                                  {entry.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="flex gap-2">
                          <div className="flex-1">
                            <Label htmlFor={`quantity-${index}`}>
                              Quantity
                            </Label>
                            <Input
                              id={`quantity-${index}`}
                              value={item.quantity}
                              onChange={(event) =>
                                updateRecipeIngredient(
                                  index,
                                  "quantity",
                                  event.target.value
                                )
                              }
                              placeholder="0.00"
                            />
                          </div>
                          <div className="flex-1">
                            <Label htmlFor={`unit-${index}`}>Unit</Label>
                            <Select
                              value={item.unitId}
                              onValueChange={(value) =>
                                updateRecipeIngredient(index, "unitId", value)
                              }
                              disabled={!item.ingredientId}
                            >
                              <SelectTrigger id={`unit-${index}`}>
                                <SelectValue
                                  placeholder={
                                    item.ingredientId ? "Select unit" : ""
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
                      </div>

                      {item.ingredientId &&
                        item.unitId &&
                        baseUnit &&
                        selectedUnit && (
                          <div className="bg-blue-50 border border-blue-200 rounded p-2 mb-2">
                            <div className="flex justify-between items-center text-xs text-blue-700">
                              <span>
                                <strong>Conversion:</strong> {item.quantity}{" "}
                                {selectedUnit.symbol} →{" "}
                                {convertedQuantity.toFixed(4)}{" "}
                                {baseUnit.symbol}
                              </span>
                              <span>
                                <strong>Cost:</strong> ETB{" "}
                                {ingredientCost.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        )}

                      <div className="flex justify-between items-center text-xs text-muted-foreground mt-2">
                        <div className="flex items-center gap-1">
                          <Checkbox
                            id={`optional-${index}`}
                            checked={item.isOptional}
                            onCheckedChange={(checked) =>
                              updateRecipeIngredient(
                                index,
                                "isOptional",
                                checked === true
                              )
                            }
                          />
                          <Label
                            htmlFor={`optional-${index}`}
                            className="text-xs"
                          >
                            Optional
                          </Label>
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

            {recipeIngredients.length > 0 && (
              <Card className="bg-blue-50 border-blue-200">
                <CardContent className="p-3">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-blue-600" />
                      <span className="text-sm font-medium text-blue-800">
                        Total Ingredient Cost
                      </span>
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
                        {(
                          ((parseFloat(price) - recipeCost) /
                            parseFloat(price)) *
                          100
                        ).toFixed(1)}
                        %)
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
          {isLoading ? "Saving..." : addon ? "Update Add-on" : "Create Add-on"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
