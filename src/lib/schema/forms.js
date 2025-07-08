import z from "zod";


export const addFoodSchema = z.object({
    name: z.string().min(2, "Name is required"),
    price: z.coerce.number().min(0.01, "Price must be greater than 0"),
    description: z.string().optional(),
    categoryId: z.string().min(1, "Category is required"),
    isAvailable: z.boolean(),
    isFasting: z.boolean(),
    imageUrl: z.string().url("Must be a valid image url").optional()
}) 

export const addCategorySchema = z.object({
    name: z.string().min(2, "Category name is required")
})