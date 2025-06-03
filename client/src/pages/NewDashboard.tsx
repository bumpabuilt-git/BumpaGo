import Layout from "@/components/Layout";
import NewItemGrid from "@/components/NewItemGrid";
import NewDashboardBanner from "@/components/NewDashboardBanner";
import Leaderboard from "@/components/Leaderboard";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trophy } from "lucide-react";

export default function NewDashboard() {
  const handleItemClick = (item: any, location: any) => {
    console.log("Item clicked:", item, "Location:", location);
    // Handle item click - could show modal or navigate to collection page
  };

  return (
    <Layout>
      <NewDashboardBanner />
      
      {/* Navigation Tabs */}
      <Tabs defaultValue="items" className="w-full">
        <div className="bg-white border-b border-gray-200 sticky top-20 z-10">
          <TabsList className="grid w-full grid-cols-2 bg-transparent h-auto p-0">
            <TabsTrigger 
              value="items"
              className="py-3 px-4 data-[state=active]:border-b-2 data-[state=active]:border-primary-600 data-[state=active]:text-primary-600 rounded-none"
            >
              View Items
            </TabsTrigger>
            <TabsTrigger 
              value="leaderboard"
              className="py-3 px-4 data-[state=active]:border-b-2 data-[state=active]:border-primary-600 data-[state=active]:text-primary-600 rounded-none"
            >
              <Trophy className="mr-2 h-4 w-4" style={{ color: '#be8a40' }} />
              <span style={{ color: '#be8a40' }}>Leaderboard</span>
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="items" className="m-0">
          <div className="container mx-auto px-4 py-6">
            <NewItemGrid onItemClick={handleItemClick} />
          </div>
        </TabsContent>

        <TabsContent value="leaderboard" className="m-0">
          <Leaderboard />
        </TabsContent>
      </Tabs>
    </Layout>
  );
}