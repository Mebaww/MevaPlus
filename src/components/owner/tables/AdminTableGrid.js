"use client";

import AdminTableCard from "./AdminTableCard";
import CreateTableDialog from "./CreateTableDialog";

export default function AdminTableGrid({ tables, onRefresh }) {
  return (
    <>
    <div className="px-10 flex justify-between">
      <h1 className="text-2xl ">Manage Tables</h1>
      <CreateTableDialog  />
    </div>
      <div className="grid  grid-cols-2 md:grid-cols-4 gap-6 mt-4 bg-background rounded-2xl p-6 md:mx-5">
        {tables.map((table) => (
          <AdminTableCard key={table.id} table={table} onRefresh={onRefresh} />
        ))}
      </div>
    </>
  );
}
