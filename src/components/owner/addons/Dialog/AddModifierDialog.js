"use client";

import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import axios from "axios";

export function AddModifierGroupDialog({ children, dishes = [], existingGroup = null }) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    selectedDishId: "global",
    required: false,
    minSelect: 0,
    maxSelect: 1,
    options: [{ name: "", price: "" }],
  });

  const { data: session } = useSession();
  const businessId = session?.user?.businessId;

  useEffect(() => {
    if (open && existingGroup) {
      setFormData({
        name: existingGroup.name || "",
        selectedDishId: existingGroup.dishId?.toString() || "global",
        required: existingGroup.required || false,
        minSelect: existingGroup.minSelect || 0,
        maxSelect: existingGroup.maxSelect || 1,
        options: existingGroup.options?.length
          ? existingGroup.options.map((opt) => ({
              name: opt.name,
              price: opt.price,
              id: opt.id,
            }))
          : [{ name: "", price: "" }],
      });
    } else if (!open && !existingGroup) {
      setFormData({
        name: "",
        selectedDishId: "global",
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [{ name: "", price: "" }],
      });
    }
  }, [open, existingGroup]);

  const updateOption = (index, field, value) => {
    const newOptions = [...formData.options];
    newOptions[index][field] = value;
    setFormData({ ...formData, options: newOptions });
  };

  const addOption = () => {
    setFormData({ ...formData, options: [...formData.options, { name: "", price: "" }] });
  };

  const handleSubmit = async () => {
    const url = existingGroup ? `/api/admin/menu/modifiers/${existingGroup.id}` : `/api/admin/menu/modifiers/[id]`;
    const method = existingGroup ? axios.patch : axios.post;

    try {
      const payload = {
        id: existingGroup?.id,
        name: formData.name.trim(),
        businessId,
        dishId: formData.selectedDishId === "global" ? null : parseInt(formData.selectedDishId),
        required: formData.required,
        minSelect: Number(formData.minSelect),
        maxSelect: Number(formData.maxSelect),
        options: formData.options
          .filter((o) => o.name.trim())
          .map((o) => ({
            name: o.name.trim(),
            price: parseFloat(o.price || "0"),
            ...(o.id && { id: o.id }),
          })),
      };

      await method(url, payload);
      toast.success(existingGroup ? "Modifier group updated" : "Modifier group created");
      setOpen(false);
    } catch (err) {
      console.error(err);
      toast.error("Failed to save modifier group");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="bg-neutral-100">
        <DialogHeader>
          <DialogTitle className="text-primary">
            {existingGroup ? "Edit Modifier Group" : "Add Modifier Group"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <Input
            className="bg-white"
            placeholder="Group Name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />

          <Select
            value={formData.selectedDishId}
            onValueChange={(value) => setFormData({ ...formData, selectedDishId: value })}
          >
            <SelectTrigger className="bg-white">
              <SelectValue placeholder="Attach to dish (optional)" />
            </SelectTrigger>
            <SelectContent className="bg-white">
              <SelectItem value="global">Global (All Dishes)</SelectItem>
              {dishes.map((dish) => (
                <SelectItem key={dish.id} value={dish.id.toString()}>
                  {dish.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center space-x-2">
            <Checkbox
              className="bg-white"
              checked={formData.required}
              onCheckedChange={(checked) => setFormData({ ...formData, required: checked })}
            />
            <span className="text-sm">Required</span>
          </div>

          <div className="flex gap-2">
            <Input
              type="number"
              className="bg-white"
              placeholder="Min Select"
              min={0}
              value={formData.minSelect}
              onChange={(e) => setFormData({ ...formData, minSelect: e.target.value })}
            />
            <Input
              type="number"
              className="bg-white"
              placeholder="Max Select"
              min={1}
              value={formData.maxSelect}
              onChange={(e) => setFormData({ ...formData, maxSelect: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            {formData.options.map((opt, idx) => (
              <div key={idx} className="flex gap-2">
                <Input
                  placeholder="Option Name"
                  className="bg-white"
                  value={opt.name}
                  onChange={(e) => updateOption(idx, "name", e.target.value)}
                />
                <Input
                  type="number"
                  className="bg-white"
                  placeholder="Price"
                  value={opt.price}
                  onChange={(e) => updateOption(idx, "price", e.target.value)}
                />
              </div>
            ))}
            <Button
              variant="outline"
              className="w-full text-primary border-primary hover:bg-primary/10"
              onClick={addOption}
            >
              Add Option
            </Button>
          </div>

          <DialogFooter>
            <Button
              className="bg-primary text-white w-full hover:bg-primary/90"
              onClick={handleSubmit}
            >
              {existingGroup ? "Update" : "Create"} Modifier Group
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}