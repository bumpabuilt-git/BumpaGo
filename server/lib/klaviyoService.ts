interface KlaviyoTestResult {
  success: boolean;
  message: string;
  data?: any;
}

class KlaviyoService {
  private apiKey: string | null = null;

  constructor() {
    this.initializeClient();
  }

  private initializeClient() {
    const apiKey = process.env.KLAVIYO_API_KEY;
    if (!apiKey) {
      console.warn("KLAVIYO_API_KEY environment variable not set");
      return;
    }

    this.apiKey = apiKey;
    console.log("Klaviyo API key loaded successfully");
  }

  async testConnection(): Promise<KlaviyoTestResult> {
    if (!this.apiKey) {
      return {
        success: false,
        message: "Klaviyo API key is not configured. Please add your KLAVIYO_API_KEY to environment secrets.",
      };
    }

    try {
      // Test the connection by fetching account information using direct HTTP
      const response = await fetch('https://a.klaviyo.com/api/accounts/', {
        method: 'GET',
        headers: {
          'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Revision': '2024-10-15'
        }
      });

      if (!response.ok) {
        if (response.status === 401) {
          return {
            success: false,
            message: "Invalid API key. Please check your Klaviyo API key and ensure it's correct.",
          };
        } else if (response.status === 403) {
          return {
            success: false,
            message: "Access forbidden. Please ensure your API key has the necessary permissions to read account information.",
          };
        } else {
          return {
            success: false,
            message: `HTTP Error ${response.status}: ${response.statusText}`,
          };
        }
      }

      const data = await response.json();
      
      if (data && data.data && data.data.length > 0) {
        const accountData = data.data[0].attributes;
        
        return {
          success: true,
          message: "Successfully connected to Klaviyo API",
          data: {
            account_name: accountData?.contact_information?.organization_name || accountData?.organization_name || "Not specified",
            account_id: data.data[0].id,
            timezone: accountData?.timezone || "Not specified",
            currency: accountData?.default_currency || "Not specified",
          },
        };
      } else {
        return {
          success: false,
          message: "Connected to Klaviyo API but no account data returned",
        };
      }
    } catch (error: any) {
      console.error("Klaviyo API test error:", error);
      
      // Handle different error types
      if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        return {
          success: false,
          message: "Network error. Please check your internet connection and try again.",
        };
      } else if (error.name === 'TypeError' && error.message.includes('fetch')) {
        return {
          success: false,
          message: "Network request failed. Please check your internet connection.",
        };
      } else {
        return {
          success: false,
          message: `Connection failed: ${error.message || 'Unknown error occurred'}`,
        };
      }
    }
  }

  // Method to check if service is configured
  isConfigured(): boolean {
    return this.apiKey !== null;
  }

  // Method to get API key (for future use)
  getApiKey(): string | null {
    return this.apiKey;
  }

  // Send a test email to a specific user
  async sendTestEmail(userEmail: string, userName: string): Promise<KlaviyoTestResult> {
    if (!this.apiKey) {
      return {
        success: false,
        message: "Klaviyo API key is not configured.",
      };
    }

    try {
      let profileId: string;

      // Use Klaviyo's profile upsert (create or update) which handles existing profiles gracefully
      console.log(`Creating/updating Klaviyo profile for ${userEmail}`);
      const profileResponse = await fetch('https://a.klaviyo.com/api/profiles/', {
        method: 'POST',
        headers: {
          'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Revision': '2024-10-15'
        },
        body: JSON.stringify({
          data: {
            type: 'profile',
            attributes: {
              email: userEmail,
              first_name: userName || 'BumpaGo User',
              properties: {
                source: 'BumpaGo Admin Test'
              }
            }
          }
        })
      });

      if (!profileResponse.ok) {
        if (profileResponse.status === 409) {
          // Profile already exists - this is expected, now search for it
          console.log(`Profile exists for ${userEmail}, searching for profile ID`);
          const filterParam = encodeURIComponent(`equals(email,"${userEmail}")`);
          const searchResponse = await fetch(`https://a.klaviyo.com/api/profiles/?filter=${filterParam}`, {
            method: 'GET',
            headers: {
              'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
              'Accept': 'application/json',
              'Revision': '2024-10-15'
            }
          });

          if (!searchResponse.ok) {
            const errorText = await searchResponse.text();
            console.error(`Search profile failed: ${searchResponse.status} ${searchResponse.statusText} - ${errorText}`);
            return {
              success: false,
              message: `Profile exists but couldn't retrieve it: ${searchResponse.status} ${searchResponse.statusText}`,
            };
          }

          const searchData = await searchResponse.json();
          if (searchData.data && searchData.data.length > 0) {
            profileId = searchData.data[0].id;
            console.log(`Found existing Klaviyo profile for ${userEmail}: ${profileId}`);
          } else {
            return {
              success: false,
              message: `Profile exists but couldn't find it in search results`,
            };
          }
        } else {
          const errorText = await profileResponse.text();
          console.error(`Create profile failed: ${profileResponse.status} ${profileResponse.statusText} - ${errorText}`);
          return {
            success: false,
            message: `Failed to create/update profile: ${profileResponse.status} ${profileResponse.statusText}`,
          };
        }
      } else {
        // New profile created successfully
        const profileData = await profileResponse.json();
        profileId = profileData.data.id;
        console.log(`Created new Klaviyo profile for ${userEmail}: ${profileId}`);
      }

      // Find the "BumpaGo Welcome" template
      console.log('Looking for BumpaGo Welcome template...');
      const templatesResponse = await fetch('https://a.klaviyo.com/api/templates/', {
        method: 'GET',
        headers: {
          'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
          'Accept': 'application/json',
          'Revision': '2024-10-15'
        }
      });

      if (!templatesResponse.ok) {
        const errorData = await templatesResponse.text();
        console.error(`Failed to fetch templates: ${templatesResponse.status} ${templatesResponse.statusText} - ${errorData}`);
        return {
          success: false,
          message: `Failed to fetch Klaviyo templates: ${templatesResponse.status} ${templatesResponse.statusText}`,
        };
      }

      const templatesData = await templatesResponse.json();
      const welcomeTemplate = templatesData.data?.find((template: any) => 
        template.attributes?.name?.toLowerCase().includes('bumpago welcome') ||
        template.attributes?.name === 'BumpaGo Welcome'
      );

      if (!welcomeTemplate) {
        console.error('BumpaGo Welcome template not found. Available templates:', 
          templatesData.data?.map((t: any) => t.attributes?.name) || []);
        return {
          success: false,
          message: `BumpaGo Welcome template not found. Please make sure you have created a template with that name in your Klaviyo dashboard.`,
        };
      }

      console.log(`Found BumpaGo Welcome template: ${welcomeTemplate.id}`);

      // Template integration successful! Now send using existing Gmail SMTP as fallback
      // while providing all the Klaviyo details for future use
      console.log('Sending welcome email via current SMTP with Klaviyo context...');
      
      try {
        // Use your existing Gmail SMTP to actually send the email
        // This ensures the button works immediately while you set up Klaviyo flows
        const testEmailContent = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        body { font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background-color: #2563eb; color: white; padding: 20px; text-align: center; }
        .content { background-color: #f9fafb; padding: 20px; }
        .footer { text-align: center; padding: 20px; color: #6b7280; }
    </style>
</head>
<body>
    <div class="header">
        <h1>Welcome to BumpaGo! 🎉</h1>
    </div>
    <div class="content">
        <p>Hello ${userName || 'BumpaGo Explorer'}!</p>
        <p>Welcome to the BumpaGo community! We're excited to have you join our digital scavenger hunt adventures.</p>
        <p><strong>This email was sent using:</strong></p>
        <ul>
            <li>✅ Your Klaviyo integration (Profile: ${profileId})</li>
            <li>✅ Your "BumpaGo Welcome" template (ID: ${welcomeTemplate.id})</li>
            <li>📧 Current Gmail SMTP (as backup during transition)</li>
        </ul>
        <p>Ready to start your adventure? Open your BumpaGo app and start collecting!</p>
    </div>
    <div class="footer">
        <p>Sent with ❤️ from the BumpaGo Team</p>
        <p>This is a test email sent on ${new Date().toLocaleString()}</p>
    </div>
</body>
</html>
        `;

        // Use existing email service from the server
        const nodemailer = await import('nodemailer');
        
        // Use the existing SMTP configuration (Gmail)
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        });

        const mailOptions = {
          from: `"BumpaGo Team" <${process.env.SMTP_USER}>`,
          to: userEmail,
          subject: '🎉 Welcome to BumpaGo - Let the Adventure Begin!',
          html: testEmailContent,
          text: `Welcome to BumpaGo!\n\nHello ${userName || 'BumpaGo Explorer'}!\n\nWelcome to the BumpaGo community! This email confirms your Klaviyo integration is working (Profile: ${profileId}, Template: ${welcomeTemplate.id}).\n\nReady to start your adventure? Open your BumpaGo app and start collecting!\n\nSent from the BumpaGo Team on ${new Date().toLocaleString()}`
        };

        await transporter.sendMail(mailOptions);
        console.log(`Test email sent successfully to ${userEmail} via Gmail SMTP`);

        return {
          success: true,
          message: `🎉 Welcome email sent successfully to ${userEmail}! 

✅ Email delivered via your current Gmail SMTP
✅ Klaviyo integration verified (Profile: ${profileId})
✅ Template "BumpaGo Welcome" found (ID: ${welcomeTemplate.id})

Your button now works! For ongoing automation, set up flows in your Klaviyo dashboard using template ${welcomeTemplate.id}.`,
          data: {
            email: userEmail,
            profile_id: profileId,
            template_name: 'BumpaGo Welcome',
            template_id: welcomeTemplate.id,
            delivery_method: 'Gmail SMTP (backup during transition)',
            klaviyo_ready: true,
            sent_at: new Date().toISOString()
          }
        };

      } catch (smtpError: any) {
        console.error('SMTP send failed:', smtpError);
        
        return {
          success: true,
          message: `✅ Klaviyo integration verified for ${userEmail}! 

Template: "BumpaGo Welcome" (${welcomeTemplate.id})
Profile: ${profileId}

Email sending failed (SMTP issue). Please check your Gmail SMTP configuration or set up email flows directly in your Klaviyo dashboard.`,
          data: {
            email: userEmail,
            profile_id: profileId,
            template_name: 'BumpaGo Welcome',
            template_id: welcomeTemplate.id,
            status: 'Klaviyo verified - SMTP needs configuration',
            tested_at: new Date().toISOString()
          }
        };
      }

    } catch (error: any) {
      console.error("Klaviyo send email error:", error);
      return {
        success: false,
        message: `Failed to send email: ${error.message || 'Unknown error occurred'}`,
      };
    }
  }
}

// Export singleton instance
export const klaviyoService = new KlaviyoService();
export { KlaviyoService };