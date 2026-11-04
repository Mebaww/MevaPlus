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
import { Images } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { DishImage } from "@/components/shared/DishImage";

import { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { updateFoodSchema } from "@/lib/schema/forms";
import { ImagePickerModal } from "./ImagePicker";
import type {
  UpdateDishRequest,
  UpdateDishResponse,
} from "@/types/api-contracts";
import type { Category, Dish } from "@/types/pos";

interface EditDishDialogProps {
  dish: Dish;
  categories: Category[];
}

export function EditDishDialog({ dish, categories }: EditDishDialogProps) {
  const [name, setName] = useState(dish.name || "");
  const [price, setPrice] = useState(dish.price || 0);
  const [description, setDescription] = useState(dish.description || "");
  const [categoryIdString, setCategoryIdString] = useState(
    dish.categoryId != null ? String(dish.categoryId) : ""
  );
  const [isAvailable, setIsAvailable] = useState(dish.available || false);
  const [isFasting, setIsFasting] = useState(dish.isFasting || false);
  const [imageUrl, setImageUrl] = useState(dish.image || "");
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();

  // Reset state whenever the dish prop changes
  useEffect(() => {
    setName(dish.name || "");
    setPrice(dish.price || 0);
    setDescription(dish.description || "");
    setCategoryIdString(dish.categoryId != null ? String(dish.categoryId) : "");
    setIsAvailable(dish.available || false);
    setIsFasting(dish.isFasting || false);
    setImageUrl(dish.image || "");
    setLoading(false);
  }, [dish]);

  const handleUpdate = async () => {
    setLoading(true);

    const formValues = {
      name,
      price,
      description,
      categoryId:
        categoryIdString === "" ? undefined : parseInt(categoryIdString, 10),
      isAvailable,
      isFasting,
      imageUrl,
    };

    const parsed = updateFoodSchema.safeParse(formValues);
    if (!parsed.success) {
      toast.error("Validation failed. Check your input.");
      console.error(parsed.error.issues);
      setLoading(false);
      return;
    }

    const parsedData = parsed.data;
    const dataToSend: UpdateDishRequest = {};

    // Only send fields that actually changed.
    if (parsedData.name !== undefined && parsedData.name !== dish.name) {
      dataToSend.name = parsedData.name;
    }
    if (parsedData.price !== undefined && parsedData.price !== dish.price) {
      dataToSend.price = parsedData.price;
    }
    if (
      parsedData.description !== undefined &&
      parsedData.description !== (dish.description ?? "")
    ) {
      dataToSend.description = parsedData.description;
    }
    if (
      parsedData.categoryId !== undefined &&
      parsedData.categoryId !== (dish.categoryId ?? undefined)
    ) {
      dataToSend.categoryId = parsedData.categoryId;
    }
    if (
      parsedData.isAvailable !== undefined &&
      parsedData.isAvailable !== Boolean(dish.available)
    ) {
      dataToSend.isAvailable = parsedData.isAvailable;
    }
    if (
      parsedData.isFasting !== undefined &&
      parsedData.isFasting !== Boolean(dish.isFasting)
    ) {
      dataToSend.isFasting = parsedData.isFasting;
    }
    if (
      parsedData.imageUrl !== undefined &&
      parsedData.imageUrl !== (dish.image || "")
    ) {
      dataToSend.imageUrl = parsedData.imageUrl;
    }

    if (Object.keys(dataToSend).length === 0) {
      toast("No changes to update.");
      setLoading(false);
      setIsOpen(false);
      return;
    }

    try {
      await api.patch<UpdateDishResponse, UpdateDishRequest>(
        `/api/admin/setup/dishes/${dish.id}`,
        dataToSend
      );
      router.refresh();
      setIsOpen(false);
    } catch (err) {
      console.error(err);
      toast.error(getApiErrorMessage(err, "Failed to update dish."));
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
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-card p-6 sm:p-8">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Edit Dish</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5 mt-4">
          <div className="flex flex-col space-y-1">
            <label
              htmlFor="name"
              className="text-sm font-medium text-muted-foreground"
            >
              Name
            </label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="bg-card  border border-gray-300 rounded-md px-3 py-2 text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex flex-col space-y-1">
            <label
              htmlFor="price"
              className="text-sm font-medium text-muted-foreground"
            >
              Price
            </label>
            <input
              id="price"
              type="number"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(parseFloat(e.target.value))}
              className="bg-card border border-gray-300 rounded-md px-3 py-2 text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex flex-col space-y-1 md:col-span-2">
            <label
              htmlFor="category"
              className="text-sm font-medium text-muted-foreground"
            >
              Category
            </label>
            <Select
              value={categoryIdString}
              onValueChange={setCategoryIdString}
            >
              <SelectTrigger
                id="category"
                className="bg-card border border-gray-300 rounded-md px-3 py-2 text-muted-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent className="bg-card border border-gray-300 rounded-md shadow-lg">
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
              <Checkbox
                id="isAvailable"
                checked={isAvailable}
                onCheckedChange={(checked) => setIsAvailable(checked === true)}
                className="border-gray-300"
              />
              <label
                htmlFor="isAvailable"
                className="text-sm font-medium text-muted-foreground cursor-pointer"
              >
                Available
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Checkbox
                id="isFasting"
                checked={isFasting}
                onCheckedChange={(checked) => setIsFasting(checked === true)}
                className="border-gray-300 bg-card"
              />
              <label
                htmlFor="isFasting"
                className="text-sm font-medium text-muted-foreground cursor-pointer"
              >
                Fasting
              </label>
            </div>
          </div>

          <div className="flex flex-col space-y-1 md:col-span-2">
            <label
              htmlFor="description"
              className="text-sm font-medium text-muted-foreground"
            >
              Description
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full border border-gray-300 rounded-md p-3 bg-card text-card-foreground focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              rows={4}
            />
          </div>

          {/* Dish Image Section */}
          <div className="flex flex-col space-y-2 md:col-span-2">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-muted-foreground">
                Dish Image
              </label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsImageModalOpen(true)}
                className="h-8 gap-1.5 text-xs"
              >
                <Images className="h-3.5 w-3.5" />
                Pick from stock
              </Button>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 items-start">
              <div className="flex-1 w-full space-y-1">
                <Input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Paste any web image URL (https://...) or choose from stock"
                  className="bg-card"
                />
                <p className="text-[11px] text-muted-foreground">
                  Choose from MevaPlus stock photos or paste an image address from any website.
                </p>
              </div>
              {imageUrl && (
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md border bg-muted/30">
                  <DishImage
                    src={imageUrl}
                    alt="Dish Preview"
                    fill
                    className="object-cover"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <Button
            variant={"secondary"}
            onClick={handleUpdate}
            disabled={loading}
            className="px-6 py-2 text-base font-semibold rounded-md transition-colors duration-200 ease-in-out"
          >
            {loading ? "Updating..." : "Update Dish"}
          </Button>
        </div>

        {/* Image Picker Modal */}
        <ImagePickerModal
          isOpen={isImageModalOpen}
          onClose={() => setIsImageModalOpen(false)}
          onSelect={(selectedUrl) => {
            setImageUrl(selectedUrl);
            setIsImageModalOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
