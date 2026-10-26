"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "react-hot-toast";
import { api, getApiErrorMessage } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import type {
  CreateTableRequest,
  TableWriteResponse,
} from "@/types/api-contracts";

export default function CreateTableDialog() {
  const [name, setName] = useState("");
  const [seats, setSeats] = useState("");
  const [shape, setShape] = useState("square");
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name || !seats) return;

    setLoading(true);
    try {
      await api.post<TableWriteResponse, CreateTableRequest>(
        "/api/admin/setup/tables",
        {
          name,
          seats: parseInt(seats, 10),
          shape,
        }
      );
      toast.success("Table created");
      router.refresh();
      setOpen(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to create table"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">Add Table</Button>
      </DialogTrigger>
      <DialogContent className="bg-card space-y-4">
        <DialogHeader>
          <DialogTitle>Create Table</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={handleSubmit}
          className="space-y-2 flex flex-col gap-2 bg-card"
        >
          <Input
            required
            type="text"
            className=" p-1.5 rounded-lg"
            placeholder="Table Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Input
            required
            type="number"
            className=" p-1.5 rounded-lg"
            placeholder="Seats"
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
          />
          <select
            className="w-full px-2 py-1.5 border rounded-lg bg-card"
            value={shape}
            onChange={(e) => setShape(e.target.value)}
          >
            <option value="square">Square</option>
            <option value="round">Round</option>
          </select>
          <Button type="submit" disabled={loading} className={"text-white"}>
            {loading ? "Creating..." : "Create"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
