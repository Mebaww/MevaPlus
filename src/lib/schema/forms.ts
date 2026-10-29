import z from "zod";
import { hasAtMostTwoDecimals } from "@/lib/money";


export const addFoodSchema = z.object({
  name: z.string().min(2, "Name is required"),
  price: z.coerce
    .number()
    .min(0.01, "Price must be greater than 0")
    .max(10_000_000, "Price is too large")
    .refine(hasAtMostTwoDecimals, "Price can have at most 2 decimal places"),
  description: z.string().optional(),
  categoryId: z.string().min(1, "Category is required"),
  isAvailable: z.boolean(),
  isFasting: z.boolean(),
  imageUrl: z
    .string()
    .min(1, "Image is required")
    .refine(
      (val) => val.startsWith("/") || val.startsWith("http"),
      "Must be a valid image path or URL"
    )
})

export const addCategorySchema = z.object({
    name: z.string().min(2, "Category name is required")
})
export const updateFoodSchema = z.object({
  name: z.string().min(2, "Name is required").optional(), 
  price: z.coerce
    .number()
    .min(0.01, "Price must be greater than 0")
    .max(10_000_000, "Price is too large")
    .refine(hasAtMostTwoDecimals, "Price can have at most 2 decimal places")
    .optional(),
  description: z.string().optional(), 
  categoryId: z.number().min(1, "Category is required").optional(), 
  isAvailable: z.boolean().optional(),
  isFasting: z.boolean().optional(), 
 imageUrl: z
  .string()
  .min(1, "Image is required")
  .refine(
    (val) => val.startsWith("/") || val.startsWith("http"),
    "Must be a valid image path or URL"
  ).optional()
,
});
