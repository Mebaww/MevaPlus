import ResponsiveLayout from "@/components/layouts/ResponsiveLayouts";
import TopBar from "@/components/shared/topbar";
import TableGrid from "@/components/waiter/Tables/TableGridServer";

const Tables = () => {
  return (
    <ResponsiveLayout>
      <>
       

        <TopBar />
        <TableGrid />
      </>
    </ResponsiveLayout>
  );
};

export default Tables;
