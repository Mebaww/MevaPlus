"use client";

import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useEffect, useState, useMemo, ReactNode } from "react";
import { api, getApiErrorMessage } from "@/lib/api-client";
import type {
  AddOnWriteResponse,
  CreateAddOnRequest,
} from "@/types/api-contracts";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SearchIcon } from "lucide-react";
import { SetupAddon } from "@/types/addons";

interface AddonDialogProps {
  children: ReactNode;
  dishes?: Array<{ id: number; name: string }>;
  addon?: SetupAddon | null;
  onUpdate?: () => void;
  asChild?: boolean;
}

export function AddonDialog({ children, dishes = [], addon = null, onUpdate }: AddonDialogProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [selectedDishIds, setSelectedDishIds] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { data: session } = useSession();
  const router = useRouter();

  const restaurantId = session?.user?.restaurantId;

  useEffect(() => {
    if (open) {
      if (addon) {
        setName(addon.name || "");
        setPrice(addon.price !== undefined ? addon.price.toString() : "");
        if (addon.dishes && Array.isArray(addon.dishes)) {
          setSelectedDishIds(addon.dishes.map((da) => da.dish.id));
        } else {
          setSelectedDishIds([]);
        }
      } else {
        setName("");
        setPrice("");
        setSelectedDishIds([]);
      }
    }
  }, [addon, open]);

  // Memoize filtered dishes to improve performance
  const filteredDishes = useMemo(() => {
    if (!searchQuery.trim()) {
      return dishes;
    }
    const lowercasedQuery = searchQuery.toLowerCase();
    return dishes.filter((dish) =>
      dish.name.toLowerCase().includes(lowercasedQuery)
    );
  }, [dishes, searchQuery]);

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
    if (!name.trim()) {
      toast.error("Please enter a name for the add-on.");
      return;
    }

    const parsedPrice = parseFloat(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      toast.error("Please enter a valid price.");
      return;
    }

    const payload = {
      name,
      price: parsedPrice,
      restaurantId,
      dishIds: selectedDishIds,
    };

    try {
      setIsLoading(true);
      if (addon) {
        await api.patch<AddOnWriteResponse, CreateAddOnRequest>(
          `/api/admin/setup/addons/${addon.id}`,
          payload
        );
      } else {
        await api.post<AddOnWriteResponse, CreateAddOnRequest>(
          "/api/admin/setup/addons",
          payload
        );
      }
      toast.success(addon ? "Add-on Updated" : "Add-on Created");
      setOpen(false);
      onUpdate?.();
      router.refresh();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Request failed."));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="text-popover-foreground">
            {addon ? "Edit Add-on" : "Add New Add-on"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Input
            placeholder="Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            type="number"
            placeholder="Price"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <div className="space-y-2">
            <h3 className="font-medium text-sm text-popover-foreground">
              Attach to Dishes (Optional)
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
          <Button
            className="bg-primary text-white w-full hover:bg-primary/90"
            onClick={handleSubmit}
            disabled={isLoading}
          >
            {addon ? "Update" : "Create"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
