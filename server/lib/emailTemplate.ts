import { generateUnsubscribeUrl, generatePreferenceUrl } from './tokenUtils.js';

interface EmailTemplateOptions {
  content: string;
  title?: string;
  preheader?: string;
  baseUrl?: string;
  recipientEmail?: string;
}

export function formatEmailContent(options: EmailTemplateOptions): { html: string; text: string } {
  const { content, title = "BumpaGo", preheader = "Explore – Discover – Collect", baseUrl, recipientEmail } = options;
  const logoUrl = 'https://bumpago.com/bumpa-toolbox-logo.png';
  
  // Generate token-based unsubscribe links if email is provided
  let unsubscribeUrl = 'https://bumpago.com/preferences';
  let preferenceUrl = 'https://bumpago.com/preferences';
  
  if (recipientEmail) {
    unsubscribeUrl = generateUnsubscribeUrl(recipientEmail);
    preferenceUrl = generatePreferenceUrl(recipientEmail);
  }

  // HTML version with inline styles for email client compatibility
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${title}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&display=swap');
    </style>
    <!--[if mso]>
    <style>
        * { font-family: Arial, sans-serif !important; }
    </style>
    <![endif]-->
</head>
<body style="margin: 0; padding: 0; background-color: #f8f9fa; font-family: 'Barlow', Arial, sans-serif;">
    <!-- Preheader text -->
    <div style="display: none; font-size: 1px; color: #fefefe; line-height: 1px; max-height: 0; max-width: 0; opacity: 0; overflow: hidden;">
        ${preheader}
    </div>
    
    <!-- Email container -->
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #f8f9fa;">
        <tr>
            <td align="center" style="padding: 20px 0;">
                <!-- Main email wrapper -->
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                    
                    <!-- Header -->
                    <tr>
                        <td style="background-color: #173075; padding: 24px; border-radius: 8px 8px 0 0;">
                            <!-- BumpaGo Header with Logo and Text -->
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                <tr>
                                    <td style="vertical-align: middle; width: 80px;">
                                        <!-- Toolbox Logo -->
                                        <img src="${logoUrl}" 
                                             alt="BumpaGo Toolbox" 
                                             style="width: 60px; height: 60px; display: block;" />
                                    </td>
                                    <td style="vertical-align: middle; padding-left: 16px;">
                                        <!-- Title and Tagline -->
                                        <h1 style="color: #ffffff; font-size: 28px; font-weight: bold; margin: 0; font-family: 'Barlow', Arial, sans-serif; line-height: 1.2;">
                                            BumpaGo
                                        </h1>
                                        <p style="color: #ffffff; font-size: 16px; margin: 4px 0 0 0; font-weight: normal; letter-spacing: 0.5px; opacity: 0.9;">
                                            Explore - Discover - Collect
                                        </p>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    
                    <!-- Main content -->
                    <tr>
                        <td style="padding: 32px 24px; font-family: Arial, sans-serif; font-weight: normal; line-height: 1.6; color: #333333;">
                            ${content}
                        </td>
                    </tr>
                    
                    <!-- Call-to-action banner -->
                    <tr>
                        <td style="background-color: #173075; padding: 24px; text-align: center;">
                            <a href="https://bumpago.com" 
                               style="display: inline-block; background-color: #ffffff; color: #173075; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; font-size: 16px; font-family: Arial, sans-serif; border: 2px solid #ffffff; transition: all 0.3s ease;">
                                Open BumpaGo App
                            </a>
                            <p style="color: #ffffff; font-size: 14px; font-weight: normal; margin: 8px 0 0 0; opacity: 0.9; font-family: Arial, sans-serif;">
                                Ready to continue your adventure?
                            </p>
                        </td>
                    </tr>
                    
                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #f8f9fa; padding: 24px; text-align: center; border-radius: 0 0 8px 8px; border-top: 1px solid #e9ecef;">
                            <p style="color: #6c757d; font-size: 12px; font-weight: normal; margin: 0 0 8px 0; line-height: 1.4; font-family: Arial, sans-serif;">
                                © ${new Date().getFullYear()} Bumpa Built LLC. All rights reserved.
                            </p>
                            <p style="color: #6c757d; font-size: 12px; font-weight: normal; margin: 0 0 8px 0; line-height: 1.4; font-family: Arial, sans-serif;">
                                48 South Rd. Unit 11, Somers, CT 06071
                            </p>
                            <p style="color: #6c757d; font-size: 12px; font-weight: normal; margin: 0; line-height: 1.4; font-family: Arial, sans-serif;">
                                <a href="https://bumpabuilt.com/terms-of-service" style="color: #173075; text-decoration: none; font-weight: normal;">Terms of Service</a> | <a href="https://bumpabuilt.com/privacy-policy" style="color: #173075; text-decoration: none; font-weight: normal;">Privacy Policy</a> | <a href="${preferenceUrl}" style="color: #173075; text-decoration: none; font-weight: normal;">Manage Preferences</a> | <a href="${unsubscribeUrl}" style="color: #173075; text-decoration: none; font-weight: normal;">Unsubscribe</a>
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;

  // Plain text version
  const text = `
BUMPAGO - Explore • Discover • Collect

${stripHtml(content)}

Ready to continue your adventure? Open the BumpaGo app at: https://bumpago.com

---

© ${new Date().getFullYear()} Bumpa Built. All rights reserved.

Terms of Service: https://bumpabuilt.com/terms-of-service
Privacy Policy: https://bumpabuilt.com/privacy-policy
Manage Preferences: ${preferenceUrl}
Unsubscribe: ${unsubscribeUrl}
`;

  return { html, text };
}

