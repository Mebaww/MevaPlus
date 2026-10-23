"use client";

import { Button } from "@/components/ui/button";
import React, { useState } from "react";

export interface ModalProps {
  title: string;
  onClose: () => void;
  onSave: (note: string) => void;
  initialNote?: string;
}

export default function Modal({ title, onClose, onSave, initialNote = "" }: ModalProps) {
  const [note, setNote] = useState<string>(initialNote);

  return (
    <div className="fixed inset-0 bg-black/40 z-[2000] flex items-center justify-center">
      <div className="bg-card rounded-xl w-full max-w-sm p-5 shadow-lg">
        <h2 className="text-lg font-semibold mb-3">{title}</h2>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          placeholder="Enter note..."
          className="w-full border rounded-md p-2 text-sm bg-background"
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button
            variant={"outline"}
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-md"
          >
            Cancel
          </Button>
          <Button
            variant={"secondary"}
            disabled={note.trim() === ""}
            onClick={() => onSave(note)}
            className="px-4 py-2 text-sm bg-primary text-white rounded-md"
          >
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}
