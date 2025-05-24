import { MailService } from '@sendgrid/mail';
import type { Profile } from '@shared/schema';

const mailService = new MailService();

// Initialize SendGrid with API key
const apiKey = process.env.SENDGRID_API_KEY || process.env.VITE_SENDGRID_API_KEY || "demo-key";
if (apiKey !== "demo-key") {
  mailService.setApiKey(apiKey);
}

export async function sendRewardEmail(profile: Profile, rewardCode: string): Promise<boolean> {
  try {
    // In a real app, you'd need an actual email address
    // For now, we'll simulate the email sending
    const emailData = {
      to: `${profile.firstName.toLowerCase()}.${profile.lastName.toLowerCase()}@example.com`,
      from: process.env.FROM_EMAIL || "noreply@bumpabuilt.com",
      subject: "🎉 Congratulations! You've completed the Bumpa Built Hunt!",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #6366F1; font-size: 28px; margin-bottom: 10px;">🏗️ Bumpa Built</h1>
            <h2 style="color: #1F2937; font-size: 24px; margin-bottom: 20px;">Hunt Complete!</h2>
          </div>
          
          <div style="background: linear-gradient(135deg, #FEF3C7, #FCD34D); padding: 30px; border-radius: 15px; text-align: center; margin-bottom: 30px;">
            <h3 style="color: #92400E; font-size: 20px; margin-bottom: 15px;">🎉 Congratulations ${profile.firstName}!</h3>
            <p style="color: #78350F; font-size: 16px; margin-bottom: 20px;">You've successfully found all 8 construction items in the Bumpa Built scavenger hunt!</p>
            
            <div style="background: white; padding: 20px; border-radius: 10px; border: 2px solid #FCD34D;">
              <p style="color: #1F2937; font-size: 14px; margin-bottom: 10px; font-weight: bold;">Your Reward Code:</p>
              <p style="color: #DC2626; font-size: 24px; font-weight: bold; letter-spacing: 2px; margin: 0;">${rewardCode}</p>
            </div>
          </div>
          
          <div style="background: #F9FAFB; padding: 25px; border-radius: 10px; margin-bottom: 25px;">
            <h4 style="color: #1F2937; font-size: 18px; margin-bottom: 15px;">How to redeem your reward:</h4>
            <ul style="color: #4B5563; font-size: 14px; line-height: 1.6; margin: 0; padding-left: 20px;">
              <li>Present this code at any participating Bumpa Built location</li>
              <li>Show this email as proof of completion</li>
              <li>Enjoy your well-deserved reward!</li>
            </ul>
          </div>
          
          <div style="text-align: center; color: #6B7280; font-size: 12px; border-top: 1px solid #E5E7EB; padding-top: 20px;">
            <p>Thank you for participating in the Bumpa Built Scavenger Hunt!</p>
            <p>Keep building great experiences! 🔧</p>
          </div>
        </div>
      `,
      text: `
Congratulations ${profile.firstName}!

You've successfully completed the Bumpa Built Scavenger Hunt by finding all 8 construction items!

Your reward code: ${rewardCode}

Present this code at any participating Bumpa Built location to claim your reward.

Thank you for participating!
      `.trim(),
    };

    if (apiKey === "demo-key") {
      // Simulate email sending for demo
      console.log("📧 Demo email sent:", emailData);
      return true;
    }

    await mailService.send(emailData);
    console.log(`✅ Reward email sent to ${emailData.to}`);
    return true;
  } catch (error) {
    console.error('SendGrid email error:', error);
    return false;
  }
}
