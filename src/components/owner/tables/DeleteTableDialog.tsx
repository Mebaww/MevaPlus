"use client";

import { Button } from "@/components/ui/button";
import { api, getApiErrorMessage } from "@/lib/api-client";
import { toast } from "react-hot-toast";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Trash2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { DeleteTableResponse } from "@/types/api-contracts";

interface DeleteTableDialogProps {
  tableId: number;
}

export default function DeleteTableDialog({ tableId }: DeleteTableDialogProps) {
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();

  const handleDelete = async () => {
    setLoading(true);
    try {
      await api.delete<DeleteTableResponse>(
        `/api/admin/setup/tables/${tableId}`
      );
      toast.success("Table deleted");
      router.refresh();
      setIsOpen(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Delete failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={setIsOpen}>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="destructive">
          <Trash2 className="h-4 w-4" />
          Delete Table
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete table</AlertDialogTitle>
          <AlertDialogDescription>
            <Alert variant="destructive">
              <AlertDescription>
                Are you sure you want to delete this table? This action cannot
                be undone.
              </AlertDescription>
            </Alert>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="outline">Cancel</Button>
          </AlertDialogCancel>
          <AlertDialogAction
            variant={"destructive"}
            onClick={handleDelete}
            disabled={loading}
          >
            {loading ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
