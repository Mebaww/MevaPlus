"use client";

import { useEffect, useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, PlusCircle, ChefHat, Eye, Calculator, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import RecipeBuilderDialog from "@/components/owner/inventory/recipeBuilder";

export default function RecipesPage() {
  const [recipes, setRecipes] = useState([]);
  const [dishes, setDishes] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [search, setSearch] = useState("");

  const fetchAllData = async () => {
    try {
      setLoading(true);
      
      // Fetch recipes which includes dishes with their recipes
      const [recipesRes, ingredientsRes, unitsRes] = await Promise.all([
        fetch("/api/admin/setup/dishes/[id]/recipe"), // This returns all dishes with recipes
        fetch("/api/admin/inventory/ingredients"),
        fetch("/api/admin/inventory/units"),
      ]);

      if (!recipesRes.ok) throw new Error("Failed to load recipes");
      if (!ingredientsRes.ok) throw new Error("Failed to load ingredients");
      if (!unitsRes.ok) throw new Error("Failed to load units");

      const recipesData = await recipesRes.json();
      const ingredientsData = await ingredientsRes.json();
      const unitsData = await unitsRes.json();

      if (recipesData.success) {
        const recipesArray = recipesData.data || [];
        setRecipes(recipesArray);
        
        // Extract dishes from the recipes data
        const dishesFromRecipes = recipesArray.map(recipe => recipe.dish);
        setDishes(dishesFromRecipes);
      } else {
        toast.error(recipesData.error || "Failed to load recipes");
      }

      if (ingredientsData.success) {
        setIngredients(ingredientsData.data || ingredientsData.ingredients || []);
      } else {
        toast.error("Failed to load ingredients");
      }

      if (unitsData.success) {
        setUnits(unitsData.units || unitsData.data || []);
      } else {
        toast.error("Failed to load units");
      }

    } catch (err) {
      console.error("Error loading data:", err);
      toast.error("Error loading recipe data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Memoized computations
  const recipesWithData = useMemo(() => 
    recipes.filter(r => r && r.recipeItems && r.recipeItems.length > 0), 
    [recipes]
  );

  const dishesWithoutRecipes = useMemo(() => {
    const dishesWithRecipes = new Set(
      recipesWithData.map(recipe => recipe.dish.id)
    );
    return dishes.filter(dish => !dishesWithRecipes.has(dish.id));
  }, [dishes, recipesWithData]);

  const recipesByCategory = useMemo(() => {
    return recipesWithData.reduce((acc, recipe) => {
      const category = recipe.dish?.category || "Uncategorized";
      if (!acc[category]) acc[category] = [];
      acc[category].push(recipe);
      return acc;
    }, {});
  }, [recipesWithData]);

  const filteredRecipesByCategory = useMemo(() => {
    if (!search) return recipesByCategory;

    return Object.fromEntries(
      Object.entries(recipesByCategory)
        .map(([category, recipes]) => [
          category,
          recipes.filter(r => 
            r.dish?.name?.toLowerCase().includes(search.toLowerCase())
          ),
        ])
        .filter(([_, recipes]) => recipes.length > 0)
    );
  }, [recipesByCategory, search]);

  const averageProfit = useMemo(() => {
    if (recipesWithData.length === 0) return 0;
    
    const totalProfit = recipesWithData.reduce((sum, r) => {
      const profit = parseFloat(r.costAnalysis?.profitPercentage) || 0;
      return sum + profit;
    }, 0);
    
    return (totalProfit / recipesWithData.length).toFixed(1);
  }, [recipesWithData]);

  const viewRecipeDetails = (recipe) => {
    setSelectedRecipe(recipe);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedRecipe(null);
  };

  const handleDeleteRecipe = async (recipe) => {
    if (!confirm("Are you sure you want to delete this recipe?")) return;
    try {
      const res = await fetch(`/api/admin/setup/dishes/${recipe.dish.id}/recipe`, { 
        method: "DELETE" 
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Recipe deleted!");
        fetchAllData();
      } else {
        toast.error(data.error || "Failed to delete recipe.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Error deleting recipe.");
    }
  };

  const getProfitColor = (profitPercentage) => {
    const p = parseFloat(profitPercentage) || 0;
    if (p > 30) return "text-green-600 dark:text-green-400";
    if (p > 15) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  return (
    <div className="pt-1 pb-6 px-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <ChefHat className="w-8 h-8" />
            Recipe Management
          </h1>
          <p className="text-muted-foreground mt-2">
            Manage your dish recipes, analyze costs, and optimize profitability
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)} size="lg" disabled={dishesWithoutRecipes.length === 0}>
          <PlusCircle className="w-5 h-5 mr-2" />
          Add Recipe
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard 
          title="Total Dishes" 
          value={dishes.length} 
          icon={<ChefHat className="w-5 h-5" />} 
          color="blue" 
        />
        <StatCard 
          title="With Recipes" 
          value={recipesWithData.length} 
          icon={<PlusCircle className="w-5 h-5" />} 
          color="green" 
        />
        <StatCard 
          title="Need Recipes" 
          value={dishesWithoutRecipes.length} 
          icon={<Loader2 className="w-5 h-5" />} 
          color="orange" 
        />
        <StatCard
          title="Avg. Profit"
          value={`${averageProfit}%`}
          icon={<Calculator className="w-5 h-5" />}
          color="purple"
        />
      </div>

      {/* Search */}
      <div className="flex gap-4 items-center">
        <input
          type="text"
          placeholder="Search dishes..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="flex-1 border rounded-xl px-3 py-2 bg-card focus:outline-none focus:ring focus:border-primary"
        />
        {search && (
          <Button variant="outline" onClick={() => setSearch("")}>
            Clear
          </Button>
        )}
      </div>

      {/* Recipes List */}
      {loading ? (
        <LoadingCard />
      ) : Object.keys(filteredRecipesByCategory).length === 0 ? (
        <EmptyRecipesCard 
          onAdd={() => setDialogOpen(true)} 
          hasDishes={dishesWithoutRecipes.length > 0}
        />
      ) : (
        Object.entries(filteredRecipesByCategory).map(([category, recipes]) => (
          <div key={category} className="space-y-3">
            <h2 className="text-2xl font-semibold">{category}</h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {recipes.map(recipe => (
                <Card key={recipe.dish.id} className="transition-all duration-200 hover:shadow-md">
                  <CardHeader className="pb-4">
                    <div className="flex justify-between items-start mb-2">
                      <CardTitle className="text-xl font-bold">{recipe.dish.name}</CardTitle>
                      <div className="flex gap-1">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => viewRecipeDetails(recipe)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => handleDeleteRecipe(recipe)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                    {recipe.dish.category && (
                      <Badge variant="secondary" className="w-fit">
                        {recipe.dish.category}
                      </Badge>
                    )}
                    {recipe.dish.description && (
                      <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                        {recipe.dish.description}
                      </p>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex justify-between items-center">
                      <p className={`font-bold ${getProfitColor(recipe.costAnalysis?.profitPercentage)}`}>
                        {recipe.costAnalysis?.profitPercentage || 0}% Profit
                      </p>
                      <p className="text-muted-foreground">
                        {recipe.recipeItems?.length || 0} Ingredients
                      </p>
                    </div>
                    <div className="flex justify-between items-center mt-2 text-sm text-muted-foreground">
                      <span>ETB {recipe.dish.price}</span>
                      <span>Cost: ETB {recipe.costAnalysis?.totalCost?.toFixed(2) || 0}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        ))
      )}

      {/* Recipe Builder Dialog */}
      <RecipeBuilderDialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        dishes={dishesWithoutRecipes}
        units={units}
        ingredients={ingredients}
        initialRecipe={selectedRecipe}
        onSaved={fetchAllData}
      />
    </div>
  );
}

/* Reusable small components */

function StatCard({ title, value, icon, color }) {
  const colorClasses = {
    blue: "text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/30",
    green: "text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30", 
    orange: "text-orange-600 dark:text-orange-400 bg-orange-100 dark:bg-orange-900/30",
    purple: "text-purple-600 dark:text-purple-400 bg-purple-100 dark:bg-purple-900/30",
  };

  const textColorClasses = {
    blue: "text-blue-600 dark:text-blue-400",
    green: "text-green-600 dark:text-green-400",
    orange: "text-orange-600 dark:text-orange-400", 
    purple: "text-purple-600 dark:text-purple-400",
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className={`text-3xl font-bold ${textColorClasses[color]}`}>{value}</p>
          </div>
          <div className={`p-3 rounded-full ${colorClasses[color]}`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function LoadingCard() {
  return (
    <Card>
      <CardContent className="p-12 flex justify-center items-center">
        <Loader2 className="w-8 h-8 animate-spin mr-3" />
        <span className="text-lg">Loading recipes...</span>
      </CardContent>
    </Card>
  );
}

function EmptyRecipesCard({ onAdd, hasDishes }) {
  return (
    <Card className="border-2 border-dashed">
      <CardContent className="p-12 text-center">
        <ChefHat className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-2xl font-semibold mb-2">
          {hasDishes ? "No Recipes Found" : "No Dishes Available"}
        </h3>
        <p className="text-muted-foreground mb-6 text-lg">
          {hasDishes 
            ? "Start by adding recipes to your dishes to see cost analysis and profit margins."
            : "You need to create dishes first before you can add recipes."
          }
        </p>
        {hasDishes && (
          <Button onClick={onAdd} size="lg">
            <PlusCircle className="w-5 h-5 mr-2" />
            Create Your First Recipe
          </Button>
        )}
      </CardContent>
    </Card>
  );
}