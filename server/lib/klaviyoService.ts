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

      // For now, just return success since we confirmed the profile exists
      // In the future, you can set up proper email templates/flows in Klaviyo dashboard
      console.log(`Profile management working correctly for ${userEmail}. Profile ID: ${profileId}`);
      
      return {
        success: true,
        message: `Klaviyo integration test completed successfully! Profile found for ${userEmail}. To send actual emails, please set up email templates/flows in your Klaviyo dashboard.`,
        data: {
          email: userEmail,
          profile_id: profileId,
          integration_status: 'Profile management working',
          next_steps: 'Set up email templates in Klaviyo dashboard for actual email sending',
          tested_at: new Date().toISOString()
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