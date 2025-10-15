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
      const [recipesRes, ingredientsRes, unitsRes] = await Promise.all([
        fetch("/api/admin/setup/dishes/[id]/recipe"),
        fetch("/api/admin/inventory/ingredients"),
        fetch("/api/admin/inventory/units"),
      ]);

      const recipesData = await recipesRes.json();
      const ingredientsData = await ingredientsRes.json();
      const unitsData = await unitsRes.json();

      if (recipesData.success) {
        const recipesArray = recipesData.data || [];
        setRecipes(recipesArray);
        const dishesFromRecipes = recipesArray.map(recipe => recipe.dish);
        setDishes(dishesFromRecipes);
      } else toast.error("Failed to load recipes.");

      if (ingredientsData.success) setIngredients(ingredientsData.data || ingredientsData.ingredients || []);
      if (unitsData.success) setUnits(unitsData.units || []);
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

  const recipesWithData = recipes.filter(r => r.recipeItems && r.recipeItems.length > 0);
  const dishesWithoutRecipes = dishes.filter(
    d => !recipes.find(r => r.dish.id === d.id && r.recipeItems && r.recipeItems.length > 0)
  );

  const recipesByCategory = useMemo(() => {
    return recipesWithData.reduce((acc, recipe) => {
      const category = recipe.dish.category || "Uncategorized";
      if (!acc[category]) acc[category] = [];
      acc[category].push(recipe);
      return acc;
    }, {});
  }, [recipesWithData]);

  const filteredRecipesByCategory = useMemo(() => {
    return Object.fromEntries(
      Object.entries(recipesByCategory)
        .map(([category, recipes]) => [
          category,
          recipes.filter(r => r.dish.name.toLowerCase().includes(search.toLowerCase())),
        ])
        .filter(([_, recipes]) => recipes.length > 0)
    );
  }, [recipesByCategory, search]);

  const viewRecipeDetails = recipe => {
    setSelectedRecipe(recipe);
    setDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedRecipe(null);
  };

  const handleDeleteRecipe = async recipe => {
    if (!confirm("Are you sure you want to delete this recipe?")) return;
    try {
      const res = await fetch(`/api/admin/setup/dishes/${recipe.dish.id}/recipe`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        toast.success("Recipe deleted!");
        fetchAllData();
      } else toast.error(data.error || "Failed to delete recipe.");
    } catch (err) {
      console.error(err);
      toast.error("Error deleting recipe.");
    }
  };

  const getProfitColor = profitPercentage => {
    const p = parseFloat(profitPercentage);
    if (p > 30) return "text-green-600 dark:text-green-400";
    if (p > 15) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  return (
    <div className="pt-1 pb-6 px-6  space-y-6">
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
        <Button onClick={() => setDialogOpen(true)} size="lg">
          <PlusCircle className="w-5 h-5 mr-2" />
          Add Recipe
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title="Total Dishes" value={dishes.length} icon={<ChefHat />} color="blue" />
        <StatCard title="With Recipes" value={recipesWithData.length} icon={<PlusCircle />} color="green" />
        <StatCard title="Need Recipes" value={dishesWithoutRecipes.length} icon={<Loader2 />} color="blue"  />
        <StatCard
          title="Avg. Profit"
          value={
            recipesWithData.length > 0
              ? (recipesWithData.reduce((sum, r) => sum + parseFloat(r.costAnalysis.profitPercentage), 0) /
                  recipesWithData.length).toFixed(1) + "%"
              : "0%"
          }
          icon={<Calculator />}
          color="purple"
        />
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Search dishes..."
        value={search}
        onChange={e => setSearch(e.target.value)}
        className="w-full border rounded-xl px-3 py-2 bg-card focus:outline-none focus:ring focus:border-primary mb-4"
      />

      {/* Recipes List */}
      {loading ? (
        <LoadingCard />
      ) : Object.keys(filteredRecipesByCategory).length === 0 ? (
        <EmptyRecipesCard onAdd={() => setDialogOpen(true)} />
      ) : (
        Object.entries(filteredRecipesByCategory).map(([category, recipes]) => (
          <div key={category} className="space-y-3">
            <h2 className="text-2xl font-semibold">{category}</h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {recipes.map(recipe => (
                <Card key={recipe.dish.id} className="transition-all duration-200">
                  <CardHeader className="pb-4">
                    <div className="flex justify-between items-start mb-2">
                      <CardTitle className="text-xl font-bold">{recipe.dish.name}</CardTitle>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => viewRecipeDetails(recipe)}>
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
                      <Badge variant="secondary" className="w-fit text-black">
                        {recipe.dish.category}
                      </Badge>
                    )}
                    {recipe.dish.description && (
                      <p className="text-sm text-muted-foreground mt-2">{recipe.dish.description}</p>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="flex justify-between items-center">
                      <p className={`font-bold ${getProfitColor(recipe.costAnalysis.profitPercentage)}`}>
                        {recipe.costAnalysis.profitPercentage}% Profit
                      </p>
                      <p className="text-muted-foreground">{recipe.recipeItems.length} Ingredients</p>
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
        initialDishId={selectedRecipe ? selectedRecipe.dish.id : null}
        onSaved={fetchAllData}
      />
    </div>
  );
}

/* Reusable small components */

function StatCard({ title, value, icon, color }) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className={`text-3xl font-bold text-${color}-600 dark:text-${color}-400`}>{value}</p>
          </div>
          <div className={`p-3 bg-${color}-100 dark:bg-${color}-900/30 rounded-full`}>{icon}</div>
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

function EmptyRecipesCard({ onAdd }) {
  return (
    <Card className="border-2 border-dashed">
      <CardContent className="p-12 text-center">
        <ChefHat className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
        <h3 className="text-2xl font-semibold mb-2">No Recipes Found</h3>
        <p className="text-muted-foreground mb-6 text-lg">
          Start by adding recipes to your dishes to see cost analysis and profit margins.
        </p>
        <Button onClick={onAdd} size="lg">
          <PlusCircle className="w-5 h-5 mr-2" />
          Create Your First Recipe
        </Button>
      </CardContent>
    </Card>
  );
}
