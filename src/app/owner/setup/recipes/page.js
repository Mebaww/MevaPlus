"use client";

import { useEffect, useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  PlusCircle,
  ChefHat,
  Eye,
  Trash2,
  Box,
  ChevronDown,
  ChevronRight,
  Settings,
  Plus,
  DollarSign,
  AlertTriangle,
  TrendingUp,
  Package,
  Info,
} from "lucide-react";
import toast from "react-hot-toast";
import RecipeBuilderDialog from "@/components/owner/inventory/recipeBuilder";
import { useSession } from "next-auth/react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export default function RecipesPage() {
  const { data: session } = useSession();
  const role = session?.user?.role || "owner";

  const [recipes, setRecipes] = useState([]);
  const [dishes, setDishes] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [search, setSearch] = useState("");
  const [expandedRows, setExpandedRows] = useState(new Set());

  const fetchAllData = async () => {
    try {
      setLoading(true);
      const [recipesRes, ingredientsRes, unitsRes] = await Promise.all([
        fetch("/api/admin/setup/recipe"),
        fetch("/api/admin/setup/ingredients"),
        fetch("/api/admin/inventory/units"),
      ]);

      const [recipesData, ingredientsData, unitsData] = await Promise.all([
        recipesRes.json(),
        ingredientsRes.json(),
        unitsRes.json(),
      ]);

      if (recipesData.success) {
        const recipesArray = recipesData.data || [];
        setRecipes(recipesArray);
        setDishes(recipesArray.map((r) => r.dish));
      } else toast.error(recipesData.error || "Failed to load recipes");

      if (ingredientsData.success)
        setIngredients(
          ingredientsData.data || ingredientsData.ingredients || []
        );
      else toast.error("Failed to load ingredients");

      if (unitsData.success) setUnits(unitsData.units || unitsData.data || []);
      else toast.error("Failed to load units");
    } catch (err) {
      console.error(err);
      toast.error("Error loading recipe data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Enhanced recipe analysis with proper cost separation
  const analyzedRecipes = useMemo(() => {
    return recipes.map((recipe) => {
      const dishPrice = recipe.dish?.price || 0;

      // Calculate main dish cost (base recipe)
      const mainDishCost = recipe.costAnalysis?.mainDishCost || 0;

      // For modifier-based dishes, calculate average modifier cost
      let modifierBasedCost = 0;
      let hasModifiersOnly = false;
      let modifierOptionsCount = 0;
      let modifierGroupsInfo = [];

      if (recipe.modifiers?.length > 0 && mainDishCost === 0) {
        // This dish relies entirely on modifiers
        hasModifiersOnly = true;
        const modifierGroups = recipe.modifiers || [];

        modifierGroups.forEach((modGroup) => {
          if (modGroup.options?.length > 0) {
            // Calculate average cost of options for this group
            const optionCosts = modGroup.options.map(
              (opt) => opt.totalCost || 0
            );
            const avgOptionCost =
              optionCosts.reduce((a, b) => a + b, 0) / optionCosts.length;
            modifierBasedCost += avgOptionCost;
            modifierOptionsCount += modGroup.options.length;

            modifierGroupsInfo.push({
              name: modGroup.modifierGroup.name,
              options: modGroup.options.length,
              avgCost: avgOptionCost,
            });
          }
        });
      }

      // Calculate addons profit separately (they have their own pricing)
      const addonsAnalysis = (recipe.addOns || []).map((addon) => {
        const addonPrice = addon.addOn.price || 0;
        const addonCost = addon.totalCost || 0;
        const addonProfit = addonPrice - addonCost;
        const addonProfitPercentage =
          addonPrice > 0 ? (addonProfit / addonPrice) * 100 : 0;

        return {
          ...addon,
          profit: addonProfit,
          profitPercentage: addonProfitPercentage,
          isProfitable: addonProfit > 0,
        };
      });

      // Realistic total cost calculation (ONLY main dish + modifiers, NOT addons)
      const realisticCost = mainDishCost > 0 ? mainDishCost : modifierBasedCost;

      // Calculate profit margins (EXCLUDING addons - they're separate)
      const baseProfitMargin = dishPrice - realisticCost;
      const baseProfitPercentage =
        dishPrice > 0 ? (baseProfitMargin / dishPrice) * 100 : 0;

      return {
        ...recipe,
        costAnalysis: {
          ...recipe.costAnalysis,
          realisticCost,
          modifierBasedCost,
          hasModifiersOnly,
          modifierOptionsCount,
          modifierGroupsInfo,
          baseProfitMargin,
          baseProfitPercentage: Math.max(0, baseProfitPercentage),
          isProfitable: baseProfitMargin > 0,
        },
        addonsAnalysis,
      };
    });
  }, [recipes]);

  const recipesWithData = useMemo(
    () =>
      analyzedRecipes.filter(
        (r) =>
          r &&
          (r.recipeItems?.length > 0 ||
            r.addOns?.length > 0 ||
            r.modifiers?.length > 0)
      ),
    [analyzedRecipes]
  );

  const filteredRecipes = useMemo(() => {
    if (!search) return recipesWithData;
    return recipesWithData.filter(
      (recipe) =>
        recipe.dish?.name?.toLowerCase().includes(search.toLowerCase()) ||
        recipe.addOns?.some((a) =>
          a.addOn.name.toLowerCase().includes(search.toLowerCase())
        ) ||
        recipe.modifiers?.some((m) =>
          m.modifierGroup.name.toLowerCase().includes(search.toLowerCase())
        )
    );
  }, [recipesWithData, search]);

  const toggleRow = (recipeId) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(recipeId)) {
      newExpanded.delete(recipeId);
    } else {
      newExpanded.add(recipeId);
    }
    setExpandedRows(newExpanded);
  };

  const getProfitColor = (percentage) => {
    const val = parseFloat(percentage) || 0;
    if (val > 40) return "text-green-600 dark:text-green-400";
    if (val > 20) return "text-yellow-600 dark:text-yellow-400";
    if (val > 0) return "text-orange-600 dark:text-orange-400";
    return "text-red-600 dark:text-red-400";
  };

  const getProfitVariant = (percentage) => {
    const val = parseFloat(percentage) || 0;
    if (val > 40) return "default";
    if (val > 20) return "secondary";
    if (val > 0) return "outline";
    return "destructive";
  };

  const getCostEfficiency = (cost, price) => {
    if (!price || price === 0) return 0;
    const costPercentage = (cost / price) * 100;
    return Math.max(0, 100 - costPercentage);
  };

  const ProfitBadge = ({ percentage, margin, isAddon = false }) => {
    const profitPercentage = parseFloat(percentage) || 0;
    const profitMargin = parseFloat(margin) || 0;

    return (
      <div className="flex flex-col items-end gap-1">
        <Badge variant={getProfitVariant(percentage)} className="text-xs">
          {profitPercentage > 0
            ? `${profitPercentage.toFixed(1)}%`
            : "No Profit"}
          {isAddon && " (Addon)"}
        </Badge>
        <div className="text-xs text-muted-foreground">
          ETB {profitMargin.toFixed(2)}
        </div>
      </div>
    );
  };

  const CostBreakdown = ({ recipe }) => {
    const analysis = recipe.costAnalysis;

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
        <div className="space-y-4">
          <div className="font-medium text-muted-foreground">
            Dish Cost Structure
          </div>

          {analysis.hasModifiersOnly ? (
            <div className="space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <span>Modifier-based Cost:</span>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="w-3 h-3 ml-1 inline cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>
                          Average cost across {analysis.modifierOptionsCount}{" "}
                          modifier options
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <div className="text-right">
                  <div className="font-medium">
                    ETB {analysis.modifierBasedCost.toFixed(2)}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Average of {analysis.modifierOptionsCount} options
                  </div>
                </div>
              </div>

              {/* Modifier groups breakdown */}
              {analysis.modifierGroupsInfo.map((group, index) => (
                <div
                  key={index}
                  className="ml-4 flex justify-between  text-xs text-muted-foreground"
                >
                  <span>
                    • {group.name} ({group.options} options):
                  </span>
                  <span>ETB {group.avgCost.toFixed(2)} avg</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex justify-between">
              <span>Base Recipe Cost:</span>
              <span className="font-medium">
                ETB {analysis.realisticCost.toFixed(2)}
              </span>
            </div>
          )}

          <div className="flex justify-between border-t pt-3 font-medium">
            <span>Total Dish Cost:</span>
            <span>ETB {analysis.realisticCost.toFixed(2)}</span>
          </div>
        </div>

        <div className="space-y-4">
          <div className="font-medium text-muted-foreground">
            Profit Analysis
          </div>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span>Dish Profit Margin:</span>
              <ProfitBadge
                percentage={analysis.baseProfitPercentage}
                margin={analysis.baseProfitMargin}
              />
            </div>
            <Progress
              value={getCostEfficiency(
                analysis.realisticCost,
                recipe.dish.price
              )}
              className="h-2"
            />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Cost Efficiency</span>
              <span>
                {getCostEfficiency(
                  analysis.realisticCost,
                  recipe.dish.price
                ).toFixed(1)}
                %
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const AddonProfitDisplay = ({ addon }) => (
    <div className="flex items-center justify-between p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border">
      <div className="flex items-center gap-3">
        <Plus className="w-4 h-4 text-purple-600" />
        <div>
          <div className="font-medium">{addon.addOn.name}</div>
          <div className="text-xs text-muted-foreground">
            {addon.recipeItems.length} ingredients
          </div>
        </div>
        <Badge variant="outline" className="text-xs">
          ETB {addon.addOn.price}
        </Badge>
      </div>
      <div className="text-right">
        <ProfitBadge
          percentage={addon.profitPercentage}
          margin={addon.profit}
          isAddon={true}
        />
        <div className="text-xs text-muted-foreground">
          Cost: ETB {addon.totalCost.toFixed(2)}
        </div>
      </div>
    </div>
  );

  const ModifierGroupDisplay = ({ modGroup }) => (
    <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-3">
      <div className="flex items-center gap-2 mb-2">
        <Settings className="w-4 h-4 text-blue-600" />
        <span className="font-medium text-sm">
          {modGroup.modifierGroup.name}
        </span>
        <Badge variant="outline" className="text-xs">
          {modGroup.modifierGroup.required ? "Required" : "Optional"}
        </Badge>
        <Badge variant="secondary" className="text-xs">
          Choose {modGroup.modifierGroup.minSelect}-
          {modGroup.modifierGroup.maxSelect}
        </Badge>
      </div>
      <div className="space-y-2">
        {modGroup.options.map((option) => (
          <div
            key={option.option.id}
            className="flex items-center justify-between text-sm bg-white dark:bg-gray-800 rounded p-2"
          >
            <div className="flex items-center gap-2">
              <span>{option.option.name}</span>
              {option.option.price > 0 && (
                <Badge variant="outline" className="text-xs">
                  +ETB {option.option.price}
                </Badge>
              )}
            </div>
            <div className="text-xs text-muted-foreground">
              Cost: ETB {option.totalCost.toFixed(2)} •{" "}
              {option.recipeItems.length} ingredients
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  if (!loading && ingredients.length === 0) {
    return (
      <div className="pt-1 pb-6 px-6">
        <Card className="border-2 border-dashed mt-10">
          <CardContent className="p-12 text-center">
            <Box className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-2xl font-semibold mb-2">No Ingredients Yet</h3>
            <p className="text-muted-foreground mb-6 text-lg max-w-lg mx-auto">
              You need to add ingredients before creating recipes.
            </p>
            <Link href={`/${role}/setup/ingredients`}>
              <Button size="lg">
                <PlusCircle className="w-5 h-5 mr-2" />
                Go to Ingredients Setup
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="pt-1 pb-6 px-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <ChefHat className="w-8 h-8" />
            Recipe Analytics
          </h1>
          <p className="text-muted-foreground mt-2">
            Dish costs & addon profits analyzed separately
          </p>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <Link href={`/owner/setup/ingredients`}>
            <Button size={"lg"} variant={"outline"}>
              Manage Ingredients
            </Button>
          </Link>
          <Button
            onClick={() => setDialogOpen(true)}
            size="lg"
            disabled={ingredients.length === 0}
          >
            <PlusCircle className="w-5 h-5 mr-2" />
            Add Recipes
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-green-600">
                {
                  recipesWithData.filter((r) => r.costAnalysis.isProfitable)
                    .length
                }
              </div>
              <div className="text-sm text-muted-foreground">
                Profitable Dishes
              </div>
            </div>
            <TrendingUp className="w-8 h-8 text-green-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-orange-600">
                {
                  recipesWithData.filter((r) => !r.costAnalysis.isProfitable)
                    .length
                }
              </div>
              <div className="text-sm text-muted-foreground">
                Dishes Need Review
              </div>
            </div>
            <AlertTriangle className="w-8 h-8 text-orange-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-blue-600">
                {recipesWithData.filter((r) => r.modifiers?.length > 0).length}
              </div>
              <div className="text-sm text-muted-foreground">
                Modifier-based
              </div>
            </div>
            <Settings className="w-8 h-8 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <div className="text-2xl font-bold text-purple-600">
                {recipesWithData.filter((r) => r.addOns?.length > 0).length}
              </div>
              <div className="text-sm text-muted-foreground">With Addons</div>
            </div>
            <Plus className="w-8 h-8 text-purple-600" />
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="flex gap-4 items-center">
            <input
              type="text"
              placeholder="Search dishes, modifiers, or addons..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1 border rounded-lg px-3 py-2 bg-background focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            {search && (
              <Button variant="outline" onClick={() => setSearch("")}>
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Table View */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Package className="w-5 h-5" />
            Dish Recipes & Costs
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center items-center p-8">
              <Loader2 className="w-8 h-8 animate-spin mr-3" />
              <span>Loading recipes...</span>
            </div>
          ) : filteredRecipes.length === 0 ? (
            <div className="text-center p-8">
              <ChefHat className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-xl font-semibold mb-2">No Recipes Found</h3>
              <p className="text-muted-foreground mb-4">
                {search
                  ? "No dishes match your search."
                  : "Start by adding recipes to your dishes."}
              </p>
              <Button onClick={() => setDialogOpen(true)}>
                <PlusCircle className="w-4 h-4 mr-2" />
                Add Recipe
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]"></TableHead>
                  <TableHead>Dish</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead className="text-right">Profit</TableHead>
                  <TableHead className="text-center">Type</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRecipes.map((recipe) => (
                  <Collapsible key={recipe.dish.id} asChild>
                    <>
                      <TableRow className="group hover:bg-muted/50 border-b">
                        <TableCell>
                          <CollapsibleTrigger asChild>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => toggleRow(recipe.dish.id)}
                              className="h-8 w-8 p-0"
                            >
                              {expandedRows.has(recipe.dish.id) ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </Button>
                          </CollapsibleTrigger>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{recipe.dish.name}</div>
                          <div className="text-sm text-muted-foreground">
                            {recipe.dish.category}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          <div className="flex items-center justify-end gap-1">
                            {recipe.dish.price.toLocaleString(undefined, {
                              style: "currency",
                              currency: "ETB",
                            })}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div
                            className={`font-medium ${getProfitColor(100 - recipe.costAnalysis.baseProfitPercentage)}`}
                          >
                            ETB {recipe.costAnalysis.realisticCost.toFixed(2)}
                            {recipe.costAnalysis.hasModifiersOnly && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Info className="w-3 h-3 ml-1 inline cursor-help" />
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>
                                      Average cost across{" "}
                                      {recipe.costAnalysis.modifierOptionsCount}{" "}
                                      modifier options
                                    </p>
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <ProfitBadge
                            percentage={
                              recipe.costAnalysis.baseProfitPercentage
                            }
                            margin={recipe.costAnalysis.baseProfitMargin}
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex justify-center gap-1">
                            {recipe.costAnalysis.hasModifiersOnly && (
                              <Badge variant="outline" className="text-xs ">
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <span>Modifier-based</span>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>
                                        Cost based on average of{" "}
                                        {
                                          recipe.costAnalysis
                                            .modifierOptionsCount
                                        }{" "}
                                        options
                                      </p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              </Badge>
                            )}
                            {recipe.addOns?.length > 0 && (
                              <Badge variant="outline" className="text-xs ">
                                +{recipe.addOns.length} Addons
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1 justify-end">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedRecipe(recipe);
                                setDialogOpen(true);
                              }}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                if (
                                  confirm(
                                    `Delete recipe for ${recipe.dish.name}?`
                                  )
                                ) {
                                  handleDeleteRecipe(recipe);
                                }
                              }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>

                      <CollapsibleContent asChild>
                        <TableRow className="bg-muted/20">
                          <TableCell colSpan={7}>
                            <div className="p-6 space-y-6">
                              <CostBreakdown recipe={recipe} />

                              {recipe.modifiers?.length > 0 && (
                                <div>
                                  <div className="font-medium text-muted-foreground mb-3">
                                    Modifier Groups
                                  </div>
                                  <div className="space-y-3">
                                    {recipe.modifiers.map((modGroup) => (
                                      <ModifierGroupDisplay
                                        key={modGroup.modifierGroup.id}
                                        modGroup={modGroup}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )}

                              {recipe.addonsAnalysis?.length > 0 && (
                                <div>
                                  <div className="font-medium text-muted-foreground mb-3">
                                    Available Addons
                                  </div>
                                  <div className="space-y-2">
                                    {recipe.addonsAnalysis.map((addon) => (
                                      <AddonProfitDisplay
                                        key={addon.addOn.id}
                                        addon={addon}
                                      />
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      </CollapsibleContent>
                    </>
                  </Collapsible>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Recipe Builder Dialog */}
      <RecipeBuilderDialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        dishes={dishes.filter(
          (d) => !recipesWithData.some((r) => r.dish.id === d.id)
        )}
        units={units}
        ingredients={ingredients}
        initialRecipe={selectedRecipe}
        onSaved={fetchAllData}
      />
    </div>
  );

  async function handleDeleteRecipe(recipe) {
    try {
      const res = await fetch(`/api/admin/setup/recipe`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dishId: recipe.dish.id }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Recipe deleted!");
        fetchAllData();
      } else toast.error(data.error || "Failed to delete recipe.");
    } catch {
      toast.error("Error deleting recipe.");
    }
  }

  function handleCloseDialog() {
    setDialogOpen(false);
    setSelectedRecipe(null);
  }
}
