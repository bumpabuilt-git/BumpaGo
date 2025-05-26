import { Link } from "wouter";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-gray-100 border-t border-gray-200 py-6 mt-8">
      <div className="max-w-4xl mx-auto px-4 text-center">
        <div className="flex flex-col sm:flex-row items-center justify-center space-y-2 sm:space-y-0 sm:space-x-6">
          <p className="text-gray-600 text-sm">
            Copyright {currentYear} Bumpa Built LLC
          </p>
          <div className="flex space-x-4">
            <Link href="/terms">
              <a className="text-navy hover:underline text-sm">
                Terms of Service
              </a>
            </Link>
            <Link href="/privacy">
              <a className="text-navy hover:underline text-sm">
                Privacy Policy
              </a>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}