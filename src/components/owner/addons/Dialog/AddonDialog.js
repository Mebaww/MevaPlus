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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useEffect, useState } from "react";
import axios from "axios";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";

export function AddonDialog({ children, dishes = [], addon = null,  }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [selectedDishId, setSelectedDishId] = useState("");
  const [isLoading, setIsLoading] = useState(false)
  const { data: session } = useSession();
  const restaurantId = session?.user?.restaurantId;
  const router = useRouter();

  useEffect(() => {
    if (addon) {
      setName(addon.name || "");
      setPrice(addon.price?.toString() || "");
      setSelectedDishId(addon.dishId || "none");
    } else {
      setName("");
      setPrice("");
      setSelectedDishId("");
    }
  }, [addon, open]);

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
    dishId: selectedDishId === "none" ? null : selectedDishId,
  };

  try {
    setIsLoading(true)
    const response = addon
      ? await axios.patch(`/api/admin/setup/addons/${addon.id}`, payload)
      : await axios.post("/api/admin/setup/addons/[id]", payload);

    if (response.data.success) {
      toast.success(addon ? "Addon Updated" : "Addon Created");
      setOpen(false);
      router.refresh();
    } else {
      toast.error(response.data.error || "Something went wrong.");
    }
  } catch (err) {
    toast.error(err.message || "Request failed.");
  }finally{
    setIsLoading(false)
  }
};

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-popover-foreground">
            {addon ? "Edit Add-on" : "Add New Add-on"}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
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
          <Select
            value={selectedDishId}
            onValueChange={setSelectedDishId}
          >
            <SelectTrigger>
              <SelectValue placeholder="Attach to a dish (optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Global (All Dishes)</SelectItem>
              {dishes.map((dish) => (
                <SelectItem key={dish.id} value={dish.id}>
                  {dish.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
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
