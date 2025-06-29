"use client";
import React, { useState } from "react";
export default function Modal({ title, onClose, onSave, initialNote }) {
  const [note, setNote] = useState(initialNote || "");

  return (
    <div className="fixed inset-0 bg-black/40 z-[2000] flex items-center justify-center">
      <div className="bg-white rounded-xl w-full max-w-sm p-5 shadow-lg">
        <h2 className="text-lg font-semibold mb-3">{title}</h2>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          placeholder="Enter note..."
          className="w-full border border-gray-300 rounded-md p-2 text-sm"
        />
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm bg-gray-200 rounded-md"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(note)}
            className="px-4 py-2 text-sm bg-primary text-white rounded-md"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
