import { Link } from "wouter";
import Layout from "@/components/Layout";

export default function PrivacyPolicy() {
  return (
    <Layout>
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
        <h1 className="text-3xl font-bold text-navy mb-6">Privacy Policy for Bumpa Built LLC</h1>
        <p className="text-gray-600 mb-8"><strong>Effective Date:</strong> January 1, 2025</p>

        <p className="text-gray-700 mb-6">Bumpa Built LLC ("we", "our", or "us") values your privacy. This Privacy Policy explains how we collect, use, disclose, and protect your personal information when you use our services, including our mobile and web applications related to Bumpa Built scavenger hunts.</p>

        <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">1. Information We Collect</h2>
        <ul className="list-disc ml-6 text-gray-700 mb-4">
          <li>First and last name</li>
          <li>Email address</li>
          <li>ZIP code</li>
          <li>IP address and device information</li>
          <li>Social sharing metadata (e.g., social platform interactions)</li>
          <li>Cookies and tracking data</li>
        </ul>
        <p className="text-gray-700 mb-4">We do not ask for or knowingly collect age information. If we become aware that a child under 13 has provided personal information without parental consent, we will delete it promptly.</p>

        <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">2. How We Use Your Information</h2>
        <ul className="list-disc ml-6 text-gray-700 mb-4">
          <li>To manage user accounts and profiles</li>
          <li>To track participation and progress in scavenger hunts</li>
          <li>To generate and display leaderboards</li>
          <li>To enable photo uploads and moderation</li>
          <li>To send registration, progress, and reward-related emails</li>
          <li>To improve app features and ensure platform stability</li>
        </ul>

        <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">3. Sharing of Data</h2>
        <p className="text-gray-700 mb-4">We do not sell or rent your data.</p>
        <p className="text-gray-700 mb-4">We share limited information with the following third-party service providers:</p>
        <ul className="list-disc ml-6 text-gray-700 mb-4">
          <li><strong>Firebase (Google):</strong> for authentication, database, storage, and functions</li>
          <li><strong>SendGrid:</strong> for transactional emails</li>
          <li><strong>Shopify:</strong> for reward code fulfillment</li>
        </ul>

        <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">4. Data Access and Security</h2>
        <ul className="list-disc ml-6 text-gray-700 mb-4">
          <li>System Administrators</li>
          <li>App Moderators</li>
          <li>Platform Developers</li>
        </ul>
        <p className="text-gray-700 mb-4">We use HTTPS encryption, role-based access control, Firebase Authentication, and moderation processes to keep your data secure.</p>

        <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">5. Cookies and Tracking</h2>
        <p className="text-gray-700 mb-4">We use cookies to maintain session state, enhance your experience, and monitor app performance.</p>

        <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">6. Data Retention</h2>
        <p className="text-gray-700 mb-4">We retain data indefinitely unless you request its deletion. This includes collected items, photos, profile info, and contact data.</p>

        <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">7. User Rights</h2>
        <p className="text-gray-700 mb-4">You may:</p>
        <ul className="list-disc ml-6 text-gray-700 mb-4">
          <li>Update or correct your data using the app interface</li>
          <li>Request deletion by emailing <strong>hello@bumpabuilt.com</strong></li>
        </ul>

        <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">8. Geographic Scope</h2>
        <p className="text-gray-700 mb-4">This service is intended solely for users within the United States.</p>

        <h2 className="text-2xl font-semibold text-navy mt-8 mb-4">9. Changes to This Policy</h2>
        <p className="text-gray-700 mb-4">We may update this Privacy Policy periodically. Users will be notified of material changes via email or in-app alerts.</p>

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
    </Layout>
  );
}