"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ChefHat, Plus, SearchIcon, Settings, Trash2, Utensils } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { api, getApiErrorMessage } from "@/lib/api-client";
import { convertUnit } from "@/lib/unitConversions";
import type {
  ModifierGroupWriteRequest,
  ModifierGroupWriteResponse,
} from "@/types/api-contracts";
import type { SetupModifierGroup } from "@/types/addons";
import type {
  InventoryIngredient,
  InventoryUnit,
  RecipeItemDraft,
} from "@/types/inventory";

interface OptionFormState {
  id?: number;
  name: string;
  price: string | number;
  recipeItems: RecipeItemDraft[];
}

interface AddModifierGroupDialogProps {
  children: ReactNode;
  dishes?: Array<{ id: number; name: string; category?: string | null }>;
  existingGroup?: SetupModifierGroup | null;
  ingredients?: InventoryIngredient[];
  units?: InventoryUnit[];
  onUpdated?: () => void;
  onsubmit?: () => void;
  asChild?: boolean;
}

interface ModifierFormState {
  name: string;
  required: boolean;
  minSelect: number | string;
  maxSelect: number | string;
  options: OptionFormState[];
}

export function AddModifierGroupDialog({
  children,
  dishes = [],
  existingGroup = null,
  ingredients = [],
  units = [],
  onUpdated,
  onsubmit,
}: AddModifierGroupDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("basic");
  const [formData, setFormData] = useState<ModifierFormState>({
    name: "",
    required: false,
    minSelect: 0,
    maxSelect: 1,
    options: [{ name: "", price: "", recipeItems: [] }],
  });
  const [selectedDishIds, setSelectedDishIds] = useState<number[]>([]);
  const { data: session } = useSession();

  const restaurantId = session?.user?.restaurantId;

  useEffect(() => {
    if (!open) return;

    if (existingGroup) {
      setFormData({
        name: existingGroup.name,
        required: existingGroup.required,
        minSelect: existingGroup.minSelect,
        maxSelect: existingGroup.maxSelect,
        options: existingGroup.options.length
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
        const ids = existingGroup.dishes
          .map((relation) => relation.dishId)
          .filter((id): id is number => typeof id === "number");
        setSelectedDishIds(ids);
      } else {
        setSelectedDishIds([]);
      }
    } else {
      setFormData({
        name: "",
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [{ name: "", price: "", recipeItems: [] }],
      });
      setSelectedDishIds([]);
    }
    setActiveTab("basic");
    setSearchQuery("");
  }, [open, existingGroup]);

  const filteredDishes = useMemo(() => {
    if (!searchQuery.trim()) return dishes;
    const query = searchQuery.toLowerCase();
    return dishes.filter((dish) => dish.name.toLowerCase().includes(query));
  }, [dishes, searchQuery]);

  const selectedDishes = useMemo(
    () => dishes.filter((dish) => selectedDishIds.includes(dish.id)),
    [dishes, selectedDishIds]
  );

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

  const calculateOptionCost = (recipeItems: RecipeItemDraft[]): number =>
    recipeItems.reduce((total, item) => {
      if (!item.ingredientId || !item.quantity || !item.unitId) return total;
      return (
        total +
        calculateIngredientCost(item.ingredientId, item.quantity, item.unitId)
      );
    }, 0);

  const updateOption = (
    index: number,
    field: "name" | "price",
    value: string
  ) => {
    setFormData((prev) => {
      const options = [...prev.options];
      options[index] = { ...options[index], [field]: value };
      return { ...prev, options };
    });
  };

  const addOption = () => {
    setFormData((prev) => ({
      ...prev,
      options: [
        ...prev.options,
        { name: "", price: "", recipeItems: [] as RecipeItemDraft[] },
      ],
    }));
  };

  const removeOption = (index: number) => {
    setFormData((prev) =>
      prev.options.length > 1
        ? { ...prev, options: prev.options.filter((_, i) => i !== index) }
        : prev
    );
  };

  const addRecipeIngredient = (optionIndex: number) => {
    setFormData((prev) => {
      const options = prev.options.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              recipeItems: [
                ...option.recipeItems,
                {
                  ingredientId: "",
                  quantity: "",
                  unitId: "",
                  isOptional: false,
                  notes: "",
                  wasteFactor: 0,
                },
              ],
            }
          : option
      );
      return { ...prev, options };
    });
  };

  const updateRecipeIngredient = (
    optionIndex: number,
    ingredientIndex: number,
    field: keyof RecipeItemDraft,
    value: string | boolean
  ) => {
    setFormData((prev) => {
      const options = [...prev.options];
      const option = { ...options[optionIndex] };
      const recipeItems = [...option.recipeItems];
      const item = { ...recipeItems[ingredientIndex] };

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

      recipeItems[ingredientIndex] = item;
      option.recipeItems = recipeItems;
      options[optionIndex] = option;
      return { ...prev, options };
    });
  };

  const removeRecipeIngredient = (
    optionIndex: number,
    ingredientIndex: number
  ) => {
    setFormData((prev) => {
      const options = prev.options.map((option, index) =>
        index === optionIndex
          ? {
              ...option,
              recipeItems: option.recipeItems.filter(
                (_, i) => i !== ingredientIndex
              ),
            }
          : option
      );
      return { ...prev, options };
    });
  };

  const getCompatibleUnits = (ingredientId: string): InventoryUnit[] => {
    if (!ingredientId) return units;
    const ingredient = ingredients.find(
      (entry) => entry.id === parseInt(ingredientId, 10)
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

  const handleDishChange = (dishId: number, isChecked: boolean) => {
    setSelectedDishIds((prevIds) =>
      isChecked
        ? [...prevIds, dishId]
        : prevIds.filter((id) => id !== dishId)
    );
  };

  const removeSelectedDish = (dishId: number) => {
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
      : "/api/admin/setup/modifiers";

    const payload: ModifierGroupWriteRequest = {
      name: formData.name.trim(),
      required: formData.required,
      minSelect: Number(formData.minSelect),
      maxSelect: Number(formData.maxSelect),
      dishIds: selectedDishIds,
      restaurantId: restaurantId ?? null,
      options: formData.options
        .filter((option) => option.name.trim())
        .map((option) => {
          const recipeItems = option.recipeItems.map((item) => {
            const ingredient = ingredients.find(
              (entry) => entry.id === parseInt(item.ingredientId, 10)
            );
            let finalQuantity = parseFloat(item.quantity) || 0;

            if (
              ingredient &&
              parseInt(item.unitId, 10) !== ingredient.unitId
            ) {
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
              unitId: ingredient
                ? ingredient.unitId
                : parseInt(item.unitId, 10),
              isOptional: item.isOptional,
              notes: item.notes,
              wasteFactor: Number(item.wasteFactor) || 0,
            };
          });

          return {
            name: option.name.trim(),
            price: parseFloat(String(option.price || "0")),
            recipeItems,
            ...(option.id && { id: option.id }),
          };
        }),
    };

    try {
      setIsLoading(true);
      if (existingGroup) {
        await api.patch<ModifierGroupWriteResponse, ModifierGroupWriteRequest>(
          url,
          payload
        );
      } else {
        await api.post<ModifierGroupWriteResponse, ModifierGroupWriteRequest>(
          url,
          payload
        );
      }
      setOpen(false);
      onUpdated?.();
      onsubmit?.();
      router.refresh();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to save modifier group"));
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
            <TabsTrigger
              value="basic"
              className="flex items-center gap-2 rounded-full"
            >
              <Utensils className="w-4 h-4" />
              Basic Info
            </TabsTrigger>
            <TabsTrigger
              value="recipes"
              className="flex items-center gap-2 rounded-full"
            >
              <ChefHat className="w-4 h-4" />
              Option Recipes
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-6 mt-4">
            <div className="space-y-2">
              <Label htmlFor="group-name">Group Name</Label>
              <Input
                id="group-name"
                placeholder="e.g., Spice Level, Size, Toppings"
                value={formData.name}
                onChange={(event) =>
                  setFormData({ ...formData, name: event.target.value })
                }
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="required"
                  checked={formData.required}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, required: checked === true })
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
                  onChange={(event) =>
                    setFormData({
                      ...formData,
                      minSelect: event.target.value,
                    })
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
                  onChange={(event) =>
                    setFormData({
                      ...formData,
                      maxSelect: event.target.value,
                    })
                  }
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base font-medium">
                  Attach to Dishes
                </Label>
                <Badge variant="outline">
                  {selectedDishIds.length} selected
                </Badge>
              </div>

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

              {!existingGroup && (
                <>
                  <div className="relative">
                    <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search dishes to add..."
                      className="pl-9"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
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
                                handleDishChange(dish.id, checked === true)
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
                {formData.options.map((option, index) => (
                  <Card key={index} className="p-4 border-2">
                    <div className="flex items-start gap-3 mb-3">
                      <div className="flex-1 grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label
                            htmlFor={`option-name-${index}`}
                            className="text-sm"
                          >
                            Option Name
                          </Label>
                          <Input
                            id={`option-name-${index}`}
                            placeholder="e.g., Mild, Large, Extra Cheese"
                            value={option.name}
                            onChange={(event) =>
                              updateOption(index, "name", event.target.value)
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label
                            htmlFor={`option-price-${index}`}
                            className="text-sm"
                          >
                            Additional Price
                          </Label>
                          <div className="relative">
                            <Input
                              id={`option-price-${index}`}
                              type="number"
                              placeholder="0.00"
                              className="pl-9"
                              value={option.price}
                              onChange={(event) =>
                                updateOption(index, "price", event.target.value)
                              }
                            />
                          </div>
                        </div>
                      </div>
                      {formData.options.length > 1 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeOption(index)}
                          className="mt-6 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-4">
                        {option.recipeItems.length > 0 && (
                          <Badge variant="secondary">
                            {option.recipeItems.length} ingredient(s)
                          </Badge>
                        )}
                        {option.recipeItems.length > 0 && (
                          <span className="text-muted-foreground">
                            Recipe cost: ETB{" "}
                            {calculateOptionCost(option.recipeItems).toFixed(2)}
                          </span>
                        )}
                      </div>
                      {option.recipeItems.length === 0 && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setActiveTab("recipes");
                            setTimeout(() => {
                              document
                                .getElementById(`option-${index}`)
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
                          (entry) =>
                            entry.id === parseInt(item.ingredientId, 10)
                        );
                        const compatibleUnits = getCompatibleUnits(
                          item.ingredientId
                        );
                        const baseUnit = ingredient
                          ? units.find((unit) => unit.id === ingredient.unitId)
                          : undefined;
                        const selectedUnit = units.find(
                          (unit) => unit.id === parseInt(item.unitId, 10)
                        );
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
                          <Card key={ingredientIndex} className="p-4 border-2">
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-3">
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

                              <div>
                                <Label className="text-sm">Quantity</Label>
                                <Input
                                  value={item.quantity}
                                  onChange={(event) =>
                                    updateRecipeIngredient(
                                      optionIndex,
                                      ingredientIndex,
                                      "quantity",
                                      event.target.value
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

                            {item.ingredientId &&
                              item.unitId &&
                              baseUnit &&
                              selectedUnit && (
                                <div className="bg-blue-50 border border-blue-200 rounded p-2 mb-3">
                                  <div className="flex justify-between items-center text-xs text-blue-700">
                                    <span>
                                      <strong>Conversion:</strong>{" "}
                                      {item.quantity} {selectedUnit.symbol} →{" "}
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
                                        checked === true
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
