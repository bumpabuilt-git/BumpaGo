interface EmailTemplateOptions {
  content: string;
  title?: string;
  preheader?: string;
}

export function formatEmailContent(options: EmailTemplateOptions): { html: string; text: string } {
  const { content, title = "BumpaGo", preheader = "Explore – Discover – Collect" } = options;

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
                                    <td style="vertical-align: middle; text-align: left;">
                                        <!-- Toolbox Logo (SVG embedded) -->
                                        <svg width="60" height="60" viewBox="0 0 100 100" style="vertical-align: middle; margin-right: 16px;">
                                            <circle cx="50" cy="50" r="48" fill="#ffffff" stroke="#173075" stroke-width="2"/>
                                            <!-- Toolbox design -->
                                            <rect x="25" y="35" width="50" height="30" rx="3" fill="#BEBA40"/>
                                            <rect x="30" y="40" width="40" height="20" fill="#E7A74F"/>
                                            <rect x="45" y="30" width="10" height="8" fill="#173075"/>
                                            <circle cx="35" cy="50" r="3" fill="#173075"/>
                                            <circle cx="50" cy="50" r="3" fill="#173075"/>
                                            <circle cx="65" cy="50" r="3" fill="#173075"/>
                                        </svg>
                                        <!-- Title and Tagline -->
                                        <div style="display: inline-block; vertical-align: middle;">
                                            <h1 style="color: #ffffff; font-size: 28px; font-weight: 700; margin: 0; font-family: 'Barlow', Arial, sans-serif; line-height: 1.2;">
                                                BumpaGo
                                            </h1>
                                            <p style="color: #ffffff; font-size: 16px; margin: 4px 0 0 0; font-weight: 400; letter-spacing: 0.5px; opacity: 0.9;">
                                                Explore - Discover - Collect
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                    
                    <!-- Main content -->
                    <tr>
                        <td style="padding: 32px 24px;">
                            ${content}
                        </td>
                    </tr>
                    
                    <!-- Call-to-action banner (optional accent) -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #BEBA40 0%, #E7A74F 100%); padding: 16px 24px; text-align: center;">
                            <p style="color: #173075; font-size: 14px; font-weight: 600; margin: 0; letter-spacing: 0.3px;">
                                Ready to continue your adventure? Open the BumpaGo app!
                            </p>
                        </td>
                    </tr>
                    
                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #f8f9fa; padding: 24px; text-align: center; border-radius: 0 0 8px 8px; border-top: 1px solid #e9ecef;">
                            <p style="color: #6c757d; font-size: 12px; margin: 0 0 8px 0; line-height: 1.4;">
                                © ${new Date().getFullYear()} Bumpa Built. All rights reserved.
                            </p>
                            <p style="color: #6c757d; font-size: 12px; margin: 0; line-height: 1.4;">
                                <a href="https://bumpabuilt.com/terms-of-service" style="color: #173075; text-decoration: none;">Terms of Service</a> | 
                                <a href="https://bumpabuilt.com/privacy-policy" style="color: #173075; text-decoration: none;">Privacy Policy</a>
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

Ready to continue your adventure? Open the BumpaGo app!

---

© ${new Date().getFullYear()} Bumpa Built. All rights reserved.

Terms of Service: https://bumpabuilt.com/terms-of-service
Privacy Policy: https://bumpabuilt.com/privacy-policy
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
         style="display: inline-block; background: linear-gradient(135deg, #BEBA40 0%, #E7A74F 100%); color: #173075; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; font-size: 16px;">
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
      Hi ${firstName},
    </p>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      Welcome to your treasure hunting adventure! Before you can start collecting miniatures, please verify your email address by clicking the button below.
    </p>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${verificationLink}" 
         style="display: inline-block; background: linear-gradient(135deg, #BEBA40 0%, #E7A74F 100%); color: #173075; text-decoration: none; padding: 16px 32px; border-radius: 6px; font-weight: 600; font-size: 18px;">
        Verify Email Address
      </a>
    </div>
    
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
    
    <div style="background-color: #f8f9fa; border: 2px dashed #BEBA40; border-radius: 8px; padding: 24px; text-align: center; margin: 24px 0;">
      <p style="color: #173075; font-size: 24px; font-weight: 700; margin: 0; letter-spacing: 2px;">
        ${rewardCode}
      </p>
    </div>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      Present this code at any participating Bumpa Built location to claim your reward. Keep exploring to unlock even more exclusive prizes!
    </p>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="https://bumpabuilt.com/" 
         style="display: inline-block; background: linear-gradient(135deg, #BEBA40 0%, #E7A74F 100%); color: #173075; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600; font-size: 16px;">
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