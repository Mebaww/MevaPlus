"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { unwrapApiData } from "@/lib/api-client"

export function ImagePickerModal({ isOpen, onClose, onSelect }) {
  const [images, setImages] = useState([])

  useEffect(() => {
    if (!isOpen) return
    const fetchImages = async () => {
      try {
        const res = await fetch("/api/images/")
        const payload = await res.json()
        if (!res.ok) {
          throw new Error(payload?.error || "Failed to load images")
        }
        setImages(unwrapApiData(payload))
      } catch (err) {
        console.error("Failed to load images", err)
      }
    }
    fetchImages()
  }, [isOpen])

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Choose Dish Image</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-4 mt-2">
          {images.map((fileName) => {
            const src = `/images/avif/${fileName}`
            return (
              <div
                key={fileName}
                onClick={() => {
                  onSelect(src)
                  onClose(false)
                }}
                className="cursor-pointer"
              >
                <Image
                  src={src}
                  alt={fileName}
                  width={128}
                  height={128}
                  className="w-32 h-32 object-cover rounded-lg border hover:ring-2 hover:ring-primary"
                />
              </div>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
