"use client";

import { useEffect, useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, PlusCircle, ChefHat, Eye, Calculator, Trash2, Box, ShoppingBasket } from "lucide-react";
import toast from "react-hot-toast";
import RecipeBuilderDialog from "@/components/owner/inventory/recipeBuilder";
import { useSession } from "next-auth/react";
import Link from "next/link";

export default function RecipesPage() {
  const { data: session } = useSession();
  const role = session?.user?.role || "owner"; // for route adjustment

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
        setDishes(recipesArray.map(r => r.dish));
      } else toast.error(recipesData.error || "Failed to load recipes");

      if (ingredientsData.success)
        setIngredients(ingredientsData.data || ingredientsData.ingredients || []);
      else toast.error("Failed to load ingredients");

      if (unitsData.success)
        setUnits(unitsData.units || unitsData.data || []);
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

  const recipesWithData = useMemo(() =>
    recipes.filter(r => r && r.recipeItems?.length > 0), [recipes]
  );

  const dishesWithoutRecipes = useMemo(() => {
    const withRecipes = new Set(recipesWithData.map(r => r.dish.id));
    return dishes.filter(d => !withRecipes.has(d.id));
  }, [dishes, recipesWithData]);

  const recipesByCategory = useMemo(() => {
    return recipesWithData.reduce((acc, r) => {
      const category = r.dish?.category || "Uncategorized";
      if (!acc[category]) acc[category] = [];
      acc[category].push(r);
      return acc;
    }, {});
  }, [recipesWithData]);

  const filteredRecipesByCategory = useMemo(() => {
    if (!search) return recipesByCategory;
    return Object.fromEntries(
      Object.entries(recipesByCategory)
        .map(([cat, recs]) => [
          cat,
          recs.filter(r =>
            r.dish?.name?.toLowerCase().includes(search.toLowerCase())
          ),
        ])
        .filter(([_, recs]) => recs.length > 0)
    );
  }, [recipesByCategory, search]);

  const averageProfit = useMemo(() => {
    if (!recipesWithData.length) return 0;
    const total = recipesWithData.reduce(
      (sum, r) => sum + (parseFloat(r.costAnalysis?.profitPercentage) || 0),
      0
    );
    return (total / recipesWithData.length).toFixed(1);
  }, [recipesWithData]);

  const viewRecipeDetails = (recipe) => {
    setSelectedRecipe(recipe);
    setDialogOpen(true);
  };

  const handleDeleteRecipe = async (recipe) => {
    if (!confirm("Are you sure you want to delete this recipe?")) return;
    try {
      const res = await fetch(`/api/admin/setup/recipe`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({dishId: recipe.dish.id}) });
      const data = await res.json();
      if (data.success) {
        toast.success("Recipe deleted!");
        fetchAllData();
      } else toast.error(data.error || "Failed to delete recipe.");
    } catch {
      toast.error("Error deleting recipe.");
    }
  };

  const handleCloseDialog = () => {
    setDialogOpen(false);
    setSelectedRecipe(null);
  };

  const getProfitColor = (p) => {
    const val = parseFloat(p) || 0;
    if (val > 30) return "text-green-600 dark:text-green-400";
    if (val > 15) return "text-yellow-600 dark:text-yellow-400";
    return "text-red-600 dark:text-red-400";
  };

  // If no ingredients exist
  if (!loading && ingredients.length === 0) {
    return (
      <div className="pt-1 pb-6 px-6">
        <Card className="border-2 border-dashed mt-10">
          <CardContent className="p-12 text-center">
            <Box className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-2xl font-semibold mb-2">No Ingredients Yet</h3>
            <p className="text-muted-foreground mb-6 text-lg max-w-lg mx-auto">
              You need to add ingredients before creating recipes.  
              Ingredients define the cost and composition of your dishes.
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

      <div className="flex gap-3">
        <Button
          variant="outline"
          size="lg"
          onClick={() => (window.location.href = "/owner/setup/ingredients")}
        >
          <ShoppingBasket />
          Manage Ingredients
        </Button>
        <Button
          onClick={() => setDialogOpen(true)}
          size="lg"
          disabled={dishesWithoutRecipes.length === 0 || ingredients.length === 0}
        >
          <PlusCircle className="w-5 h-5 mr-2" />
          Add Recipe
        </Button>
      </div>
    </div>

    {/* If no ingredients exist */}
    {ingredients.length === 0 ? (
      <Card className="border-2 border-dashed">
        <CardContent className="p-12 text-center">
          <ChefHat className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-2xl font-semibold mb-2">No Ingredients Found</h3>
          <p className="text-muted-foreground mb-6 text-lg">
            Recipes are built using ingredients. Please add your ingredients first before creating recipes.
          </p>
          <Button
            onClick={() => (window.location.href = "/owner/inventory/ingredients")}
            size="lg"
          >
            Go to Ingredients
          </Button>
        </CardContent>
      </Card>
    ) : (
      <>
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
            onChange={(e) => setSearch(e.target.value)}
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
                {recipes.map((recipe) => (
                  <Card
                    key={recipe.dish.id}
                    className="transition-all duration-200 hover:shadow-md"
                  >
                    <CardHeader className="pb-4">
                      <div className="flex justify-between items-start mb-2">
                        <CardTitle className="text-xl font-bold">
                          {recipe.dish.name}
                        </CardTitle>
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
                        <p
                          className={`font-bold ${getProfitColor(
                            recipe.costAnalysis?.profitPercentage
                          )}`}
                        >
                          {recipe.costAnalysis?.profitPercentage || 0}% Profit
                        </p>
                        <p className="text-muted-foreground">
                          {recipe.recipeItems?.length || 0} Ingredients
                        </p>
                      </div>
                      <div className="flex justify-between items-center mt-2 text-sm text-muted-foreground">
                        <span>ETB {recipe.dish.price}</span>
                        <span>
                          Cost: ETB{" "}
                          {recipe.costAnalysis?.totalCost?.toFixed(2) || 0}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))
        )}
      </>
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

/* Small Components */

function StatCard({ title, value, icon, color }) {
  const colorClasses = {
    blue: "text-blue-600 dark:text-blue-400",
    green: "text-green-600 dark:text-green-400",
    orange: "text-orange-600 dark:text-orange-400",
    purple: "text-purple-600 dark:text-purple-400",
  };
  return (
    <Card>
      <CardContent className="p-6 flex justify-between items-center">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className={`text-3xl font-bold ${colorClasses[color]}`}>{value}</p>
        </div>
        <div className="p-3 rounded-full bg-accent/30">{icon}</div>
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
            : "You need to create dishes first before you can add recipes."}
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
