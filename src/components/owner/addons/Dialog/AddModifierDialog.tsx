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
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useEffect, useState, useMemo, ReactNode } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { api } from "@/lib/api-client";
import type {
  ModifierGroupWriteRequest,
  ModifierGroupWriteResponse,
} from "@/types/api-contracts";
import { useRouter } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SearchIcon } from "lucide-react";
import { SetupModifierGroup } from "@/types/addons";

interface OptionFormState {
  id?: number;
  name: string;
  price: string | number;
}

interface AddModifierGroupDialogProps {
  children: ReactNode;
  dishes?: Array<{ id: number; name: string }>;
  existingGroup?: SetupModifierGroup | null;
  onUpdated?: () => void;
  onsubmit?: () => void;
  asChild?: boolean;
}

export function AddModifierGroupDialog({
  children,
  dishes = [],
  existingGroup = null,
  onUpdated,
  onsubmit,
}: AddModifierGroupDialogProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [formData, setFormData] = useState<{
    name: string;
    required: boolean;
    minSelect: number | string;
    maxSelect: number | string;
    options: OptionFormState[];
  }>({
    name: "",
    required: false,
    minSelect: 0,
    maxSelect: 1,
    options: [{ name: "", price: "" }],
  });
  const [selectedDishIds, setSelectedDishIds] = useState<number[]>([]);
  const { data: session } = useSession();

  const restaurantId = session?.user?.restaurantId;

  useEffect(() => {
    if (open && existingGroup) {
      setFormData({
        name: existingGroup.name || "",
        required: existingGroup.required || false,
        minSelect: existingGroup.minSelect ?? 0,
        maxSelect: existingGroup.maxSelect ?? 1,
        options: existingGroup.options?.length
          ? existingGroup.options.map((opt) => ({
              name: opt.name,
              price: opt.price,
              id: opt.id,
            }))
          : [{ name: "", price: "" }],
      });
      if (existingGroup.dishes && Array.isArray(existingGroup.dishes)) {
        const ids = existingGroup.dishes
          .map((d) => d.dishId)
          .filter((id): id is number => typeof id === "number");
        setSelectedDishIds(ids);
      } else {
        setSelectedDishIds([]);
      }
    } else if (!open && !existingGroup) {
      setFormData({
        name: "",
        required: false,
        minSelect: 0,
        maxSelect: 1,
        options: [{ name: "", price: "" }],
      });
      setSelectedDishIds([]);
    }
  }, [open, existingGroup]);

  // Memoize filtered dishes for search functionality
  const filteredDishes = useMemo(() => {
    if (!searchQuery.trim()) {
      return dishes;
    }
    const lowercasedQuery = searchQuery.toLowerCase();
    return dishes.filter((dish) =>
      dish.name.toLowerCase().includes(lowercasedQuery)
    );
  }, [dishes, searchQuery]);

  const updateOption = (index: number, field: "name" | "price", value: string) => {
    const newOptions = [...formData.options];
    newOptions[index] = {
      ...newOptions[index],
      [field]: value,
    };
    setFormData({ ...formData, options: newOptions });
  };

  const addOption = () => {
    setFormData({
      ...formData,
      options: [...formData.options, { name: "", price: "" }],
    });
  };

  const handleDishChange = (dishId: number, isChecked: boolean) => {
    setSelectedDishIds((prevIds) => {
      if (isChecked) {
        return [...prevIds, dishId];
      } else {
        return prevIds.filter((id) => id !== dishId);
      }
    });
  };

  const handleSubmit = async () => {
    if (!formData.name.trim()) {
      toast.error("Group name is required.");
      return;
    }

    const hasValidOptions = formData.options.some((opt) => opt.name.trim());
    if (!hasValidOptions) {
      toast.error("Please add at least one option with a name.");
      return;
    }

    const min = Number(formData.minSelect);
    const max = Number(formData.maxSelect);
    if (min > max) {
      toast.error("Min select cannot be greater than max select.");
      return;
    }

    const url = existingGroup
      ? `/api/admin/setup/modifiers/${existingGroup.id}`
      : `/api/admin/setup/modifiers`;

    try {
      setIsLoading(true);
      const payload = {
        name: formData.name.trim(),
        required: formData.required,
        minSelect: Number(formData.minSelect),
        maxSelect: Number(formData.maxSelect),
        dishIds: selectedDishIds,
        options: formData.options
          .filter((o) => o.name.trim())
          .map((o) => ({
            name: o.name.trim(),
            price: parseFloat(String(o.price || "0")),
            ...(o.id && { id: o.id }),
          })),
        restaurantId,
      };

      if (existingGroup) {
        await api.patch<ModifierGroupWriteResponse, ModifierGroupWriteRequest>(
          url,
          payload
        );
      } else {
        await api.post<ModifierGroupWriteResponse, ModifierGroupWriteRequest>(
          url,
          payload
        );
      }
      toast.success(
        existingGroup ? "Modifier group updated" : "Modifier group created"
      );
      setOpen(false);
      onUpdated?.();
      onsubmit?.();
      router.refresh();
    } catch (err) {
      console.error(err);
      toast.error("Failed to save modifier group");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[600px] bg-card">
        <DialogHeader>
          <DialogTitle className="text-popover-foreground">
            {existingGroup ? "Edit Modifier Group" : "Add Modifier Group"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-5">
          <Input
            className="bg-card"
            placeholder="Group Name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />

          {/* Dish Selection Section with Search and Checkboxes */}
          <div className="space-y-2">
            <h3 className="font-medium text-sm text-popover-foreground">
              Attach to Dishes
            </h3>
            <div className="relative">
              <SearchIcon className="absolute left-2.5 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search dishes..."
                className="pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <ScrollArea className="h-40 border rounded-md p-4">
              <div className="grid grid-cols-2 gap-4">
                {filteredDishes.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center col-span-2 mt-4">
                    No dishes found.
                  </p>
                ) : (
                  filteredDishes.map((dish) => (
                    <div key={dish.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`dish-${dish.id}`}
                        checked={selectedDishIds.includes(dish.id)}
                        onCheckedChange={(checked) =>
                          handleDishChange(dish.id, checked === true)
                        }
                      />
                      <Label htmlFor={`dish-${dish.id}`}>{dish.name}</Label>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              className="bg-card"
              checked={formData.required}
              onCheckedChange={(checked) =>
                setFormData({ ...formData, required: checked === true })
              }
            />
            <span className="text-sm">Required</span>
          </div>

          <div className="flex gap-2">
            <Input
              type="number"
              className="bg-card"
              placeholder="Min Select"
              min={0}
              value={formData.minSelect}
              onChange={(e) =>
                setFormData({ ...formData, minSelect: e.target.value })
              }
            />
            <Input
              type="number"
              className="bg-card"
              placeholder="Max Select"
              min={1}
              value={formData.maxSelect}
              onChange={(e) =>
                setFormData({ ...formData, maxSelect: e.target.value })
              }
            />
          </div>

          <div className="space-y-2">
            {formData.options.map((opt, idx) => (
              <div key={idx} className="flex gap-2">
                <Input
                  placeholder="Option Name"
                  className="bg-card"
                  value={opt.name}
                  onChange={(e) => updateOption(idx, "name", e.target.value)}
                />
                <Input
                  type="number"
                  className="bg-card"
                  placeholder="Price"
                  value={opt.price}
                  onChange={(e) => updateOption(idx, "price", e.target.value)}
                />
              </div>
            ))}
            <Button
              variant="outline"
              className="w-full hover:bg-primary/10"
              onClick={addOption}
            >
              Add Option
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button
            className="bg-primary text-white w-full hover:bg-primary/90"
            onClick={handleSubmit}
            disabled={isLoading}
          >
            {existingGroup ? "Update" : "Create"} Modifier Group
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
