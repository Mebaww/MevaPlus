"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import axios from "axios";
import { useRouter } from "next/navigation";

export function EditDishDialog({ dish, categories, onUpdate }) {
  const [name, setName] = useState(dish.name || "");
  const [price, setPrice] = useState(dish.price || 0);
  const [description, setDescription] = useState(dish.description || "");
  const [categoryIdString, setCategoryIdString] = useState(
    dish.categoryId != null ? String(dish.categoryId) : ""
  );
  const [isAvailable, setIsAvailable] = useState(dish.available || false);
  const [isFasting, setIsFasting] = useState(dish.isFasting || false);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false); // State to control dialog open/close
  const router = useRouter();

  useEffect(() => {
    setName(dish.name || "");
    setPrice(dish.price || 0);
    setDescription(dish.description || "");
    setCategoryIdString(dish.categoryId != null ? String(dish.categoryId) : "");
    setIsAvailable(dish.available || false);
    setIsFasting(dish.isFasting || false);
    setLoading(false);
  }, [dish]);

  const handleUpdate = async () => {
    setLoading(true);

    const dataToSend = {};

    if (name !== (dish.name || "")) {
      dataToSend.name = name;
    }
    if (price !== (dish.price || 0)) {
      dataToSend.price = price;
    }
    if (description !== (dish.description || "")) {
      dataToSend.description = description;
    }

    const newCategoryId = categoryIdString === "" ? undefined : Number(categoryIdString);
    if (newCategoryId !== dish.categoryId) {
      dataToSend.categoryId = newCategoryId;
    }

    if (isAvailable !== (dish.available || false)) {
      dataToSend.isAvailable = isAvailable;
    }
    if (isFasting !== (dish.isFasting || false)) {
      dataToSend.isFasting = isFasting;
    }

    if (Object.keys(dataToSend).length === 0) {
      toast("No changes to update.");
      setLoading(false);
      setIsOpen(false); // Close dialog if no changes
      return;
    }

    try {
      await axios.put(`/api/admin/menu/dishes/${dish.id}`, dataToSend);

      toast.success("Dish updated!");
      router.refresh();
      onUpdate?.();
      setIsOpen(false); // Close dialog on success

    } catch (err) {
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-neutral-100 p-6 sm:p-8">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Edit Dish</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mt-4">
          <div className="flex flex-col space-y-1">
            <label htmlFor="name" className="text-sm font-medium text-gray-700">
              Name
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex flex-col space-y-1">
            <label htmlFor="price" className="text-sm font-medium text-gray-700">
              Price
            </label>
            <input
              id="price"
              type="number"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(parseFloat(e.target.value))}
              className="bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex flex-col space-y-1 md:col-span-2">
            <label htmlFor="category" className="text-sm font-medium text-gray-700">
              Category
            </label>
            <Select value={categoryIdString} onValueChange={setCategoryIdString}>
              <SelectTrigger id="category" className="bg-white border border-gray-300 rounded-md px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent className="bg-white border border-gray-300 rounded-md shadow-lg">
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={String(cat.id)}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col md:flex-row md:items-center gap-4 md:col-span-2 mt-2">
            <div className="flex items-center gap-2">
              <Checkbox id="isAvailable" checked={isAvailable} onCheckedChange={setIsAvailable} className="border-gray-300" />
              <label htmlFor="isAvailable" className="text-sm font-medium text-gray-700 cursor-pointer">
                Available
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox id="isFasting" checked={isFasting} onCheckedChange={setIsFasting} className="border-gray-300 bg-white" />
              <label htmlFor="isFasting" className="text-sm font-medium text-gray-700 cursor-pointer">
                Fasting
              </label>
            </div>
          </div>

          <div className="flex flex-col space-y-1 md:col-span-2">
            <label htmlFor="description" className="text-sm font-medium text-gray-700">
              Description
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full border border-gray-300 rounded-md p-3 bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              rows={4}
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <Button onClick={handleUpdate} disabled={loading} className="px-6 py-2 text-base font-semibold rounded-md transition-colors duration-200 ease-in-out">
            {loading ? "Updating..." : "Update Dish"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}