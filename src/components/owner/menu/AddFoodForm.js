"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "react-hot-toast";
import Image from "next/image";

export default function AddFoodForm({ onClose, categories }) {
  const [imageUrl, setImageUrl] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    toast.success("Food added (mock)");
    onClose?.();
  };
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium">Food Name</label>
        <Input required placeholder="e.g. Spaghetti" />
      </div>

      <div>
        <label className="block text-sm font-medium">Description</label>
        <textarea
          className="w-full mt-1 p-2 border rounded-md"
          rows={3}
          placeholder="Short description"
        ></textarea>
      </div>

      <div>
        <label className="block text-sm font-medium">Price ($)</label>
        <Input required type="number" min="0" step="0.01" placeholder="e.g. 9.99" />
      </div>

      <div>
        <label className="block text-sm font-medium">Image URL</label>
        <Input
          type="url"
          placeholder="Paste external image URL"
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
        />
        {imageUrl && (
          <div className="mt-2">
            <Image
              src={imageUrl}
              alt="Preview"
              className="w-32 h-32 object-cover border rounded-md"
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
          </div>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium">Category</label>
      <select
      required
      className="w-full p-2 border rounded-md mt-1"
      defaultValue={""}
      >
        <option value={""} disabled>
            Select category
        </option>
        {categories.map((cat)=>(
            <option key={cat.id} value={cat.id}>{cat.name}</option>
        ))}
      </select>
      </div>

      <div className="flex items-center gap-2">
        <input type="checkbox" defaultChecked id="available" />
        <label htmlFor="available">Available</label>
      </div>

      <div className="flex justify-end">
        <Button type="submit">Add Food</Button>
      </div>
    </form>
  );
}
