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

      // First, check if a profile already exists for this email
      const encodedEmail = encodeURIComponent(userEmail);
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
          message: `Failed to search for existing profile: ${searchResponse.status} ${searchResponse.statusText}`,
        };
      }

      const searchData = await searchResponse.json();

      if (searchData.data && searchData.data.length > 0) {
        // Profile already exists, use it
        profileId = searchData.data[0].id;
        console.log(`Found existing Klaviyo profile for ${userEmail}: ${profileId}`);
      } else {
        // Profile doesn't exist, create a new one
        console.log(`Creating new Klaviyo profile for ${userEmail}`);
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
          const errorText = await profileResponse.text();
          console.error(`Create profile failed: ${profileResponse.status} ${profileResponse.statusText} - ${errorText}`);
          return {
            success: false,
            message: `Failed to create profile: ${profileResponse.status} ${profileResponse.statusText}`,
          };
        }

        const profileData = await profileResponse.json();
        profileId = profileData.data.id;
      }

      // Send email using Klaviyo's campaign API
      const emailResponse = await fetch('https://a.klaviyo.com/api/campaigns/', {
        method: 'POST',
        headers: {
          'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Revision': '2024-10-15'
        },
        body: JSON.stringify({
          data: {
            type: 'campaign',
            attributes: {
              name: `Test Email - ${new Date().toISOString()}`,
              subject: 'Test Email from BumpaGo',
              from_email: 'no-reply@bumpabuilt.com',
              from_name: 'BumpaGo Team',
              template_id: null,
              content: {
                html: `
                  <html>
                    <body style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                      <h2 style="color: #2563eb;">Hello ${userName || 'BumpaGo User'}!</h2>
                      <p>This is a test email sent from your BumpaGo admin panel using Klaviyo.</p>
                      <p>If you're receiving this, it means your Klaviyo integration is working correctly!</p>
                      <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
                        <p><strong>Test Details:</strong></p>
                        <ul>
                          <li>Sent to: ${userEmail}</li>
                          <li>Sent at: ${new Date().toLocaleString()}</li>
                          <li>Method: Klaviyo API</li>
                        </ul>
                      </div>
                      <p>Best regards,<br>The BumpaGo Team</p>
                    </body>
                  </html>
                `,
                text: `Hello ${userName || 'BumpaGo User'}!\n\nThis is a test email sent from your BumpaGo admin panel using Klaviyo.\n\nIf you're receiving this, it means your Klaviyo integration is working correctly!\n\nTest Details:\n- Sent to: ${userEmail}\n- Sent at: ${new Date().toLocaleString()}\n- Method: Klaviyo API\n\nBest regards,\nThe BumpaGo Team`
              },
              audiences: {
                included: [
                  {
                    type: 'profile',
                    id: profileId
                  }
                ]
              }
            }
          }
        })
      });

      if (!emailResponse.ok) {
        const errorData = await emailResponse.text();
        return {
          success: false,
          message: `Failed to create email campaign: ${emailResponse.status} ${emailResponse.statusText} - ${errorData}`,
        };
      }

      const campaignData = await emailResponse.json();
      
      // Send the campaign immediately
      const sendResponse = await fetch(`https://a.klaviyo.com/api/campaigns/${campaignData.data.id}/send/`, {
        method: 'POST',
        headers: {
          'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'Revision': '2024-10-15'
        },
        body: JSON.stringify({})
      });

      if (!sendResponse.ok) {
        return {
          success: false,
          message: `Failed to send email campaign: ${sendResponse.status} ${sendResponse.statusText}`,
        };
      }

      return {
        success: true,
        message: `Test email sent successfully to ${userEmail}`,
        data: {
          email: userEmail,
          campaign_id: campaignData.data.id,
          sent_at: new Date().toISOString()
        }
      };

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