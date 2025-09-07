"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { addFoodSchema } from "@/lib/schema/forms"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { toast } from "react-hot-toast"
import Image from "next/image"
import axios from "axios"
import { useRouter } from "next/navigation"
import { ImagePickerModal } from "./ImagePicker"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"

export default function AddFoodForm({ onClose, categories }) {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const router = useRouter()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(addFoodSchema),
    defaultValues: {
      name: "",
      price: "",
      description: "",
      categoryId: "",
      isAvailable: true,
      isFasting: false,
      imageUrl: "",
    },
  })

  const imageUrl = watch("imageUrl")

  const onSubmit = async (data) => {
    try {
      await axios.post("/api/admin/menu/dishes/[id]", data)
      toast.success("Food added successfully")
      onClose?.()
      router.refresh()
    } catch (err) {
      const message = axios.isAxiosError(err) && err.response
        ? err.response.data?.error || "Failed to add food"
        : "Failed to add food"
      toast.error(message)
      console.error("Add food error:", err)
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4  pr-2"
    >
      {/* Name + Price */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 mt-1">
          <label className="block text-sm font-medium my-1">Food Name</label>
          <Input {...register("name")} placeholder="e.g. Spaghetti" />
          {errors.name && <p className="text-sm text-red-500">{errors.name.message}</p>}
        </div>
        <div className="w-full sm:w-40 ">
          <label className="block text-sm font-medium my-1">Price (Birr)</label>
          <Input type="number" step="0.01" {...register("price")} />
          {errors.price && <p className="text-sm text-red-500">{errors.price.message}</p>}
        </div>
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium">Description</label>
        <textarea
          {...register("description")}
          className="w-full mt-1 p-2 border rounded-md"
          rows={2}
          placeholder="Short description"
        />
      </div>

      {/* Category + Checkboxes */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="sm:flex-1">
          <label className="block text-sm font-medium my-1">Category</label>
          <Select
            {...register("categoryId")}
            className="w-full p-2 border rounded-md mt-1"
            defaultValue=""
          >
           <SelectTrigger>
            <SelectValue placeholder="Select Category" />
           </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>
                Categories
              </SelectLabel>
                {categories.map((cat) => (
              <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
            ))}
            </SelectGroup>
          </SelectContent>
          
          </Select>
          {errors.categoryId && (
            <p className="text-sm text-red-500">{errors.categoryId.message}</p>
          )}
        </div>

        <div className="flex gap-6 justify-center items-center mt-2 sm:mt-6 sm:ml-auto">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register("isAvailable")} />
            Available
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...register("isFasting")} />
            Is Fasting
          </label>
        </div>
      </div>

      {/* Choose Image Button */}
      <div className="">
        <Button type="button" variant="outline" onClick={() => setIsModalOpen(true)}>
          Choose Image
        </Button>
      </div>

      {/* Image URL Input */}
      <div className="flex flex-col sm:flex-row gap-4 items-start">
        <div className="flex-1">
          <label className="block text-sm font-medium">Image URL</label>
          <Input {...register("imageUrl")} placeholder="https://..." />
          {errors.imageUrl && (
            <p className="text-sm text-red-500">{errors.imageUrl.message}</p>
          )}
        </div>
      </div>

      {/* Single Preview */}
      {imageUrl && (
        <div className="mt-2">
          <Image
            src={imageUrl}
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
        onSelect={(selectedUrl) => {
          setValue("imageUrl", selectedUrl, { shouldValidate: true })
          setIsModalOpen(false)
        }}
      />

      {/* Submit */}
      <div className="flex">
        <Button variant={'secondary'} type="submit" className={' w-full'}>Add Food</Button>
      </div>
    </form>
  )
}
