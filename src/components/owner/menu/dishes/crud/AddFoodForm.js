"use client";

import { useState } from "react";
import { addFoodSchema } from "@/lib/schema/forms";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "react-hot-toast";
import Image from "next/image";
import axios from "axios";
import { useRouter } from "next/navigation";
import { ImagePickerModal } from "./ImagePicker";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function AddFoodForm({ onClose, categories }) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const [formData, setFormData] = useState({
    name: "",
    price: "",
    description: "",
    categoryId: "",
    isAvailable: true,
    isFasting: false,
    imageUrl: "",
  });

  const [formErrors, setFormErrors] = useState({});

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prevData) => ({
      ...prevData,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSelectChange = (e) => {
    setFormData((prevData) => ({
      ...prevData,
      categoryId: e.target.value,
    }));
  };

  const handleImageSelect = (selectedUrl) => {
    setFormData((prevData) => ({
      ...prevData,
      imageUrl: selectedUrl,
    }));
    setIsModalOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validation = addFoodSchema.safeParse(formData);
    if (!validation.success) {
      const fieldErrors = validation.error.formErrors.fieldErrors;
      setFormErrors(fieldErrors);
      return;
    }

    setFormErrors({});

    try {
      setIsLoading(true);
      await axios.post("/api/admin/setup/dishes/[id]", formData);
      toast.success("Food added successfully");
      onClose?.();
      router.refresh();
    } catch (err) {
      const message =
        axios.isAxiosError(err) && err.response
          ? err.response.data?.error || "Failed to add food"
          : "Failed to add food";
      toast.error(message);
      console.error("Add food error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pr-2">
      {/* Name + Price */}
      <div className="flex flex-col sm:flex-row gap-n4">
        <div className="flex-1 mt-1">
          <label className="block text-sm font-medium my-1">Food Name</label>
          <Input
            name="name"
            value={formData.name}
            onChange={handleChange}
            placeholder="e.g. Spaghetti"
          />
          {formErrors.name && (
            <p className="text-sm text-red-500">{formErrors.name}</p>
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
            <p className="text-sm text-red-500">{formErrors.price}</p>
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
            <p className="text-sm text-red-500">{formErrors.categoryId}</p>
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

      {/* Choose Image Button */}
      <div className="">
        <Button
          type="button"
          variant="outline"
          onClick={() => setIsModalOpen(true)}
        >
          Choose Image
        </Button>
      </div>

      {/* Image URL Input */}
      <div className="flex flex-col sm:flex-row gap-4 items-start">
        <div className="flex-1">
          <label className="block text-sm font-medium">Image URL</label>
          <Input
            name="imageUrl"
            value={formData.imageUrl}
            onChange={handleChange}
            placeholder="https://..."
          />
          {formErrors.imageUrl && (
            <p className="text-sm text-red-500">{formErrors.imageUrl}</p>
          )}
        </div>
      </div>

      {/* Single Preview */}
      {formData.imageUrl && (
        <div className="mt-2">
          <Image
            src={formData.imageUrl}
            alt="Preview"
            width={128}
            height={128}
            className="w-32 h-32 object-cover border rounded-md"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
        </div>
      )}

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
