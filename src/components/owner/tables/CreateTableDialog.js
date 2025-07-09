"use client";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "react-hot-toast";
import axios from "axios";
import { useRouter } from "next/navigation";

export default function CreateTableDialog({ onCreated }) {
  const [name, setName] = useState("");
  const [seats, setSeats] = useState("");
  const [shape, setShape] = useState("square");
  const [loading, setLoading] = useState(false);
  const router = useRouter()
  const handleCreate = async () => {
    setLoading(true);
    try {
      const res = await axios.post("/api/admin/menu/tables/[id]", {
        name,
        seats: parseInt(seats),
        shape,
      });
      toast.success("Table created");
      onCreated?.(router.refresh());
    } catch (err) {
      toast.error("Failed to create table");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog >
      <DialogTrigger asChild>
        <Button variant="outline" className={'bg-primary text-accent'}>Add Table</Button>
      </DialogTrigger>
      <DialogContent className="bg-neutral-100 space-y-4">
        <DialogHeader>
          <DialogTitle>Create Table</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <Input  
          type={"text"}
          placeholder="Table Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input type="number" placeholder="Seats" value={seats} onChange={(e) => setSeats(e.target.value)} />
          <select
            className="w-full px-2 py-1.5 border rounded"
            value={shape}
            onChange={(e) => setShape(e.target.value)}
          >
            <option value="square">Square</option>
            <option value="round">Round</option>
          </select>
        </div>
        <Button onClick={handleCreate} disabled={loading}>
          {loading ? "Creating..." : "Create"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
