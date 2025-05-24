import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Printer, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";

export default function PrintMap() {
  const [, setLocation] = useLocation();

  const { data: locations, isLoading } = useQuery({
    queryKey: ["/api/locations"],
  });

  const handlePrint = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading map...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      {/* Print controls - hidden in print */}
      <div className="print:hidden bg-white border-b border-gray-200 p-4 flex items-center justify-between">
        <Button
          variant="ghost"
          onClick={() => setLocation("/dashboard")}
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Dashboard
        </Button>
        <Button onClick={handlePrint} className="bg-primary-500 hover:bg-primary-600">
          <Printer className="mr-2 h-4 w-4" />
          Print Map
        </Button>
      </div>

      <div className="p-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="font-display text-3xl text-gray-900 mb-2">Bumpa Built Hunt Map</h1>
          <p className="text-gray-600">Construction Scavenger Hunt Locations</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Map */}
          <div>
            <div className="bg-gray-100 rounded-lg p-8 text-center mb-4 h-64 flex items-center justify-center">
              <div>
                <p className="text-gray-600 mb-2">Interactive Map</p>
                <p className="text-sm text-gray-500">
                  Map markers show hunt locations with QR codes
                </p>
              </div>
            </div>
            <p className="text-sm text-gray-600 text-center">
              Scan QR codes at each location to collect items
            </p>
          </div>

          {/* Location List */}
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-4">Hunt Locations</h2>
            <div className="space-y-4">
              {locations?.map((location: any, index: number) => (
                <Card key={location.id} className="border border-gray-200">
                  <CardContent className="p-4">
                    <div className="flex items-center space-x-3 mb-2">
                      <div className="bg-primary-600 text-white rounded-full w-8 h-8 flex items-center justify-center text-sm font-bold">
                        {index + 1}
                      </div>
                      <h3 className="font-semibold text-gray-900">{location.name}</h3>
                    </div>
                    <p className="text-sm text-gray-600 mb-2">{location.address}</p>
                    <p className="text-xs text-gray-500">Find: {location.itemName}</p>
                    {location.itemDescription && (
                      <p className="text-xs text-gray-400 mt-1">{location.itemDescription}</p>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            <Card className="mt-6 bg-gray-50">
              <CardContent className="p-4">
                <h3 className="font-semibold text-gray-900 mb-2">Hunt Instructions</h3>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Visit each location and scan the QR code</li>
                  <li>• Take a photo of the construction item</li>
                  <li>• Complete all 8 locations to win</li>
                  <li>• Share on social media for bonus raffle entries</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>Bumpa Built Scavenger Hunt - Find all construction items to win rewards!</p>
        </div>
      </div>
    </div>
  );
}
