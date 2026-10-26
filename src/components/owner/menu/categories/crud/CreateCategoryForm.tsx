"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "react-hot-toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { addCategorySchema } from "@/lib/schema/forms";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, getApiErrorMessage } from "@/lib/api-client";
import type {
  CategoryWriteResponse,
  CreateCategoryRequest,
} from "@/types/api-contracts";

type CategoryFormValues = z.infer<typeof addCategorySchema>;

interface CreateCategoryFormProps {
  onClose?: () => void;
}

export default function CreateCategoryForm({
  onClose,
}: CreateCategoryFormProps) {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(addCategorySchema),
    defaultValues: {
      name: "",
    },
  });
  const [isLoading, setIsLoading] = useState(false);

  const onSubmit = async (data: CategoryFormValues) => {
    try {
      setIsLoading(true);
      const result = await api.post<
        CategoryWriteResponse,
        CreateCategoryRequest
      >("/api/admin/setup/categories", data);
      toast.success(`Category "${result.category.name}" created`);
      reset();
      router.refresh();
      onClose?.();
    } catch (err) {
      console.error(err);
      toast.error(getApiErrorMessage(err, "Failed to create category"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="block text-sm font-medium my-2">Category Name</label>
        <Input autoFocus placeholder="e.g. Appetizers" {...register("name")} />
        {errors.name && (
          <p className="text-sm text-red-500">{errors.name.message}</p>
        )}
      </div>

      <div className="flex">
        <Button
          variant={"secondary"}
          disabled={isLoading}
          type="submit"
          className={"w-full my-1"}
        >
          {isLoading ? "Adding..." : "Add Category"}
        </Button>
      </div>
    </form>
  );
}
