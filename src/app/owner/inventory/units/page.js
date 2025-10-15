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
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "@/components/ui/card";
import { Pencil, Trash2, Plus } from "lucide-react";
import toast from "react-hot-toast";

export default function UnitsPage() {
  const [units, setUnits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    symbol: "",
    unitType: "",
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

  // Handle submit (Add or Edit)
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const method = editingUnit ? "PATCH" : "POST";
      const url = editingUnit
        ? `/api/admin/inventory/units/${editingUnit.id}`
        : "/api/admin/inventory/units";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) throw new Error("Failed to save unit");

      toast.success(editingUnit ? "Unit updated!" : "Unit added!");
      setDialogOpen(false);
      setFormData({ name: "", symbol: "", unitType: "" });
      setEditingUnit(null);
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
    });
    setDialogOpen(true);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-popover-foreground">Units</h1>
        <Button
          onClick={() => {
            setEditingUnit(null);
            setFormData({ name: "", symbol: "", unitType: "" });
            setDialogOpen(true);
          }}
          className="bg-primary hover:bg-[#04634b] text-white"
        >
          <Plus className="w-4 h-4 mr-2" /> Add Unit
        </Button>
      </div>

      {loading ? (
        <p>Loading units...</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {units.map((unit) => (
            <Card key={unit.id} className="bordershadow-sm">
              <CardHeader className="flex flex-row justify-between items-center">
                <CardTitle className="text-lg font-semibold">
                  {unit.name} ({unit.symbol})
                </CardTitle>
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => openEditDialog(unit)}
                  >
                    <Pencil className="w-4 h-4 text-primary" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(unit.id)}
                  >
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Type: <span className="font-medium">{unit.unitType}</span>
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingUnit ? "Edit Unit" : "Add Unit"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="text-sm font-medium">Name</label>
              <Input
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium">Symbol</label>
              <Input
                value={formData.symbol}
                onChange={(e) =>
                  setFormData({ ...formData, symbol: e.target.value })
                }
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium">Type</label>
              <select
                value={formData.unitType}
                onChange={(e) =>
                  setFormData({ ...formData, unitType: e.target.value })
                }
                className="w-full border border-gray-300 rounded-md p-2"
                required
              >
                <option value="">Select Type</option>
                <option value="WEIGHT">Weight</option>
                <option value="LIQUID">Liquid</option>
                <option value="COUNT">Count</option>
                <option value="VOLUME">Volume</option>
              </select>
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
                className="bg-primary hover:bg-[#04634b] text-white"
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
