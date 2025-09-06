import { KlaviyoApi } from 'klaviyo-api';

interface KlaviyoTestResult {
  success: boolean;
  message: string;
  data?: any;
}

class KlaviyoService {
  private client: KlaviyoApi | null = null;

  constructor() {
    this.initializeClient();
  }

  private initializeClient() {
    const apiKey = process.env.KLAVIYO_API_KEY;
    if (!apiKey) {
      console.warn("KLAVIYO_API_KEY environment variable not set");
      return;
    }

    try {
      this.client = new KlaviyoApi({
        apiKey: apiKey,
      });
      console.log("Klaviyo client initialized successfully");
    } catch (error) {
      console.error("Failed to initialize Klaviyo client:", error);
    }
  }

  async testConnection(): Promise<KlaviyoTestResult> {
    if (!this.client) {
      return {
        success: false,
        message: "Klaviyo API key is not configured. Please add your KLAVIYO_API_KEY to environment secrets.",
      };
    }

    try {
      // Test the connection by fetching account information
      const accountsApi = this.client.AccountsApi;
      const response = await accountsApi.getAccounts();
      
      if (response && response.body && response.body.data && response.body.data.length > 0) {
        const accountData = response.body.data[0].attributes;
        
        return {
          success: true,
          message: "Successfully connected to Klaviyo API",
          data: {
            account_name: accountData?.contact_information?.organization_name || accountData?.organization_name || "Not specified",
            account_id: response.body.data[0].id,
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
      if (error.status === 401 || error.statusCode === 401) {
        return {
          success: false,
          message: "Invalid API key. Please check your Klaviyo API key and ensure it has the correct permissions.",
        };
      } else if (error.status === 403 || error.statusCode === 403) {
        return {
          success: false,
          message: "Access forbidden. Please ensure your API key has the necessary permissions to read account information.",
        };
      } else if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        return {
          success: false,
          message: "Network error. Please check your internet connection and try again.",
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
    return this.client !== null;
  }

  // Method to get client instance (for future use)
  getClient(): KlaviyoApi | null {
    return this.client;
  }
}

// Export singleton instance
export const klaviyoService = new KlaviyoService();
export { KlaviyoService };