"use client";

import { useState } from "react";
import type { z } from "zod";
import { addFoodSchema } from "@/lib/schema/forms";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "react-hot-toast";
import { Images } from "lucide-react";
import { DishImage } from "@/components/shared/DishImage";
import { api, getApiErrorMessage } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { ImagePickerModal } from "./ImagePicker";
import type {
  CreateDishRequest,
  DishWriteResponse,
} from "@/types/api-contracts";
import type { Category } from "@/types/pos";

type FoodFormState = {
  name: string;
  price: string;
  description: string;
  categoryId: string;
  isAvailable: boolean;
  isFasting: boolean;
  imageUrl: string;
};

type FoodFieldErrors = Partial<
  Record<keyof z.infer<typeof addFoodSchema>, string[]>
>;

interface AddFoodFormProps {
  onClose?: () => void;
  categories: Category[];
}

export default function AddFoodForm({
  onClose,
  categories,
}: AddFoodFormProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const [formData, setFormData] = useState<FoodFormState>({
    name: "",
    price: "",
    description: "",
    categoryId: "",
    isAvailable: true,
    isFasting: false,
    imageUrl: "",
  });

  const [formErrors, setFormErrors] = useState<FoodFieldErrors>({});

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    setFormData((prevData) => ({
      ...prevData,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFormData((prevData) => ({
      ...prevData,
      categoryId: e.target.value,
    }));
  };

  const handleImageSelect = (selectedUrl: string) => {
    setFormData((prevData) => ({
      ...prevData,
      imageUrl: selectedUrl,
    }));
    setIsModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const validation = addFoodSchema.safeParse(formData);
    if (!validation.success) {
      setFormErrors(validation.error.formErrors.fieldErrors);
      return;
    }

    setFormErrors({});

    try {
      setIsLoading(true);
      await api.post<DishWriteResponse, CreateDishRequest>(
        "/api/admin/setup/dishes",
        validation.data
      );
      onClose?.();
      router.refresh();
    } catch (err) {
      const message = getApiErrorMessage(err, "Failed to add food");
      toast.error(message);
      console.error("Add food error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pr-2">
      {/* Name + Price */}
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="flex-1 mt-1">
          <label className="block text-sm font-medium my-1">Food Name</label>
          <Input
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="e.g. Spaghetti"
          />
          {formErrors.name && (
            <p className="text-sm text-red-500">{formErrors.name[0]}</p>
          )}
        </div>
        <div className="w-full sm:w-40 ">
          <label className="block text-sm font-medium my-1">Price (Birr)</label>
          <Input
            type="number"
            step="0.01"
            name="price"
            value={formData.price}
            onChange={handleChange}
          />
          {formErrors.price && (
            <p className="text-sm text-red-500">{formErrors.price[0]}</p>
          )}
        </div>
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium">Description</label>
        <textarea
          name="description"
          value={formData.description}
          onChange={handleChange}
          className="w-full mt-1 p-2 border rounded-md"
          rows={2}
          placeholder="Short description"
        />
      </div>

      {/* Category + Checkboxes */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="sm:flex-1">
          <label className="block text-sm font-medium my-1">Category</label>
          <select
            id="categoryId"
            name="categoryId"
            value={formData.categoryId || ""}
            onChange={handleSelectChange}
            className="w-full p-2  border  rounded-md shadow-sm bg-card"
          >
            <option value="" disabled>
              Select Category
            </option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          {formErrors.categoryId && (
            <p className="text-sm text-red-500">{formErrors.categoryId[0]}</p>
          )}
        </div>

        <div className="flex gap-6 justify-center items-center mt-2 sm:mt-6 sm:ml-auto">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="isAvailable"
              checked={formData.isAvailable}
              onChange={handleChange}
            />
            Available
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="isFasting"
              checked={formData.isFasting}
              onChange={handleChange}
            />
            Is Fasting
          </label>
        </div>
      </div>

      {/* Dish Image Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium">Dish Image</label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsModalOpen(true)}
            className="h-8 gap-1.5 text-xs"
          >
            <Images className="h-3.5 w-3.5" />
            Pick from stock
          </Button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 items-start">
          <div className="flex-1 w-full space-y-1">
            <Input
              name="imageUrl"
              value={formData.imageUrl}
              onChange={handleChange}
              placeholder="Paste any web image URL (https://...) or choose from stock"
            />
            <p className="text-[11px] text-muted-foreground">
              Choose from MevaPlus stock photos or paste an image address from any website.
            </p>
            {formErrors.imageUrl && (
              <p className="text-sm text-red-500">{formErrors.imageUrl[0]}</p>
            )}
          </div>

          {formData.imageUrl && (
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md border bg-muted/30">
              <DishImage
                src={formData.imageUrl}
                alt="Preview"
                fill
                className="object-cover"
              />
            </div>
          )}
        </div>
      </div>

      {/* Image Picker Modal */}
      <ImagePickerModal
        isOpen={isModalOpen}
        onClose={setIsModalOpen}
        onSelect={handleImageSelect}
      />

      {/* Submit */}
      <div className="flex">
        <Button
          variant={"secondary"}
          type="submit"
          className={" w-full"}
          disabled={isLoading}
        >
          {isLoading ? "Adding..." : "Add Food"}
        </Button>
      </div>
    </form>
  );
}
