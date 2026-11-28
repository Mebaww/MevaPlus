"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Pencil, Trash2, Plus, Search } from "lucide-react";
import toast from "react-hot-toast";

export default function UnitsPage() {
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterType, setFilterType] = useState("ALL");
  const [formData, setFormData] = useState({
    name: "",
    symbol: "",
    unitType: "",
    baseUnitId: "",
    conversionFactor: "",
    isBaseUnit: false,
  });

  // Fetch units
  const fetchUnits = async () => {
    try {
      const res = await fetch("/api/admin/inventory/units");
      const data = await res.json();
      setUnits(data.units || []);
    } catch (err) {
      toast.error("Failed to fetch units");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUnits();
  }, []);

  // Filter units based on search and type
  const filteredUnits = units.filter(unit => {
    const matchesSearch = unit.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         unit.symbol.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === "ALL" || unit.unitType === filterType;
    return matchesSearch && matchesType;
  });

  // Handle submit (Add or Edit)
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const method = editingUnit ? "PATCH" : "POST";
      const url = editingUnit
        ? `/api/admin/inventory/units/${editingUnit.id}`
        : "/api/admin/inventory/units";

      const payload = {
        ...formData,
        conversionFactor: formData.conversionFactor ? parseFloat(formData.conversionFactor) : null,
        baseUnitId: formData.baseUnitId ? parseInt(formData.baseUnitId) : null,
      };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Failed to save unit");

      toast.success(editingUnit ? "Unit updated!" : "Unit added!");
      setDialogOpen(false);
      resetForm();
      fetchUnits();
    } catch (err) {
      toast.error("Error saving unit");
    }
  };

  // Handle delete
  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this unit?")) return;

    try {
      const res = await fetch(`/api/admin/inventory/units/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete unit");

      toast.success("Unit deleted!");
      fetchUnits();
    } catch (err) {
      toast.error("Error deleting unit");
    }
  };

  // Open edit modal
  const openEditDialog = (unit) => {
    setEditingUnit(unit);
    setFormData({
      name: unit.name,
      symbol: unit.symbol,
      unitType: unit.unitType,
      baseUnitId: unit.baseUnitId?.toString() || "",
      conversionFactor: unit.conversionFactor?.toString() || "",
      isBaseUnit: unit.isBaseUnit || false,
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      symbol: "",
      unitType: "",
      baseUnitId: "",
      conversionFactor: "",
      isBaseUnit: false,
    });
    setEditingUnit(null);
  };

  const getUnitTypeColor = (type) => {
    const colors = {
      WEIGHT: "bg-blue-100 text-blue-800",
      VOLUME: "bg-green-100 text-green-800",
      LIQUID: "bg-purple-100 text-purple-800",
      COUNT: "bg-orange-100 text-orange-800",
    };
    return colors[type] || "bg-gray-100 text-gray-800";
  };

  const getBaseUnits = (unitType) => {
    return units.filter(unit => 
      unit.unitType === unitType && unit.isBaseUnit && !unit.isDeleted
    );
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-popover-foreground">Units</h1>
          <p className="text-muted-foreground mt-1">Manage measurement units for your inventory</p>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setDialogOpen(true);
          }}
          className="bg-primary hover:bg-primary/90"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Unit
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4" />
          <Input
            placeholder="Search units by name or symbol..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <SelectValue placeholder="Filter by type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All Types</SelectItem>
            <SelectItem value="WEIGHT">Weight</SelectItem>
            <SelectItem value="VOLUME">Volume</SelectItem>
            <SelectItem value="LIQUID">Liquid</SelectItem>
            <SelectItem value="COUNT">Count</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Units Table */}
      <div className="border rounded-lg bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Symbol</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Base Unit</TableHead>
              <TableHead>Conversion</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8">
                  <div className="flex justify-center">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                  </div>
                </TableCell>
              </TableRow>
            ) : filteredUnits.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  No units found. {searchTerm || filterType !== "ALL" ? "Try changing your filters." : "Get started by adding your first unit."}
                </TableCell>
              </TableRow>
            ) : (
              filteredUnits.map((unit) => (
                <TableRow key={unit.id} className="">
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      {unit.name}
                      {unit.isBaseUnit && (
                        <Badge variant="secondary" className="text-xs">
                          Base
                        </Badge>
                      )}
                      {unit.isDefault && (
                        <Badge variant="outline" className="text-xs">
                          Default
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={'outline'} className="px-2 py-1  text-sm font-mono">
                      {unit.symbol}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={getUnitTypeColor(unit.unitType)}>
                      {unit.unitType}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {unit.baseUnit ? (
                      <span className="text-sm text-muted-foreground">
                        {unit.baseUnit.name} ({unit.baseUnit.symbol})
                      </span>
                    ) : unit.isBaseUnit ? (
                      <span className="text-sm text-muted-foreground">— Base Unit —</span>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {unit.conversionFactor ? (
                      <span className="text-sm font-mono">
                        1{unit.symbol} = {unit.conversionFactor}{unit.baseUnit?.symbol}
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditDialog(unit)}
                        className="h-8 w-8"
                      >
                        <Pencil className="w-3 h-3 text-blue-600" />
                      </Button>
                      {!unit.isDefault && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(unit.id)}
                          className="h-8 w-8"
                        >
                          <Trash2 className="w-3 h-3 text-red-600" />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Summary */}
      {!loading && (
        <div className="text-sm text-muted-foreground">
          Showing {filteredUnits.length} of {units.length} units
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingUnit ? "Edit Unit" : "Add New Unit"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Name</label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., kilogram, liter, piece"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Symbol</label>
              <Input
                value={formData.symbol}
                onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                placeholder="e.g., kg, L, pcs"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Type</label>
              <Select
                value={formData.unitType}
                onValueChange={(value) => setFormData({ ...formData, unitType: value, baseUnitId: "" })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select unit type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WEIGHT">Weight</SelectItem>
                  <SelectItem value="VOLUME">Volume</SelectItem>
                  <SelectItem value="LIQUID">Liquid</SelectItem>
                  <SelectItem value="COUNT">Count</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.unitType && !formData.isBaseUnit && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Base Unit</label>
                <Select
                  value={formData.baseUnitId}
                  onValueChange={(value) => setFormData({ ...formData, baseUnitId: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select base unit" />
                  </SelectTrigger>
                  <SelectContent>
                    {getBaseUnits(formData.unitType).map((baseUnit) => (
                      <SelectItem key={baseUnit.id} value={baseUnit.id.toString()}>
                        {baseUnit.name} ({baseUnit.symbol})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {formData.baseUnitId && !formData.isBaseUnit && (
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Conversion Factor (1{formData.symbol || "this"} = ?{getBaseUnits(formData.unitType).find(u => u.id === parseInt(formData.baseUnitId))?.symbol || "base"})
                </label>
                <Input
                  type="number"
                  step="0.001"
                  value={formData.conversionFactor}
                  onChange={(e) => setFormData({ ...formData, conversionFactor: e.target.value })}
                  placeholder="e.g., 1000 for grams to kilograms"
                  required
                />
                <p className="text-xs text-muted-foreground">
                  How many of this unit equal one base unit?
                </p>
              </div>
            )}

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="isBaseUnit"
                checked={formData.isBaseUnit}
                onChange={(e) => setFormData({ 
                  ...formData, 
                  isBaseUnit: e.target.checked,
                  baseUnitId: "",
                  conversionFactor: ""
                })}
                className="rounded border-gray-300"
              />
              <label htmlFor="isBaseUnit" className="text-sm font-medium">
                This is a base unit
              </label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-primary hover:bg-primary/90 "
              >
                {editingUnit ? "Save Changes" : "Add Unit"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}