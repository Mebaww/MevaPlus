"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { Grid3X3, List, MoreVertical, SearchIcon, Plus } from "lucide-react";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import axios from "axios";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import AdminTableCard from "./AdminTableCard"; 
import CreateTableDialog from "./CreateTableDialog";
import SectionDialog from "./SectionsDialog";

export default function AdminTableGrid({ tables, onRefresh }) {
  const [viewMode, setViewMode] = useState("grid");
  const [editSection, setEditSection] = useState(null);
  const [deleteSection, setDeleteSection] = useState(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { data: session } = useSession();
  const router = useRouter();

  const restaurantId = session?.user?.restaurantId;

  const tablesBySection = useMemo(() => {
    return tables.reduce((acc, table) => {
      const sectionId = table.section?.id || "unassigned";
      const sectionName = table.section?.name || "Unassigned";

      if (!acc[sectionId]) {
        acc[sectionId] = {
          id: sectionId,
          name: sectionName,
          tables: [],
        };
      }
      acc[sectionId].tables.push(table);
      return acc;
    }, {});
  }, [tables]);

  const hasSections = tables.some((t) => t.section);
  const sectionCount = Object.keys(tablesBySection).length;
  const totalTables = tables.length;
  const availableTables = tables.filter((t) => t.status === "available").length;
  const occupiedTables = tables.filter((t) => t.status !== "available").length;

  const handleEditSection = useCallback((section) => {
    setEditSection(section);
    setIsEditDialogOpen(true);
  }, []);

  const handleDeleteSection = useCallback((section) => {
    setDeleteSection(section);
    setIsDeleteDialogOpen(true);
  }, []);

  const confirmDeleteSection = useCallback(async () => {
    if (!deleteSection || deleteSection.id === "unassigned") return;

    try {
      setIsLoading(true);
      const response = await axios.delete(
        `/api/admin/setup/tables/sections/${deleteSection.id}`
      );

      if (response.data.success) {
        toast.success("Section deleted successfully");
        setIsDeleteDialogOpen(false);
        setDeleteSection(null);
        onRefresh?.();
        router.refresh();
      } else {
        toast.error(response.data.error || "Failed to delete section");
      }
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to delete section");
    } finally {
      setIsLoading(false);
    }
  }, [deleteSection, onRefresh, router]);

  const handleSaveSection = useCallback(
    async (sectionData) => {
      if (!sectionData.name.trim()) {
        toast.error("Please enter a section name.");
        return;
      }

      const payload = {
        name: sectionData.name,
        restaurantId,
        tableIds: sectionData.tableIds,
      };

      try {
        setIsLoading(true);
        const response =
          editSection.id === "unassigned"
            ? await axios.post("/api/admin/setup/tables/sections", payload)
            : await axios.patch(
                `/api/admin/setup/tables/sections/${editSection.id}`,
                payload
              );

        if (response.data.success) {
          toast.success(
            editSection.id === "unassigned"
              ? "Section created"
              : "Section updated"
          );
          setIsEditDialogOpen(false);
          setEditSection(null);
          onRefresh?.();
          router.refresh();
        } else {
          toast.error(response.data.error || "Something went wrong");
        }
      } catch (err) {
        toast.error(err.response?.data?.error || "Request failed");
      } finally {
          setIsLoading(false);
        }
    },
    [editSection, restaurantId, onRefresh, router]
  );

  return (
    <div className="space-y-4 p-4 md:px-12">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-xl md:text-2xl font-bold">Table Management</h1>
          <div className="flex flex-wrap gap-2 md:gap-4 text-xs md:text-sm text-muted-foreground">
            <span>
              <b className="text-foreground">{totalTables}</b> tables
            </span>
            <span>
              <b className="text-green-600">{availableTables}</b> available
            </span>
            <span>
              <b className="text-red-600">{occupiedTables}</b> occupied
            </span>
            {hasSections && (
              <span>
                <b className="text-foreground">{sectionCount}</b> sections
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-between items-start sm:items-center">
          <div className="flex items-center gap-1 bg-muted p-1 rounded-lg">
            <button
              onClick={() => setViewMode("grid")}
              className={`p-1 md:p-2 rounded-md transition-colors ${
                viewMode === "grid"
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground"
              }`}
            >
              <Grid3X3 size={14} />
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`p-1 md:p-2 rounded-md transition-colors ${
                viewMode === "list"
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground"
              }`}
            >
              <List size={14} />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <CreateTableDialog />
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                handleEditSection({
                  id: "unassigned",
                  name: "",
                  tableIds: [],
                })
              }
            >
              <Plus className="h-4 w-4 mr-1" /> Add Section
            </Button>
          </div>
        </div>
      </div>

      <Accordion
        type="multiple"
        defaultValue={Object.keys(tablesBySection)}
        className="space-y-3 md:space-y-4"
      >
        {Object.entries(tablesBySection).map(([sectionId, sectionData]) => {
          const sectionTables = sectionData.tables;
          const availableCount = sectionTables.filter(
            (t) => t.status === "available"
          ).length;
          const inUseCount = sectionTables.filter(
            (t) => t.status === "on_dine"
          ).length;
          const reservedCount = sectionTables.filter(
            (t) => t.status === "reserved"
          ).length;

          return (
            <AccordionItem
              key={sectionId}
              value={sectionId}
              className="border rounded-lg md:rounded-xl px-3 md:px-4"
            >
              <div className="flex items-center justify-between gap-2">
                <AccordionTrigger className="flex-1 hover:no-underline py-3 md:py-4 [&[data-state=open]>div>svg]:rotate-180">
                  <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1">
                    <div className="min-w-0 flex-1 text-left">
                      <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-2">
                        <h2 className="font-semibold text-sm md:text-lg truncate">
                          {sectionData.name}
                        </h2>
                        <span className="text-xs md:text-sm text-muted-foreground">
                          ({sectionTables.length} tables)
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        <span className="text-xs px-1.5 py-0.5 bg-green-100 text-green-700 rounded-full">
                          {availableCount} available
                        </span>
                        <span className="text-xs px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded-full">
                          {inUseCount} in use
                        </span>
                        {reservedCount > 0 && (
                          <span className="text-xs px-1.5 py-0.5 bg-orange-100 text-orange-700 rounded-full">
                            {reservedCount} reserved
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </AccordionTrigger>

                <div className="flex items-center gap-1 md:gap-2 flex-shrink-0">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <MoreVertical size={16} />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40 md:w-48">
                      {sectionId !== "unassigned" ? (
                        <>
                          <DropdownMenuItem
                            onClick={() => handleEditSection(sectionData)}
                            className="cursor-pointer"
                          >
                            Edit Section
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDeleteSection(sectionData)}
                            className="cursor-pointer text-red-600 focus:text-red-600"
                          >
                            Delete Section
                          </DropdownMenuItem>
                        </>
                      ) : (
                        <DropdownMenuItem className="text-muted-foreground cursor-not-allowed">
                          Unassigned tables
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <AccordionContent className="pb-3 md:pb-4">
                <div
                  className={`${
                    viewMode === "grid"
                      ? "grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4"
                      : "space-y-2"
                  }`}
                >
                  {sectionTables.map((table) => (
                    <AdminTableCard
                      key={table.id}
                      table={table}
                      onUpdate={onRefresh}
                      viewMode={viewMode}
                    />
                  ))}

                  {sectionTables.length === 0 && (
                    <div className="col-span-full text-center py-6 md:py-8 text-muted-foreground">
                      <p className="text-sm md:text-base">
                        No tables in this section
                      </p>
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col">
          <SectionDialog
            section={editSection}
            tables={tables}
            onSave={handleSaveSection}
            onCancel={() => {
              setIsEditDialogOpen(false);
              setEditSection(null);
            }}
            isLoading={isLoading}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Section</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deleteSection?.name}
              </span>
              ? Tables will be moved to Unassigned.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isLoading}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteSection}
              disabled={isLoading}
              className="bg-red-600 hover:bg-red-700"
            >
              {isLoading ? "Deleting..." : "Delete Section"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {tables.length === 0 && (
        <div className="text-center py-8 md:py-12 border-2 border-dashed rounded-xl">
          <div className="text-muted-foreground">
            <h3 className="text-lg font-medium mb-2">No tables yet</h3>
            <p className="mb-4 text-sm md:text-base">
              Get started by creating your first table or section
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              <CreateTableDialog />
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  handleEditSection({
                    id: "unassigned",
                    name: "",
                    tableIds: [],
                  })
                }
              >
                <Plus className="h-4 w-4 mr-1" /> Add Section
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}