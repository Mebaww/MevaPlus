"use client";

import { useCallback, useMemo, useState } from "react";
import { MoreVertical, Grid3X3, LayoutGrid, List, Plus } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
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
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { SetupEmptyState } from "@/components/shared/SetupEmptyState";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import AdminTableCard from "./AdminTableCard";
import CreateTableDialog from "./CreateTableDialog";
import SectionDialog, { type SectionSavePayload } from "./SectionsDialog";
import { api, getApiErrorMessage } from "@/lib/api-client";
import type {
  CreateSectionRequest,
  DeleteSectionResponse,
  SectionWriteResponse,
  UpdateSectionRequest,
  UpdateSectionResponse,
} from "@/types/api-contracts";
import type { AdminTableRow, TableSectionGroup } from "@/types/pos";

type ViewMode = "grid" | "list";

interface AdminTableGridProps {
  tables: AdminTableRow[];
}

const createSectionDraft = (): TableSectionGroup => ({
  id: "unassigned",
  name: "",
  tables: [],
});

export default function AdminTableGrid({ tables }: AdminTableGridProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [editSection, setEditSection] = useState<TableSectionGroup | null>(null);
  const [deleteSection, setDeleteSection] = useState<TableSectionGroup | null>(
    null
  );
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const sections = useMemo<TableSectionGroup[]>(() => {
    const groups = new Map<string, TableSectionGroup>();

    for (const table of tables) {
      const key =
        table.section == null ? "unassigned" : String(table.section.id);
      let group = groups.get(key);

      if (!group) {
        group = {
          id: table.section?.id ?? "unassigned",
          name: table.section?.name ?? "Unassigned",
          tables: [],
        };
        groups.set(key, group);
      }

      group.tables.push(table);
    }

    return Array.from(groups.values());
  }, [tables]);

  const hasSections = tables.some((table) => table.section != null);
  const sectionCount = sections.length;
  const totalTables = tables.length;
  const availableTables = tables.filter(
    (table) => table.status === "available"
  ).length;
  const occupiedTables = totalTables - availableTables;

  const handleEditSection = useCallback((section: TableSectionGroup) => {
    setEditSection(section);
    setIsEditDialogOpen(true);
  }, []);

  const handleDeleteSection = useCallback((section: TableSectionGroup) => {
    setDeleteSection(section);
    setIsDeleteDialogOpen(true);
  }, []);

  const confirmDeleteSection = useCallback(async () => {
    if (!deleteSection || typeof deleteSection.id !== "number") return;

    try {
      setIsLoading(true);
      await api.delete<DeleteSectionResponse>(
        `/api/admin/setup/tables/sections/${deleteSection.id}`
      );

      setIsDeleteDialogOpen(false);
      setDeleteSection(null);
      router.refresh();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to delete section"));
    } finally {
      setIsLoading(false);
    }
  }, [deleteSection, router]);

  const handleSaveSection = useCallback(
    async (payload: SectionSavePayload) => {
      if (!editSection) return;

      const name = payload.name.trim();
      if (!name) {
        toast.error("Please enter a section name.");
        return;
      }

      const body: UpdateSectionRequest = {
        name,
        tableIds: payload.tableIds,
      };

      try {
        setIsLoading(true);

        if (typeof editSection.id === "number") {
          await api.patch<UpdateSectionResponse, UpdateSectionRequest>(
            `/api/admin/setup/tables/sections/${editSection.id}`,
            body
          );
        } else {
          const createBody: CreateSectionRequest = {
            name,
            tableIds: payload.tableIds,
          };
          await api.post<SectionWriteResponse, CreateSectionRequest>(
            "/api/admin/setup/tables/sections",
            createBody
          );
        }

        setIsEditDialogOpen(false);
        setEditSection(null);
        router.refresh();
      } catch (err) {
        toast.error(getApiErrorMessage(err, "Request failed"));
      } finally {
        setIsLoading(false);
      }
    },
    [editSection, router]
  );

  const collectionClassName =
    viewMode === "grid"
      ? "grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4"
      : "space-y-2";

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
              onClick={() => handleEditSection(createSectionDraft())}
            >
              <Plus className="h-4 w-4 mr-1" /> Add Section
            </Button>
          </div>
        </div>
      </div>

      {tables.length > 0 && !hasSections ? (
        <div className={collectionClassName}>
          {tables.map((table) => (
            <AdminTableCard
              key={table.id}
              table={table}
              viewMode={viewMode}
            />
          ))}
        </div>
      ) : (
        <Accordion
          type="multiple"
          defaultValue={sections.map((section) => String(section.id))}
          className="space-y-3 md:space-y-4"
        >
        {sections.map((section) => {
          const sectionTables = section.tables;
          const availableCount = sectionTables.filter(
            (table) => table.status === "available"
          ).length;
          const inUseCount = sectionTables.filter(
            (table) => table.status === "on_dine"
          ).length;
          const reservedCount = sectionTables.filter(
            (table) => table.status === "reserved"
          ).length;

          return (
            <AccordionItem
              key={section.id}
              value={String(section.id)}
              className="border rounded-lg md:rounded-xl px-3 md:px-4"
            >
              <div className="flex items-center justify-between gap-2">
                <AccordionTrigger className="flex-1 hover:no-underline py-3 md:py-4 [&[data-state=open]>div>svg]:rotate-180">
                  <div className="flex items-center gap-2 md:gap-4 min-w-0 flex-1">
                    <div className="min-w-0 flex-1 text-left">
                      <div className="flex flex-col md:flex-row md:items-center gap-1 md:gap-2">
                        <h2 className="font-semibold text-sm md:text-lg truncate">
                          {section.name}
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
                        onClick={(event) => event.stopPropagation()}
                      >
                        <MoreVertical size={16} />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40 md:w-48">
                      {typeof section.id === "number" ? (
                        <>
                          <DropdownMenuItem
                            onClick={() => handleEditSection(section)}
                            className="cursor-pointer"
                          >
                            Edit Section
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleDeleteSection(section)}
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
                  className={collectionClassName}
                >
                  {sectionTables.map((table) => (
                    <AdminTableCard
                      key={table.id}
                      table={table}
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
      )}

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
        <SetupEmptyState
          icon={LayoutGrid}
          title="No tables yet"
          description={
            <>
              A <span className="font-medium text-foreground">section</span>{" "}
              groups tables by area, like Indoor, Terrace, or VIP. A{" "}
              <span className="font-medium text-foreground">table</span> is the
              actual spot guests sit at, where waiters open orders and send
              tickets to the kitchen.
            </>
          }
          hint="Sections are optional — you can create a table and leave it Unassigned. Only doing delivery? You can skip tables for now."
          action={
            <>
              <CreateTableDialog />
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleEditSection(createSectionDraft())}
              >
                <Plus className="h-4 w-4 mr-1" /> Add Section
              </Button>
            </>
          }
        />
      )}
    </div>
  );
}
