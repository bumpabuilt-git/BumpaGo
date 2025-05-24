import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export default function ManageLocations() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setLocation('/admin')}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Admin
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              Manage Locations
            </h1>
            <p className="text-gray-600 dark:text-gray-400">
              Configure hunt locations and items
            </p>
          </div>
        </div>

        {/* Placeholder for new implementation */}
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-300 mb-4">
            Location Management
          </h2>
          <p className="text-gray-600 dark:text-gray-400">
            Ready to implement location management from scratch
          </p>
        </div>
      </div>
    </div>
  );
}