import Layout from "@/components/Layout";
import NewItemGrid from "@/components/NewItemGrid";
import NewDashboardBanner from "@/components/NewDashboardBanner";

export default function NewDashboard() {
  const handleItemClick = (item: any, location: any) => {
    console.log("Item clicked:", item, "Location:", location);
    // Handle item click - could show modal or navigate to collection page
  };

  return (
    <Layout>
      <NewDashboardBanner />
      <div className="container mx-auto px-4 py-6">
        <NewItemGrid onItemClick={handleItemClick} />
      </div>
    </Layout>
  );
}