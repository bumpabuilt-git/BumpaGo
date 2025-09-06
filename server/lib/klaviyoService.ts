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
}

// Export singleton instance
export const klaviyoService = new KlaviyoService();
export { KlaviyoService };