import { Link } from "wouter";
import { Settings } from "lucide-react";
import Footer from "@/components/Footer";

export default function TermsOfService() {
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
                  Get out and have fun!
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

      <div className="max-w-4xl mx-auto p-6 bg-white min-h-screen">
        {/* Return to Collection Link */}
        <div className="mb-6">
          <Link href="/dashboard">
            <span className="text-navy hover:underline font-medium cursor-pointer">
              ← Return to Collection
            </span>
          </Link>
        </div>

        <div className="prose max-w-none">
          <h1 className="text-3xl font-bold text-navy mb-6">Terms of Service for Bumpa Built LLC</h1>
          <p className="text-gray-600 mb-8"><strong>Effective Date:</strong> January 1, 2025</p>

          <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">1. Purpose and Eligibility</h2>
          <p className="text-gray-700 mb-4">The Service is designed for family-friendly scavenger hunts, educational engagement, entertainment, and promotion of local businesses. While there is no formal age restriction, accounts should be managed by adults. Users of all ages may participate in hunts under the supervision of an adult.</p>

          <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">2. User Accounts and Responsibilities</h2>
          <p className="text-gray-700 mb-4">You are responsible for all activities associated with your account. You agree to provide accurate information and to keep your login credentials secure.</p>
          <p className="text-gray-700 mb-4">The following conduct is strictly prohibited:</p>
          <ul className="list-disc ml-6 text-gray-700 mb-4">
            <li>Spamming or disruptive behavior</li>
            <li>Attempting to cheat, falsify progress, or manipulate leaderboards</li>
            <li>Uploading inappropriate, offensive, or illegal content</li>
          </ul>
          <p className="text-gray-700 mb-4">Violations may result in immediate suspension or termination of your account at the discretion of moderators or administrators.</p>

          <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">3. Content and Intellectual Property</h2>
          <p className="text-gray-700 mb-4">By using the Service, you grant Bumpa Built LLC full ownership rights to any content you upload, including images, photos, and descriptions. We may use this content for marketing, promotional, educational, or operational purposes across any media or platform.</p>
          <p className="text-gray-700 mb-4">All designs, digital and physical items, artwork, software, and intellectual property provided through the Service are the sole property of Bumpa Built LLC.</p>

          <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">4. Rewards and Payments</h2>
          <p className="text-gray-700 mb-4">Participation in hunts may result in rewards (such as digital badges, discount codes, or promotional items). All rewards expire one (1) year after issuance. We reserve the right to offer additional paid services in the future, with clear notice and terms at the time of purchase.</p>

          <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">5. Termination of Use</h2>
          <p className="text-gray-700 mb-4">We may suspend or terminate your access to the Service at any time for violations of these Terms. Users may request a review or access to their stored data by contacting <strong>hello@bumpabuilt.com</strong>.</p>

          <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">6. Disclaimers and Limitation of Liability</h2>
          <p className="text-gray-700 mb-4">The Service is provided "as is" and "as available." We make no guarantees regarding uptime, availability, or accuracy of data. You assume full responsibility for any risks associated with participating in hunts, including travel to physical locations.</p>
          <p className="text-gray-700 mb-4">To the fullest extent permitted by law, Bumpa Built LLC disclaims all liability for:</p>
          <ul className="list-disc ml-6 text-gray-700 mb-4">
            <li>Loss or damage of user data</li>
            <li>Injuries or accidents incurred while participating in events</li>
            <li>Third-party content or links</li>
          </ul>

          <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">7. Third-Party Links</h2>
          <p className="text-gray-700 mb-4">The Service may contain links to third-party services (e.g., Google Maps, Shopify). We are not responsible for their content or data practices. Your use of third-party services is subject to their own terms and privacy policies.</p>

          <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">8. Business Partners</h2>
          <p className="text-gray-700 mb-4">Local businesses may participate in hunts by hosting collectible items or offering promotions. Participation is voluntary and governed by separate agreements. Businesses must adhere to all brand and partnership guidelines issued by Bumpa Built LLC.</p>

          <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">9. Governing Law</h2>
          <p className="text-gray-700 mb-4">These Terms are governed by the laws of the State of Connecticut, United States, without regard to its conflict of law provisions. Any disputes shall be resolved in courts located in Connecticut.</p>

          <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">Contact Us</h2>
          <p className="text-gray-700 mb-4">
            <strong>Bumpa Built LLC</strong><br/>
            Connecticut, United States<br/>
            Email: <a href="mailto:hello@bumpabuilt.com" className="text-navy hover:underline">hello@bumpabuilt.com</a>
          </p>

          {/* Bottom Return to Collection Link */}
          <div className="mt-12 pt-6 border-t border-gray-200">
            <Link href="/dashboard">
              <span className="text-navy hover:underline font-medium cursor-pointer">
                ← Return to Collection
              </span>
            </Link>
          </div>
        </div>
      </div>

      {/* Footer */}
      <Footer />
    </div>
  );
}