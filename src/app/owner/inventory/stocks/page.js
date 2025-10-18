"use client";

import { useEffect, useState, useMemo } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
  RefreshCcw,
  Download,
  Filter,
  BarChart3,
  TrendingUp,
  TrendingDown,
  DollarSign,
  Activity,
  Eye,
  EyeOff,
  Search,
  ChevronDown,
  Table as TableIcon,
  Plus,
} from "lucide-react";
import { format, subDays, startOfMonth, endOfMonth } from "date-fns";
import { cn } from "@/lib/utils";
import ManualStockAdjustmentDialog from "@/components/admin/shared/stock/StockAdjustment";

export default function InventoryStocks() {
  const [stockMovements, setStockMovements] = useState([]);
  const [ingredients, setIngredients] = useState([]);
  const [units, setUnits] = useState([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState({
    start: "",
    end: "",
  });
  const [viewMode, setViewMode] = useState("table");
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [showFilters, setShowFilters] = useState(false);
  const [adjustmentDialogOpen, setAdjustmentDialogOpen] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await axios.get("/api/admin/inventory/stock-movements");
      if (res.status === 200) {
        const movements = res.data?.data || [];
        setStockMovements(movements);

        // Extract ingredients and units from the stock movements data
        const extractedIngredients = [];
        const extractedUnits = new Set();

        movements.forEach((movement) => {
          if (
            movement.ingredient &&
            !extractedIngredients.find((i) => i.id === movement.ingredient.id)
          ) {
            extractedIngredients.push(movement.ingredient);
          }
          if (
            movement.unit &&
            !Array.from(extractedUnits).find((u) => u.id === movement.unit.id)
          ) {
            extractedUnits.add(movement.unit);
          }
          if (
            movement.ingredient?.unit &&
            !Array.from(extractedUnits).find(
              (u) => u.id === movement.ingredient.unit.id
            )
          ) {
            extractedUnits.add(movement.ingredient.unit);
          }
        });

        setIngredients(extractedIngredients);
        setUnits(Array.from(extractedUnits));
      }
    } catch (error) {
      console.error("Error fetching stock movements:", error);
      toast.error("Failed to load stock movements");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Analytics calculations
  const analytics = useMemo(() => {
    const totalMovements = stockMovements.length;
    const totalValue = stockMovements.reduce(
      (sum, item) => sum + (item.cost || 0),
      0
    );
    const purchaseValue = stockMovements
      .filter((item) => item.movementType === "PURCHASE")
      .reduce((sum, item) => sum + (item.cost || 0), 0);
    const consumptionValue = stockMovements
      .filter((item) => item.movementType === "CONSUMPTION")
      .reduce((sum, item) => sum + (item.cost || 0), 0);

    const movementTypes = stockMovements.reduce((acc, item) => {
      acc[item.movementType] = (acc[item.movementType] || 0) + 1;
      return acc;
    }, {});

    const topIngredients = stockMovements.reduce((acc, item) => {
      const ingredientName = item.ingredient?.name;
      if (ingredientName) {
        if (!acc[ingredientName]) {
          acc[ingredientName] = {
            totalCost: 0,
            totalQuantity: 0,
            movements: 0,
            ingredient: item.ingredient,
          };
        }
        acc[ingredientName].totalCost += item.cost || 0;
        acc[ingredientName].totalQuantity += item.quantity || 0;
        acc[ingredientName].movements += 1;
      }
      return acc;
    }, {});

    return {
      totalMovements,
      totalValue,
      purchaseValue,
      consumptionValue,
      movementTypes,
      topIngredients: Object.entries(topIngredients)
        .map(([name, stats]) => ({ name, ...stats }))
        .sort((a, b) => b.totalCost - a.totalCost)
        .slice(0, 10),
    };
  }, [stockMovements]);

  const filteredData = useMemo(() => {
    return stockMovements.filter((item) => {
      const matchesSearch = item.ingredient?.name
        ?.toLowerCase()
        .includes(search.toLowerCase());
      const matchesType =
        typeFilter === "ALL" || item.movementType === typeFilter;
      const matchesCategory =
        categoryFilter === "ALL" ||
        item.ingredient?.category?.toLowerCase() ===
          categoryFilter.toLowerCase();
      const movementDate = new Date(item.movementDate);
      const matchesDate =
        (!dateRange.start ||
          movementDate >= new Date(dateRange.start + "T00:00:00")) &&
        (!dateRange.end ||
          movementDate <= new Date(dateRange.end + "T23:59:59"));
      return matchesSearch && matchesType && matchesCategory && matchesDate;
    });
  }, [stockMovements, search, typeFilter, categoryFilter, dateRange]);

  const categories = useMemo(() => {
    const cats = new Set();
    stockMovements.forEach((item) => {
      if (item.ingredient?.category) {
        cats.add(item.ingredient.category);
      }
    });
    return Array.from(cats);
  }, [stockMovements]);

  const toggleRowExpansion = (id) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  const exportToCSV = () => {
    const headers = [
      "Date",
      "Ingredient",
      "Category",
      "Type",
      "Quantity",
      "Unit",
      "Cost",
      "Previous Stock",
      "New Stock",
      "User",
      "Notes",
    ];

    const csvData = filteredData.map((item) => [
      format(new Date(item.movementDate), "yyyy-MM-dd"),
      item.ingredient?.name || "",
      item.ingredient?.category || "",
      item.movementType,
      item.quantity,
      item.unit?.symbol || "",
      item.cost || 0,
      item.previousStock,
      item.newStock,
      item.user?.name || "",
      item.notes || "",
    ]);

    const csvContent = [
      headers.join(","),
      ...csvData.map((row) => row.map((field) => `"${field}"`).join(",")),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `stock-movements-${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  const quickDateRanges = {
    Today: {
      start: format(new Date(), "yyyy-MM-dd"),
      end: format(new Date(), "yyyy-MM-dd"),
    },
    "Last 7 Days": {
      start: format(subDays(new Date(), 7), "yyyy-MM-dd"),
      end: format(new Date(), "yyyy-MM-dd"),
    },
    "This Month": {
      start: format(startOfMonth(new Date()), "yyyy-MM-dd"),
      end: format(endOfMonth(new Date()), "yyyy-MM-dd"),
    },
  };

  return (
    <div className="space-y-6 p-4 md:p-4">
      <div className="flex justify-end">
        <Button
          variant="default"
          size="sm"
          onClick={() => setAdjustmentDialogOpen(true)}
          className="flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Adjust Stock
        </Button>
      </div>

      {/* Manual Stock Adjustment Dialog */}
      <ManualStockAdjustmentDialog
        open={adjustmentDialogOpen}
        onClose={() => setAdjustmentDialogOpen(false)}
        ingredients={ingredients}
        units={units}
        onSuccess={() => {
          fetchData(); // Refresh the data
          toast.success("Stock adjustment completed!");
        }}
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm font-medium text-muted-foreground">
                  Total Movements
                </p>
                <p className="text-xl md:text-3xl font-bold">
                  {analytics.totalMovements}
                </p>
              </div>
              <div className="p-2 md:p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                <Activity className="w-4 h-4 md:w-6 md:h-6 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm font-medium text-muted-foreground">
                  Total Value
                </p>
                <p className="text-xl md:text-3xl font-bold">
                  {analytics.totalValue.toLocaleString()} Br
                </p>
              </div>
              <div className="p-2 md:p-3 bg-green-100 dark:bg-green-900/30 rounded-full">
                <DollarSign className="w-4 h-4 md:w-6 md:h-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm font-medium text-muted-foreground">
                  Purchases
                </p>
                <p className="text-xl md:text-3xl font-bold text-blue-600">
                  {analytics.purchaseValue.toLocaleString()} Br
                </p>
              </div>
              <div className="p-2 md:p-3 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                <TrendingUp className="w-4 h-4 md:w-6 md:h-6 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm font-medium text-muted-foreground">
                  Consumption
                </p>
                <p className="text-xl md:text-3xl font-bold text-red-600">
                  {analytics.consumptionValue.toLocaleString()} Br
                </p>
              </div>
              <div className="p-2 md:p-3 bg-red-100 dark:bg-red-900/30 rounded-full">
                <TrendingDown className="w-4 h-4 md:w-6 md:h-6 text-red-600 dark:text-red-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Controls Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle className="text-lg md:text-xl font-semibold">
              Stock Movements
            </CardTitle>

            {/* Primary Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* View Toggle */}
              <div className="flex border rounded-lg ">
                <Button
                  variant={viewMode === "table" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("table")}
                  className="rounded-none px-3"
                >
                  <TableIcon className="w-4 h-4" />
                </Button>
                <Button
                  variant={viewMode === "analytics" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("analytics")}
                  className="rounded-none px-3"
                >
                  <BarChart3 className="w-4 h-4" />
                </Button>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="Search..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 w-32 md:w-40"
                />
              </div>

              {/* Filter Toggle */}
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-2"
              >
                <Filter className="w-4 h-4" />
                Filters
                <ChevronDown
                  className={cn(
                    "w-4 h-4 transition-transform",
                    showFilters && "rotate-180"
                  )}
                />
              </Button>

              {/* Export & Refresh */}
              <Button
                variant="outline"
                size="sm"
                onClick={exportToCSV}
                className="flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={fetchData}
                disabled={loading}
                className="flex items-center gap-2"
              >
                <RefreshCcw
                  className={cn("w-4 h-4", loading && "animate-spin")}
                />
              </Button>
            </div>
          </div>

          {/* Expandable Filters Section */}
          {showFilters && (
            <div className="pt-4 border-t mt-4">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Type Filter */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Movement Type</label>
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="w-full border rounded-md px-3 py-2 text-sm"
                  >
                    <option value="ALL">All Types</option>
                    <option value="PURCHASE">Purchase</option>
                    <option value="ADJUSTMENT">Adjustment</option>
                    <option value="CONSUMPTION">Consumption</option>
                  </select>
                </div>

                {/* Category Filter */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Category</label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full border rounded-md px-3 py-2 text-sm"
                  >
                    <option value="ALL">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quick Date Ranges */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Quick Dates</label>
                  <div className="flex gap-2 flex-wrap">
                    {Object.entries(quickDateRanges).map(([label, range]) => (
                      <Button
                        key={label}
                        variant="outline"
                        size="sm"
                        onClick={() => setDateRange(range)}
                        className="text-xs"
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Custom Date Range */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Custom Range</label>
                  <div className="flex gap-2">
                    <Input
                      type="date"
                      value={dateRange.start}
                      onChange={(e) =>
                        setDateRange({ ...dateRange, start: e.target.value })
                      }
                      className="text-sm"
                    />
                    <Input
                      type="date"
                      value={dateRange.end}
                      onChange={(e) =>
                        setDateRange({ ...dateRange, end: e.target.value })
                      }
                      className="text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Active Filters Display */}
              <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t">
                <span className="text-sm text-muted-foreground">
                  Active filters:
                </span>
                {typeFilter !== "ALL" && (
                  <Badge variant="secondary" className="text-xs">
                    Type: {typeFilter}
                  </Badge>
                )}
                {categoryFilter !== "ALL" && (
                  <Badge variant="secondary" className="text-xs">
                    Category: {categoryFilter}
                  </Badge>
                )}
                {(dateRange.start || dateRange.end) && (
                  <Badge variant="secondary" className="text-xs">
                    Date: {dateRange.start || "Start"} to{" "}
                    {dateRange.end || "End"}
                  </Badge>
                )}
                {search && (
                  <Badge variant="secondary" className="text-xs">
                    Search: {search}
                  </Badge>
                )}
              </div>
            </div>
          )}
        </CardHeader>

        <CardContent>
          {viewMode === "analytics" ? (
            <div className="space-y-6">
              {/* Movement Type Distribution */}
              <Card>
                <CardHeader>
                  <CardTitle>Movement Type Distribution</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {Object.entries(analytics.movementTypes).map(
                      ([type, count]) => (
                        <div
                          key={type}
                          className="flex items-center justify-between p-4 border rounded-lg"
                        >
                          <div>
                            <p className="font-semibold">{type}</p>
                            <p className="text-2xl font-bold text-primary">
                              {count}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {(
                                (count / analytics.totalMovements) *
                                100
                              ).toFixed(1)}
                              % of total
                            </p>
                          </div>
                          <Badge
                            variant={
                              type === "PURCHASE"
                                ? "default"
                                : type === "CONSUMPTION"
                                  ? "destructive"
                                  : "secondary"
                            }
                          >
                            {type}
                          </Badge>
                        </div>
                      )
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Top Ingredients */}
              <Card>
                <CardHeader>
                  <CardTitle>Top Ingredients by Cost</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {analytics.topIngredients.map((ingredient, index) => (
                      <div
                        key={ingredient.name}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-bold">
                            {index + 1}
                          </div>
                          <div>
                            <p className="font-semibold">{ingredient.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {ingredient.movements} movements •{" "}
                              {ingredient.totalQuantity}{" "}
                              {ingredient.ingredient.unit.symbol}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-bold">
                            {ingredient.totalCost.toLocaleString()} Br
                          </p>
                          <p className="text-sm text-muted-foreground">
                            Stock: {ingredient.ingredient.currentStock}{" "}
                            {ingredient.ingredient.unit.symbol}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          ) : /* Table View */
          loading ? (
            <div className="text-center py-10 text-muted-foreground">
              Loading stock movements...
            </div>
          ) : filteredData.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              No stock movements found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Ingredient</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Stock Change</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredData.map((item) => (
                    <>
                      <TableRow
                        key={item.id}
                        className="cursor-pointer hover:bg-muted/50"
                      >
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {format(
                                new Date(item.movementDate),
                                "MMM dd, yyyy"
                              )}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(item.movementDate), "HH:mm")}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="font-medium">
                          <div>
                            {item.ingredient?.name}
                            <div className="text-xs text-muted-foreground">
                              Cost: {item.ingredient?.costPerUnit} Br/
                              {item.unit?.symbol}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {item.ingredient?.category ? (
                            <Badge variant="outline">
                              {item.ingredient.category}
                            </Badge>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={cn(
                              "text-xs",
                              item.movementType === "PURCHASE"
                                ? "bg-green-100 text-green-800"
                                : item.movementType === "ADJUSTMENT"
                                  ? "bg-yellow-100 text-yellow-800"
                                  : "bg-blue-100 text-blue-800"
                            )}
                          >
                            {item.movementType}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">
                            {item.quantity} {item.unit?.symbol}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="font-semibold">
                            {item.cost
                              ? `${item.cost.toLocaleString()} Br`
                              : "—"}
                          </div>
                          {item.cost && (
                            <div className="text-xs text-muted-foreground">
                              Unit: {(item.cost / item.quantity).toFixed(2)} Br
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <span
                              className={cn(
                                "text-sm",
                                item.newStock > item.previousStock
                                  ? "text-green-600"
                                  : "text-red-600"
                              )}
                            >
                              {item.previousStock.toFixed(2)}
                            </span>
                            <span>→</span>
                            <span
                              className={cn(
                                "font-semibold",
                                item.newStock > item.previousStock
                                  ? "text-green-600"
                                  : "text-red-600"
                              )}
                            >
                              {item.newStock.toFixed(2)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {item.unit?.symbol}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="font-medium">
                              {item.user?.name || "—"}
                            </span>
                            {item.user?.email && (
                              <span className="text-xs text-muted-foreground">
                                {item.user.email}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleRowExpansion(item.id)}
                          >
                            {expandedRows.has(item.id) ? (
                              <EyeOff className="w-3 h-3" />
                            ) : (
                              <Eye className="w-3 h-3" />
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                      {expandedRows.has(item.id) && (
                        <TableRow>
                          <TableCell colSpan={9} className="bg-muted/30">
                            <div className="p-4 space-y-2">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                  <h4 className="font-semibold mb-2">
                                    Details
                                  </h4>
                                  <div className="space-y-1 text-sm">
                                    <div className="flex justify-between">
                                      <span>Movement ID:</span>
                                      <span className="font-mono">
                                        {item.id}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span>Ingredient ID:</span>
                                      <span className="font-mono">
                                        {item.ingredientId}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span>Unit Type:</span>
                                      <span>{item.unit?.unitType}</span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span>Restaurant ID:</span>
                                      <span className="font-mono">
                                        {item.restaurantId}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                <div>
                                  <h4 className="font-semibold mb-2">Notes</h4>
                                  <p className="text-sm">
                                    {item.notes || "No notes provided"}
                                  </p>
                                </div>
                              </div>
                              {item.ingredient && (
                                <div className="mt-4 p-3 bg-background border rounded-lg">
                                  <h4 className="font-semibold mb-2">
                                    Current Ingredient Status
                                  </h4>
                                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                    <div>
                                      <span className="text-muted-foreground">
                                        Current Stock:
                                      </span>
                                      <p className="font-semibold">
                                        {item.ingredient.currentStock}{" "}
                                        {item.unit?.symbol}
                                      </p>
                                    </div>
                                    <div>
                                      <span className="text-muted-foreground">
                                        Min Stock:
                                      </span>
                                      <p className="font-semibold">
                                        {item.ingredient.minStock || "—"}{" "}
                                        {item.unit?.symbol}
                                      </p>
                                    </div>
                                    <div>
                                      <span className="text-muted-foreground">
                                        Cost/Unit:
                                      </span>
                                      <p className="font-semibold">
                                        {item.ingredient.costPerUnit} Br
                                      </p>
                                    </div>
                                    <div>
                                      <span className="text-muted-foreground">
                                        Status:{" "}
                                      </span>
                                      <Badge
                                        variant={
                                          item.ingredient.stockStatus ===
                                          "IN_STOCK"
                                            ? "default"
                                            : item.ingredient.stockStatus ===
                                                "LOW_STOCK"
                                              ? "secondary"
                                              : "destructive"
                                        }
                                      >
                                        {item.ingredient.stockStatus}
                                      </Badge>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
