"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Loader2,
  Plus,
  Minus,
  Calculator,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Package,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  ArrowLeftRight,
  Trash2,
} from "lucide-react";
import toast from "react-hot-toast";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

// Movement type enum matching your schema
const MovementType = {
  PURCHASE: "PURCHASE",
  CONSUMPTION: "CONSUMPTION",
  ADJUSTMENT: "ADJUSTMENT",
  WASTE: "WASTE",
  TRANSFER: "TRANSFER",
};

export default function ManualStockAdjustmentDialog({
  open,
  onClose,
  ingredients = [],
  units = [],
  currentUser,
  onSuccess,
}) {
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1); // 1: Adjustment, 2: Review
  const [formData, setFormData] = useState({
    ingredientId: "",
    movementType: "ADJUSTMENT", // Default to ADJUSTMENT
    adjustmentType: "INCREASE", // For ADJUSTMENT type only
    quantity: "",
    unitId: "",
    cost: "",
    notes: "",
    movementDate: new Date().toISOString().split("T")[0],
  });
  const [selectedIngredient, setSelectedIngredient] = useState(null);

  // Reset form when dialog opens/closes
  useEffect(() => {
    if (open) {
      setFormData({
        ingredientId: "",
        movementType: "ADJUSTMENT",
        adjustmentType: "INCREASE",
        quantity: "",
        unitId: "",
        cost: "",
        notes: "",
        movementDate: new Date().toISOString().split("T")[0],
      });
      setSelectedIngredient(null);
      setStep(1);
    }
  }, [open]);

  // Update selected ingredient when ingredient is selected
  useEffect(() => {
    if (formData.ingredientId) {
      const ingredient = ingredients.find(
        (i) => i.id === parseInt(formData.ingredientId)
      );
      setSelectedIngredient(ingredient);
      // Auto-select the ingredient's base unit
      if (ingredient && !formData.unitId) {
        setFormData((prev) => ({
          ...prev,
          unitId: ingredient.unitId.toString(),
        }));
      }
    } else {
      setSelectedIngredient(null);
    }
  }, [formData.ingredientId, formData.unitId, ingredients]);

  // Get movement type label and icon
  const getMovementTypeInfo = (type) => {
    switch (type) {
      case MovementType.PURCHASE:
        return { label: "Purchase", icon: TrendingUp, color: "text-green-600", bgColor: "bg-green-100" };
      case MovementType.CONSUMPTION:
        return { label: "Consumption", icon: TrendingDown, color: "text-blue-600", bgColor: "bg-blue-100" };
      case MovementType.ADJUSTMENT:
        return { label: "Adjustment", icon: RefreshCw, color: "text-orange-600", bgColor: "bg-orange-100" };
      case MovementType.WASTE:
        return { label: "Waste", icon: Trash2, color: "text-red-600", bgColor: "bg-red-100" };
      case MovementType.TRANSFER:
        return { label: "Transfer", icon: ArrowLeftRight, color: "text-purple-600", bgColor: "bg-purple-100" };
      default:
        return { label: type, icon: Package, color: "text-gray-600", bgColor: "bg-gray-100" };
    }
  };

  // Get compatible units for the selected ingredient
  const getCompatibleUnits = () => {
    if (!selectedIngredient) return units;

    const ingredientBaseUnit = units.find(
      (u) => u.id === selectedIngredient.unitId
    );
    if (!ingredientBaseUnit) return units;

    return units.filter((u) => u.unitType === ingredientBaseUnit.unitType);
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // Calculate stock changes based on movement type
  const calculateStockChanges = () => {
    if (!selectedIngredient || !formData.quantity) return null;

    const quantity = parseFloat(formData.quantity) || 0;
    const previousStock = selectedIngredient.currentStock || 0;

    let newStock = previousStock;
    let quantityChange = quantity;

    switch (formData.movementType) {
      case MovementType.PURCHASE:
        newStock = previousStock + quantity;
        quantityChange = quantity;
        break;
      case MovementType.CONSUMPTION:
        newStock = Math.max(0, previousStock - quantity);
        quantityChange = -quantity;
        break;
      case MovementType.ADJUSTMENT:
        if (formData.adjustmentType === "INCREASE") {
          newStock = previousStock + quantity;
          quantityChange = quantity;
        } else {
          newStock = Math.max(0, previousStock - quantity);
          quantityChange = -quantity;
        }
        break;
      case MovementType.WASTE:
        newStock = Math.max(0, previousStock - quantity);
        quantityChange = -quantity;
        break;
      case MovementType.TRANSFER:
        // Transfer could be complex - for now treat as consumption
        newStock = Math.max(0, previousStock - quantity);
        quantityChange = -quantity;
        break;
      default:
        newStock = previousStock;
        quantityChange = 0;
    }

    const stockChange = newStock - previousStock;
    const isStockLow = newStock < (selectedIngredient.minStock || 0);
    const isOutOfStock = newStock <= 0;

    return {
      previousStock,
      newStock,
      quantityChange,
      stockChange,
      isStockLow,
      isOutOfStock,
      unitSymbol: selectedIngredient.unit?.symbol || "",
    };
  };

  const stockChanges = calculateStockChanges();

  const validateForm = () => {
    if (!formData.ingredientId) {
      toast.error("Please select an ingredient");
      return false;
    }

    if (!formData.quantity || parseFloat(formData.quantity) <= 0) {
      toast.error("Please enter a valid quantity");
      return false;
    }

    if (!formData.unitId) {
      toast.error("Please select a unit");
      return false;
    }

    // Check if movement would result in negative stock
    if (
      (formData.movementType === MovementType.CONSUMPTION ||
        formData.movementType === MovementType.WASTE ||
        formData.movementType === MovementType.TRANSFER ||
        (formData.movementType === MovementType.ADJUSTMENT && formData.adjustmentType === "DECREASE")) &&
      stockChanges?.newStock < 0
    ) {
      toast.error("Insufficient stock for this movement");
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setLoading(true);
    try {
      // Calculate final quantity based on movement type
      let finalQuantity = parseFloat(formData.quantity);
      
      if (formData.movementType === MovementType.CONSUMPTION || 
          formData.movementType === MovementType.WASTE ||
          formData.movementType === MovementType.TRANSFER ||
          (formData.movementType === MovementType.ADJUSTMENT && formData.adjustmentType === "DECREASE")) {
        finalQuantity = -finalQuantity;
      }

      const payload = {
        ingredientId: parseInt(formData.ingredientId),
        movementType: formData.movementType,
        quantity: finalQuantity,
        unitId: parseInt(formData.unitId),
        cost: formData.cost ? parseFloat(formData.cost) : null,
        notes: formData.notes || `${formData.movementType.toLowerCase()} movement`,
        movementDate: formData.movementDate,
      };

      const response = await fetch("/api/admin/inventory/stock-movements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to process stock movement");
      }

      toast.success(`Stock ${formData.movementType.toLowerCase()} recorded successfully!`);
      onSuccess?.();
      onClose();
    } catch (error) {
      console.error("Error processing stock movement:", error);
      toast.error(error.message || "Failed to process stock movement");
    } finally {
      setLoading(false);
    }
  };

  const handleNextStep = () => {
    if (validateForm()) {
      setStep(2);
    }
  };

  const handleBackStep = () => {
    setStep(1);
  };

  const renderCurrentStockInfo = () => {
    if (!selectedIngredient) return null;

    return (
      <Card className="border-l-4 border-l-blue-500">
        <CardContent className="p-4">
          <h4 className="font-semibold mb-3 flex items-center gap-2">
            <Package className="w-4 h-4" />
            Current Stock Information
          </h4>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground block text-xs">Current Stock</span>
              <p className="font-bold text-lg">{selectedIngredient.currentStock} {selectedIngredient.unit?.symbol}</p>
            </div>
            <div>
              <span className="text-muted-foreground block text-xs">Minimum Stock</span>
              <p className="font-medium">{selectedIngredient.minStock || "0"} {selectedIngredient.unit?.symbol}</p>
            </div>
            <div>
              <span className="text-muted-foreground block text-xs">Cost/Unit</span>
              <p className="font-medium">{selectedIngredient.costPerUnit || "0"} ETB</p>
            </div>
            <div>
              <span className="text-muted-foreground block text-xs">Status</span>
              <Badge
                variant={
                  selectedIngredient.stockStatus === "OUT_OF_STOCK"
                    ? "destructive"
                    : selectedIngredient.stockStatus === "LOW_STOCK"
                      ? "secondary"
                      : "default"
                }
                className="mt-1"
              >
                {selectedIngredient.stockStatus?.replace(/_/g, " ") || "UNKNOWN"}
              </Badge>
            </div>
          </div>
          {selectedIngredient.category && (
            <div className="mt-2 text-xs text-muted-foreground">
              Category: {selectedIngredient.category}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  const renderStep1 = () => (
    <ScrollArea className="max-h-[40vh] pr-4">
      <div className="space-y-4">
        {/* Current Stock Information */}
        {selectedIngredient && renderCurrentStockInfo()}

        {/* Ingredient Selection */}
        <div className="space-y-2">
          <Label htmlFor="ingredient">Ingredient *</Label>
          <Select
            value={formData.ingredientId}
            onValueChange={(value) => handleInputChange("ingredientId", value)}
          >
            <SelectTrigger id="ingredient">
              <SelectValue placeholder="Select ingredient" />
            </SelectTrigger>
            <SelectContent>
              {ingredients.map((ingredient) => (
                <SelectItem key={ingredient.id} value={ingredient.id.toString()}>
                  <div className="flex justify-between items-center w-full">
                    <span>{ingredient.name}</span>
                    <span className="text-sm text-muted-foreground ml-2">
                      {ingredient.currentStock} {ingredient.unit?.symbol}
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Movement Type */}
        <div className="space-y-2">
          <Label>Movement Type *</Label>
          <Select
            value={formData.movementType}
            onValueChange={(value) => handleInputChange("movementType", value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select movement type" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(MovementType).map(([key, value]) => {
                const { label, icon: Icon, color } = getMovementTypeInfo(value);
                return (
                  <SelectItem key={key} value={value}>
                    <div className="flex items-center gap-2">
                      <Icon className={cn("w-4 h-4", color)} />
                      <span>{label}</span>
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        {/* Adjustment Type (only for ADJUSTMENT movement type) */}
        {formData.movementType === MovementType.ADJUSTMENT && (
          <div className="space-y-2">
            <Label>Adjustment Type</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={
                  formData.adjustmentType === "INCREASE" ? "default" : "outline"
                }
                onClick={() => handleInputChange("adjustmentType", "INCREASE")}
                className="flex-1"
              >
                <Plus className="w-4 h-4 mr-2" />
                Increase
              </Button>
              <Button
                type="button"
                variant={
                  formData.adjustmentType === "DECREASE" ? "default" : "outline"
                }
                onClick={() => handleInputChange("adjustmentType", "DECREASE")}
                className="flex-1"
              >
                <Minus className="w-4 h-4 mr-2" />
                Decrease
              </Button>
            </div>
          </div>
        )}

        {/* Quantity and Unit */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="quantity">Quantity *</Label>
            <Input
              id="quantity"
              type="number"
              step="0.001"
              min="0"
              value={formData.quantity}
              onChange={(e) => handleInputChange("quantity", e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="unit">Unit *</Label>
            <Select
              value={formData.unitId}
              onValueChange={(value) => handleInputChange("unitId", value)}
              disabled={!formData.ingredientId}
            >
              <SelectTrigger id="unit">
                <SelectValue placeholder="Select unit" />
              </SelectTrigger>
              <SelectContent>
                {getCompatibleUnits().map((unit) => (
                  <SelectItem key={unit.id} value={unit.id.toString()}>
                    {unit.symbol} {unit.isBaseUnit && "(Base)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Cost (Optional) */}
        <div className="space-y-2">
          <Label htmlFor="cost">Cost (Optional)</Label>
          <Input
            id="cost"
            type="number"
            step="0.01"
            min="0"
            value={formData.cost}
            onChange={(e) => handleInputChange("cost", e.target.value)}
            placeholder="0.00"
          />
          <p className="text-xs text-muted-foreground">
            Total cost for this movement. Leave empty if not applicable.
          </p>
        </div>

        {/* Date */}
        <div className="space-y-2">
          <Label htmlFor="movementDate">Movement Date</Label>
          <Input
            id="movementDate"
            type="date"
            value={formData.movementDate}
            onChange={(e) => handleInputChange("movementDate", e.target.value)}
          />
        </div>

        {/* Notes */}
        <div className="space-y-2">
          <Label htmlFor="notes">Notes (Optional)</Label>
          <textarea
            id="notes"
            value={formData.notes}
            onChange={(e) => handleInputChange("notes", e.target.value)}
            placeholder={`Reason for ${formData.movementType.toLowerCase()}...`}
            rows={3}
            className="w-full min-h-[80px] border rounded-md px-3 py-2 text-sm resize-vertical"
          />
        </div>

        {/* Stock Preview */}
        {selectedIngredient && stockChanges && (
          <Card
            className={cn(
              "border-2",
              stockChanges.isOutOfStock
                ? "border-red-200 bg-red-50"
                : stockChanges.isStockLow
                  ? "border-yellow-200 bg-yellow-50"
                  : "border-blue-200 bg-blue-50"
            )}
          >
            <CardContent className="p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Stock Change Preview</p>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-muted-foreground">Current:</span>
                    <span className="font-medium">
                      {stockChanges.previousStock} {stockChanges.unitSymbol}
                    </span>
                    <span>→</span>
                    <span
                      className={cn(
                        "font-bold",
                        stockChanges.stockChange > 0
                          ? "text-green-600"
                          : stockChanges.stockChange < 0
                            ? "text-red-600"
                            : "text-gray-600"
                      )}
                    >
                      {stockChanges.newStock} {stockChanges.unitSymbol}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Change: {stockChanges.quantityChange > 0 ? "+" : ""}
                    {stockChanges.quantityChange} {stockChanges.unitSymbol}
                  </div>
                </div>
                {stockChanges.isOutOfStock ? (
                  <AlertTriangle className="w-5 h-5 text-red-600" />
                ) : stockChanges.isStockLow ? (
                  <AlertTriangle className="w-5 h-5 text-yellow-600" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-green-600" />
                )}
              </div>
              {stockChanges.isOutOfStock && (
                <p className="text-xs text-red-600 mt-1">
                  ⚠️ Stock will be out of stock
                </p>
              )}
              {stockChanges.isStockLow && !stockChanges.isOutOfStock && (
                <p className="text-xs text-yellow-600 mt-1">
                  ⚠️ Stock will be below minimum level (
                  {selectedIngredient.minStock} {stockChanges.unitSymbol})
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </ScrollArea>
  );

  const renderStep2 = () => (
    <ScrollArea className="max-h-[40vh]">
      <div className="space-y-4 pr-4">
        <Card>
          <CardContent className="p-4">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Movement Summary
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Ingredient:</span>
                <p className="font-medium">{selectedIngredient?.name}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Movement Type:</span>
                <div className="flex items-center gap-2 mt-1">
                  {(() => {
                    const { label, icon: Icon, color, bgColor } = getMovementTypeInfo(formData.movementType);
                    return (
                      <>
                        <div className={cn("p-1 rounded", bgColor)}>
                          <Icon className={cn("w-3 h-3", color)} />
                        </div>
                        <Badge
                          variant={
                            formData.movementType === MovementType.PURCHASE
                              ? "default"
                              : formData.movementType === MovementType.CONSUMPTION
                                ? "secondary"
                                : formData.movementType === MovementType.WASTE
                                  ? "destructive"
                                  : "outline"
                          }
                        >
                          {label}
                        </Badge>
                      </>
                    );
                  })()}
                </div>
              </div>
              {formData.movementType === MovementType.ADJUSTMENT && (
                <div className="md:col-span-2">
                  <span className="text-muted-foreground">Adjustment Type:</span>
                  <Badge
                    variant={formData.adjustmentType === "INCREASE" ? "default" : "destructive"}
                    className="ml-2"
                  >
                    {formData.adjustmentType}
                  </Badge>
                </div>
              )}
              <div>
                <span className="text-muted-foreground">Quantity:</span>
                <p className="font-medium">
                  {formData.quantity} {selectedIngredient?.unit?.symbol}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Date:</span>
                <p className="font-medium">{formData.movementDate}</p>
              </div>
              {formData.cost && (
                <div className="md:col-span-2">
                  <span className="text-muted-foreground">Cost:</span>
                  <p className="font-medium">
                    {parseFloat(formData.cost).toFixed(2)} ETB
                  </p>
                </div>
              )}
              {formData.notes && (
                <div className="md:col-span-2">
                  <span className="text-muted-foreground">Notes:</span>
                  <p className="font-medium">{formData.notes}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <Calculator className="w-4 h-4" />
              Stock Impact
            </h3>

            {stockChanges && (
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                  <span>Previous Stock:</span>
                  <span className="font-bold">
                    {stockChanges.previousStock} {stockChanges.unitSymbol}
                  </span>
                </div>

                <div className="flex justify-between items-center p-3 bg-muted rounded-lg">
                  <span>Movement:</span>
                  <span
                    className={cn(
                      "font-bold",
                      stockChanges.quantityChange > 0
                        ? "text-green-600"
                        : stockChanges.quantityChange < 0
                          ? "text-red-600"
                          : "text-gray-600"
                    )}
                  >
                    {stockChanges.quantityChange > 0 ? "+" : ""}
                    {stockChanges.quantityChange} {stockChanges.unitSymbol}
                  </span>
                </div>

                <div className="flex justify-between items-center p-3 bg-primary/10 rounded-lg border-2 border-primary/20">
                  <span>New Stock:</span>
                  <span
                    className={cn(
                      "font-bold text-lg",
                      stockChanges.isOutOfStock
                        ? "text-red-600"
                        : stockChanges.isStockLow
                          ? "text-yellow-600"
                          : "text-green-600"
                    )}
                  >
                    {stockChanges.newStock} {stockChanges.unitSymbol}
                  </span>
                </div>

                {/* Stock Status Alert */}
                {stockChanges.isOutOfStock && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-center gap-2 text-red-800">
                      <AlertTriangle className="w-4 h-4" />
                      <span className="font-medium">
                        Stock will be OUT OF STOCK
                      </span>
                    </div>
                  </div>
                )}
                {stockChanges.isStockLow && !stockChanges.isOutOfStock && (
                  <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <div className="flex items-center gap-2 text-yellow-800">
                      <AlertTriangle className="w-4 h-4" />
                      <span className="font-medium">Stock will be LOW</span>
                    </div>
                    <p className="text-sm text-yellow-700 mt-1">
                      Minimum stock level: {selectedIngredient?.minStock}{" "}
                      {stockChanges.unitSymbol}
                    </p>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Ingredient Details */}
        {selectedIngredient && (
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3 flex items-center gap-2">
                <Eye className="w-4 h-4" />
                Ingredient Details
              </h3>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Category:</span>
                  <p>{selectedIngredient.category || "—"}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Cost/Unit:</span>
                  <p>{selectedIngredient.costPerUnit} ETB</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Min Stock:</span>
                  <p>
                    {selectedIngredient.minStock}{" "}
                    {selectedIngredient.unit?.symbol}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Current Status:</span>
                  <Badge
                    variant={
                      selectedIngredient.stockStatus === "OUT_OF_STOCK"
                        ? "destructive"
                        : selectedIngredient.stockStatus === "LOW_STOCK"
                          ? "secondary"
                          : "default"
                    }
                  >
                    {selectedIngredient.stockStatus?.replace(/_/g, " ")}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </ScrollArea>
  );

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calculator className="w-5 h-5" />
            Stock Movement
            {step === 2 && <Badge variant="secondary">Review</Badge>}
          </DialogTitle>
          <DialogDescription>
            {step === 1
              ? "Record stock movements including purchases, consumption, adjustments, waste, and transfers."
              : "Review the movement details before confirming."}
          </DialogDescription>
        </DialogHeader>

        {/* Step Indicator */}
        <div className="flex justify-center">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium",
                step >= 1
                  ? "bg-primary text-white"
                  : "border text-muted-foreground"
              )}
            >
              1
            </div>
            <div className="w-8 h-1 bg-primary" />
            <div
              className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium",
                step >= 2
                  ? "bg-primary text-white"
                  : "border text-muted-foreground"
              )}
            >
              2
            </div>
          </div>
        </div>

        {/* Step Content */}
        {step === 1 ? renderStep1() : renderStep2()}

        <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-4 border-t">
          {step === 1 ? (
            <>
              <Button onClick={handleNextStep} className="w-full sm:flex-none">
                Review <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={handleBackStep} className="flex-1 sm:flex-none">
                <ChevronLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
              <Button onClick={handleSubmit} disabled={loading} className="flex-1 sm:flex-none">
                {loading && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Confirm Movement
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}