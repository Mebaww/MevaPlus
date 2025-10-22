"use client";

import { useEffect, useState, useMemo } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Filter,
  Download,
  MoreVertical,
  Eye,
  BarChart3,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import toast from "react-hot-toast";

export default function IngredientsPage() {
  const [ingredients, setIngredients] = useState([]);
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [stockFilter, setStockFilter] = useState("ALL");
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState("table");
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    category: "",
    unitId: "",
    costPerUnit: "",
    minStock: "",
    maxStock: "",
    trackExpiry: false,
    shelfLifeDays: "",
  });

  const BASE_URL = "/api/admin";

  useEffect(() => {
    fetchIngredients();
    fetchUnits();
  }, []);

  async function fetchIngredients() {
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/setup/ingredients`);
      const data = await res.json();
      if (data.success) {
        setIngredients(data.data);
      }
    } catch (err) {
      toast.error("Failed to fetch ingredients");
    } finally {
      setLoading(false);
    }
  }

  async function fetchUnits() {
    try {
      const res = await fetch(`${BASE_URL}/inventory/units`);
      const data = await res.json();
      if (data.units) setUnits(data.units);
    } catch (err) {
      console.error(err);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const method = editing ? "PATCH" : "POST";
      const url = editing
        ? `${BASE_URL}/setup/ingredients/${editing.id}`
        : `${BASE_URL}/setup/ingredients`;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        toast.success(
          `Ingredient ${editing ? "updated" : "created"} successfully`
        );
        fetchIngredients();
        setDialogOpen(false);
        setEditing(null);
        resetForm();
      } else {
        toast.error("Something went wrong");
      }
    } catch (err) {
      toast.error("Error saving ingredient");
    }
  }

  async function handleDelete(id) {
    if (!confirm("Are you sure you want to delete this ingredient?")) return;

    try {
      const res = await fetch(`${BASE_URL}/setup/ingredients/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast.success("Ingredient deleted");
        fetchIngredients();
      } else toast.error("Failed to delete");
    } catch (err) {
      toast.error("Error deleting ingredient");
    }
  }

  function openEditDialog(ingredient) {
    setEditing(ingredient);
    setFormData({
      name: ingredient.name,
      description: ingredient.description || "",
      category: ingredient.category || "",
      unitId: ingredient.unitId,
      costPerUnit: ingredient.costPerUnit,
      minStock: ingredient.minStock || "",
      maxStock: ingredient.maxStock || "",
      trackExpiry: ingredient.trackExpiry || false,
      shelfLifeDays: ingredient.shelfLifeDays || "",
    });
    setDialogOpen(true);
  }

  function resetForm() {
    setFormData({
      name: "",
      description: "",
      category: "",
      unitId: "",
      costPerUnit: "",
      minStock: "",
      maxStock: "",
      trackExpiry: false,
      shelfLifeDays: "",
    });
  }

  // Filter and search logic
  const filteredIngredients = useMemo(() => {
    let filtered = ingredients;

    // Search filter
    if (searchTerm.trim()) {
      filtered = filtered.filter((i) =>
        `${i.name} ${i.description} ${i.category}`
          .toLowerCase()
          .includes(searchTerm.toLowerCase())
      );
    }

    // Category filter
    if (categoryFilter !== "ALL") {
      filtered = filtered.filter((i) => i.category === categoryFilter);
    }

    // Stock status filter
    if (stockFilter !== "ALL") {
      filtered = filtered.filter((i) => i.stockStatus === stockFilter);
    }

    return filtered;
  }, [ingredients, searchTerm, categoryFilter, stockFilter]);

  // Get unique categories for filter
  const categories = useMemo(() => {
    const cats = new Set();
    ingredients.forEach((ing) => {
      if (ing.category) cats.add(ing.category);
    });
    return Array.from(cats);
  }, [ingredients]);

  // Analytics data
  const analytics = useMemo(() => {
    const totalIngredients = ingredients.length;
    const inStock = ingredients.filter(
      (i) => i.stockStatus === "IN_STOCK"
    ).length;
    const lowStock = ingredients.filter(
      (i) => i.stockStatus === "LOW_STOCK"
    ).length;
    const outOfStock = ingredients.filter(
      (i) => i.stockStatus === "OUT_OF_STOCK"
    ).length;
    const totalValue = ingredients.reduce(
      (sum, ing) => sum + ing.currentStock * ing.costPerUnit,
      0
    );

    return {
      totalIngredients,
      inStock,
      lowStock,
      outOfStock,
      totalValue,
      inStockPercentage: ((inStock / totalIngredients) * 100).toFixed(1),
    };
  }, [ingredients]);

  const exportToCSV = () => {
    const headers = [
      "Name",
      "Category",
      "Description",
      "Current Stock",
      "Unit",
      "Cost/Unit",
      "Min Stock",
      "Status",
      "Total Value",
    ];
    const csvData = filteredIngredients.map((item) => [
      item.name,
      item.category || "",
      item.description || "",
      item.currentStock,
      item.unit?.symbol,
      item.costPerUnit,
      item.minStock || "",
      item.stockStatus,
      (item.currentStock * item.costPerUnit).toFixed(2),
    ]);

    const csvContent = [
      headers.join(","),
      ...csvData.map((row) => row.map((field) => `"${field}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ingredients-${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const getStockStatusColor = (status) => {
    switch (status) {
      case "IN_STOCK":
        return "bg-green-100 text-green-800 border-green-200";
      case "LOW_STOCK":
        return "bg-yellow-100 text-yellow-800 border-yellow-200";
      case "OUT_OF_STOCK":
        return "bg-red-100 text-red-800 border-red-200";
      default:
        return "bg-gray-100 text-gray-800 border-gray-200";
    }
  };

  const getStockStatusText = (status) => {
    switch (status) {
      case "IN_STOCK":
        return "In Stock";
      case "LOW_STOCK":
        return "Low Stock";
      case "OUT_OF_STOCK":
        return "Out of Stock";
      default:
        return status;
    }
  };

  return (
    <div className="px-4 pb-6 space-y-4">
      {/* Analytics Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Total
                </p>
                <p className="text-2xl font-bold">
                  {analytics.totalIngredients}
                </p>
              </div>
              <BarChart3 className="w-8 h-8 text-blue-500 opacity-60" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  In Stock
                </p>
                <p className="text-2xl font-bold text-green-600">
                  {analytics.inStock}
                </p>
              </div>
              <div className="text-xs text-green-600 font-semibold">
                {analytics.inStockPercentage}%
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Low Stock
                </p>
                <p className="text-2xl font-bold text-yellow-600">
                  {analytics.lowStock}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Out of Stock
                </p>
                <p className="text-2xl font-bold text-red-600">
                  {analytics.outOfStock}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">
                  Total Value
                </p>
                <p className="text-2xl font-bold text-purple-600">
                  {analytics.totalValue.toLocaleString()} ETB
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Header with Controls */}
      <Card>
        <CardHeader>
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <CardTitle className="text-xl font-semibold">
              Ingredients Management
            </CardTitle>

            <div className="flex flex-col sm:flex-row gap-3">
              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Search ingredients..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 w-full sm:w-64"
                />
              </div>

              {/* View Toggle */}
              <div className="flex border rounded-lg overflow-hidden">
                <Button
                  variant={viewMode === "table" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("table")}
                  className="rounded-none px-3"
                >
                  Table
                </Button>
                <Button
                  variant={viewMode === "cards" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("cards")}
                  className="rounded-none px-3"
                >
                  Cards
                </Button>
              </div>

              {/* Filter Toggle */}
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-2"
              >
                <Filter className="w-4 h-4" />
                Filters
              </Button>

              {/* Export */}
              <Button
                variant="outline"
                onClick={exportToCSV}
                className="flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Export
              </Button>

              {/* Add Button */}
              <Button
                className="bg-[#03513e] text-white hover:bg-[#04624a] flex items-center gap-2"
                onClick={() => {
                  setEditing(null);
                  resetForm();
                  setDialogOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Add Ingredient
              </Button>
            </div>
          </div>

          {/* Expandable Filters */}
          {showFilters && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
              <div>
                <Label>Category</Label>
                <Select
                  value={categoryFilter}
                  onValueChange={setCategoryFilter}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Categories</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Stock Status</Label>
                <Select value={stockFilter} onValueChange={setStockFilter}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Statuses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Statuses</SelectItem>
                    <SelectItem value="IN_STOCK">In Stock</SelectItem>
                    <SelectItem value="LOW_STOCK">Low Stock</SelectItem>
                    <SelectItem value="OUT_OF_STOCK">Out of Stock</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Active Filters Display */}
              <div className="flex items-end">
                <div className="flex flex-wrap gap-2">
                  {(categoryFilter !== "ALL" || stockFilter !== "ALL") && (
                    <>
                      <span className="text-sm text-muted-foreground">
                        Active filters:
                      </span>
                      {categoryFilter !== "ALL" && (
                        <Badge variant="secondary">{categoryFilter}</Badge>
                      )}
                      {stockFilter !== "ALL" && (
                        <Badge variant="secondary">
                          {getStockStatusText(stockFilter)}
                        </Badge>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardHeader>

        <CardContent>
          {loading ? (
            <div className="text-center py-8">Loading ingredients...</div>
          ) : filteredIngredients.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No ingredients found.{" "}
              {searchTerm || categoryFilter !== "ALL" || stockFilter !== "ALL"
                ? "Try adjusting your filters."
                : ""}
            </div>
          ) : viewMode === "table" ? (
            /* Table View */
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Current Stock</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Cost/Unit</TableHead>
                    <TableHead>Min Stock</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Total Value</TableHead>
                    <TableHead className="w-[100px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredIngredients.map((ingredient) => (
                    <TableRow key={ingredient.id}>
                      <TableCell className="font-medium">
                        <div>{ingredient.name}</div>
                      </TableCell>
                      <TableCell>
                        {ingredient.category ? (
                          <Badge variant="outline">{ingredient.category}</Badge>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold">
                          {ingredient.currentStock}
                        </div>
                      </TableCell>
                      <TableCell>{ingredient.unit?.symbol}</TableCell>
                      <TableCell>{ingredient.costPerUnit} ETB</TableCell>
                      <TableCell>{ingredient.minStock || "-"}</TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={getStockStatusColor(
                            ingredient.stockStatus
                          )}
                        >
                          {getStockStatusText(ingredient.stockStatus)}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-semibold">
                        {(
                          ingredient.currentStock * ingredient.costPerUnit
                        ).toLocaleString()}{" "}
                        ETB
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => openEditDialog(ingredient)}
                            >
                              <Pencil className="w-4 h-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                /* View details */
                              }}
                            >
                              <Eye className="w-4 h-4 mr-2" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => handleDelete(ingredient.id)}
                              className="text-red-600"
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            /* Card View (for smaller datasets) */
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredIngredients.map((ingredient) => (
                <Card key={ingredient.id} className="shadow-sm border">
                  <CardHeader className="pb-2">
                    <div className="flex justify-between items-start">
                      <CardTitle className="text-lg font-medium">
                        {ingredient.name}
                      </CardTitle>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => openEditDialog(ingredient)}
                          >
                            <Pencil className="w-4 h-4 mr-2" />
                            Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDelete(ingredient.id)}
                            className="text-red-600"
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    {ingredient.category && (
                      <Badge variant="outline" className="w-fit">
                        {ingredient.category}
                      </Badge>
                    )}
                  </CardHeader>

                  <CardContent className="text-sm text-muted-foreground space-y-2">
                    <p className="line-clamp-2">
                      {ingredient.description || "No description"}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="font-medium">Stock:</span>
                        <br />
                        {ingredient.currentStock} {ingredient.unit?.symbol}
                      </div>
                      <div>
                        <span className="font-medium">Cost:</span>
                        <br />
                        {ingredient.costPerUnit} ETB/{ingredient.unit?.symbol}
                      </div>
                    </div>
                    <Badge
                      className={getStockStatusColor(ingredient.stockStatus)}
                    >
                      {getStockStatusText(ingredient.stockStatus)}
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Ingredient" : "Add New Ingredient"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Name *</Label>
                <Input
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Category</Label>
                <Input
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({ ...formData, category: e.target.value })
                  }
                  placeholder="e.g., Dairy, Spices, Meat"
                />
              </div>

              <div className="space-y-2">
                <Label>Unit *</Label>
                <Select
                  value={formData.unitId?.toString() || ""}
                  onValueChange={(val) =>
                    setFormData({ ...formData, unitId: parseInt(val) })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select unit" />
                  </SelectTrigger>
                  <SelectContent>
                    {units.map((u) => (
                      <SelectItem key={u.id} value={u.id.toString()}>
                        {u.name} ({u.symbol})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Cost per Unit (ETB) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.costPerUnit}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      costPerUnit:
                        e.target.value === "" ? "" : Number(e.target.value),
                    })
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <Label>Minimum Stock</Label>
                <Input
                  type="number"
                  value={formData.minStock}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      minStock:
                        e.target.value === "" ? "" : Number(e.target.value),
                    })
                  }
                  placeholder="Alert when stock is low"
                />
              </div>

              <div className="space-y-2">
                <Label>Maximum Stock</Label>
                <Input
                  type="number"
                  value={formData.maxStock}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      maxStock:
                        e.target.value === "" ? "" : Number(e.target.value),
                    })
                  }
                  placeholder="Maximum storage capacity"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Input
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                placeholder="Brief description of the ingredient"
              />
            </div>

            <DialogFooter>
              <Button
                type="submit"
                className="bg-[#03513e] text-white hover:bg-[#04624a]"
              >
                {editing ? "Update Ingredient" : "Create Ingredient"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
