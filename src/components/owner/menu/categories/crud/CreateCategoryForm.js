"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import axios from "axios";
import { toast } from "react-hot-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { addCategorySchema } from "@/lib/schema/forms";
import { useRouter } from "next/navigation";


export default function CreateCategoryForm({ onClose }) {
  const router = useRouter()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(addCategorySchema),
    defaultValues: {
      name: "",
    },
  });

  const onSubmit = async (data) => {
    try {
      const res = await axios.post("/api/admin/setup/categories/[id]", data);
      toast.success(`Category "${res.data.category.name}" created`);
      reset();
      onClose?.(router.refresh());
    } catch (err) {
      console.error(err);
      toast.error(err?.response?.data?.error || "Failed to create category");
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="block text-sm font-medium my-2">Category Name</label>
        <Input
          autoFocus
          placeholder="e.g. Appetizers"
          {...register("name")}
        />
        {errors.name && (
          <p className="text-sm text-red-500">{errors.name.message}</p>
        )}
      </div>

      <div className="flex">
        <Button variant={'secondary'} type="submit" className={'w-full my-1'}>Create</Button>
      </div>
    </form>
  );
}
