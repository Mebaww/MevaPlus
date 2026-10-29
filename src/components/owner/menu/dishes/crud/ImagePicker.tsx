"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Image from "next/image";
import { api } from "@/lib/api-client";
import type { ImagesResponse } from "@/types/api-contracts";

interface ImagePickerModalProps {
  isOpen: boolean;
  onClose: (open: boolean) => void;
  onSelect: (src: string) => void;
}

export function ImagePickerModal({
  isOpen,
  onClose,
  onSelect,
}: ImagePickerModalProps) {
  const [images, setImages] = useState<ImagesResponse>([]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const fetchImages = async () => {
      try {
        const files = await api.get<ImagesResponse>("/api/images");
        if (!cancelled) setImages(files);
      } catch (err) {
        console.error("Failed to load images", err);
      }
    };

    void fetchImages();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Choose Dish Image</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-4 mt-2">
          {images.map((fileName) => {
            const src = `/images/avif/${fileName}`;
            return (
              <div
                key={fileName}
                onClick={() => {
                  onSelect(src);
                  onClose(false);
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
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
