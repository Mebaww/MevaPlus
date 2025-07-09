import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useState } from "react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useRouter } from "next/navigation";

export function EditTableDialog({ table, onUpdate }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(table.name);
  const [seats, setSeats] = useState(table.seats || 4);
  const [shape, setShape] = useState(table.shape || "square");
  const [loading, setLoading] = useState(false);
  const router = useRouter()
  const handleUpdate = async () => {
    setLoading(true);
    try {
      await axios.put(`/api/admin/menu/tables/${table.id}`, {
        name,
        seats: Number(seats),
        shape,
      });
      toast.success("Table updated!");
      setOpen(false);
      onUpdate?.(router.refresh());
    } catch (err) {
      toast.error(err?.response?.data?.error || "Update failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="w-full">Edit Table</Button>
      </DialogTrigger>
      <DialogContent className="space-y-4 bg-neutral-100">
        <DialogHeader>
          <DialogTitle>Edit Table</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <label>Name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-md border bg-white"
          />
          <label>Seats</label>
          <input
            type="number"
            value={seats}
            onChange={(e) => setSeats(e.target.value)}
            className="w-full px-3 py-2 rounded-md border bg-white"
          />
          <label>Shape</label>
          <select
            value={shape}
            onChange={(e) => setShape(e.target.value)}
            className="w-full px-3 py-2 rounded-md border bg-white"
          >
            <option value="square">Square</option>
            <option value="round">Round</option>
          </select>
        </div>
        <Button onClick={handleUpdate} disabled={loading}>
          {loading ? "Updating..." : "Update Table"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
