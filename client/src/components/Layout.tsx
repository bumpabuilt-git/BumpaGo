import { Link } from "wouter";
import { Settings } from "lucide-react";
import Footer from "@/components/Footer";

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-navy border-b border-gray-200 sticky top-0 z-40">
        <div className="px-4 py-4">
          <div className="flex items-center justify-between">
            <Link href="/dashboard">
              <div className="flex flex-col cursor-pointer">
                <h1 className="text-white text-2xl font-extrabold font-display tracking-wide">
                  BUMPAbles
                </h1>
                <p className="text-white text-sm font-medium opacity-90 -mt-1">
                  Have fun supporting local!
                </p>
              </div>
            </Link>
            
            <div className="flex items-center">
              <div className="h-8 w-8 bg-white rounded-lg flex items-center justify-center">
                <Settings className="h-5 w-5 text-navy" />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      {children}

      {/* Footer */}
      <Footer />
    </div>
  );
}