// Helper function to strip HTML tags and convert to plain text
function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/div>/gi, '\n')
    .replace(/<\/h[1-6]>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .trim();
}

// Email content builders for specific email types
export function buildWelcomeEmail(firstName: string): EmailTemplateOptions {
  const content = `
    <h1 style="color: #173075; font-size: 28px; font-weight: 700; margin: 0 0 24px 0; text-align: center;">
      Welcome to BumpaGo, ${firstName}!
    </h1>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      Thanks for joining the hunt! You're now part of an exciting community of explorers discovering hidden treasures in local businesses.
    </p>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      Here's how to get started:
    </p>
    
    <ul style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 24px 0; padding-left: 20px;">
      <li style="margin-bottom: 8px;">Visit participating local businesses</li>
      <li style="margin-bottom: 8px;">Look for QR codes and hidden miniatures</li>
      <li style="margin-bottom: 8px;">Scan codes to add items to your collection</li>
      <li style="margin-bottom: 8px;">Complete hunts to earn exclusive rewards</li>
    </ul>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="https://bumpabuilt.com/" 
         style="display: inline-block; background-color: #173075; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; font-size: 16px;">
        Start Your Adventure
      </a>
    </div>
  `;
  
  return {
    content,
    title: "Welcome to BumpaGo!",
    preheader: "Your treasure hunting adventure begins now!"
  };
}

export function buildEmailVerificationEmail(firstName: string, verificationLink: string): EmailTemplateOptions {
  const content = `
    <h1 style="color: #173075; font-size: 28px; font-weight: 700; margin: 0 0 24px 0; text-align: center;">
      Verify Your Email Address
    </h1>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      Welcome to BumpaGo! Before you can start collecting miniatures, please verify your email address by clicking the button below.
    </p>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${verificationLink}" 
         style="display: inline-block; background-color: #173075; color: #ffffff; text-decoration: none; padding: 16px 32px; border-radius: 6px; font-weight: 600; font-size: 18px;">
        Verify Email Address
      </a>
    </div>
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      After verifying your email you will complete your account details and then start adding collectors.  Each account can have multiple collector profiles to track your collection as well as your family and friends if you'd like.
    </p>
    <p style="color: #666666; font-size: 14px; line-height: 1.5; margin: 24px 0 0 0; text-align: center;">
      If you didn't create a BumpaGo account, you can safely ignore this email.
    </p>
  `;
  
  return {
    content,
    title: "Verify Your BumpaGo Account",
    preheader: "Just one more step to start your adventure!"
  };
}

export function buildRewardEmail(firstName: string, rewardCode: string): EmailTemplateOptions {
  const content = `
    <h1 style="color: #173075; font-size: 28px; font-weight: 700; margin: 0 0 24px 0; text-align: center;">
      🎉 Congratulations, ${firstName}!
    </h1>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      You've completed a hunt and earned an exclusive reward! Here's your special reward code:
    </p>
    
    <div style="background-color: #f8f9fa; border: 2px dashed #173075; border-radius: 8px; padding: 24px; text-align: center; margin: 24px 0;">
      <p style="color: #173075; font-size: 24px; font-weight: 700; margin: 0; letter-spacing: 2px;">
        ${rewardCode}
      </p>
    </div>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      Present this code at any participating Bumpa Built location to claim your reward. Keep exploring to unlock even more exclusive prizes!
    </p>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="https://bumpabuilt.com/" 
         style="display: inline-block; background-color: #173075; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; font-size: 16px;">
        Continue Hunting
      </a>
    </div>
  `;
  
  return {
    content,
    title: "You've Earned a Reward!",
    preheader: "Your exclusive reward code is ready!"
  };
}

export function buildCollectionCompletionEmail(firstName: string, huntName: string): EmailTemplateOptions {
  const content = `
    <h1 style="color: #173075; font-size: 28px; font-weight: 700; margin: 0 0 24px 0; text-align: center;">
      🎉 Congratulations, ${firstName}!
    </h1>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      ${firstName} just completed the "${huntName}" scavenger hunt and we're so proud of your collecting skills!
    </p>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      To make your entry count for the grand prize drawing, be sure to:
    </p>
    
    <ol style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 24px 0; padding-left: 20px;">
      <li style="margin-bottom: 8px;">Visit Bumpa Built in person</li>
      <li style="margin-bottom: 8px;">Show off your full collection to one of our team members</li>
      <li style="margin-bottom: 8px;">Get officially validated and entered into the raffle</li>
    </ol>
    
    <div style="background-color: #f8f9fa; border-left: 4px solid #173075; padding: 16px; margin: 24px 0;">
      <p style="color: #173075; font-size: 18px; font-weight: 600; margin: 0 0 8px 0;">
        🏆 Grand Prize
      </p>
      <p style="color: #333333; font-size: 16px; margin: 0;">
        A private 3D printing party at Bumpa Built for up to 14 friends! Learn to design and print your own custom fidgets in a fun, hands-on experience.
      </p>
    </div>
    
    <div style="background-color: #173075; color: #ffffff; padding: 20px; border-radius: 8px; margin: 24px 0; text-align: center;">
      <p style="color: #ffffff; font-size: 18px; font-weight: 600; margin: 0 0 12px 0;">
        Come visit us at:
      </p>
      <p style="color: #ffffff; font-size: 16px; font-weight: 600; margin: 0 0 4px 0;">
        Bumpa Built
      </p>
      <p style="color: #ffffff; font-size: 16px; margin: 0;">
        48 South Rd. Somers, CT 06071
      </p>
    </div>
  `;
  
  return {
    content,
    title: `Congratulations! ${firstName} completed the ${huntName} collection!`,
    preheader: "Your collection is complete - time to claim your grand prize entry!"
  };
}