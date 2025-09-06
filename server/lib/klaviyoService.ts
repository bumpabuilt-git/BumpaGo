interface KlaviyoTestResult {
  success: boolean;
  message: string;
  data?: any;
}

interface PlatformStats {
  items_collected: number;
  total_collectors: number;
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

  // Helper function to sanitize property names (lowercase, remove special characters)
  private sanitizePropertyName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
  }

  // Update profile properties in Klaviyo
  async updateProfileProperties(email: string, properties: Record<string, any>): Promise<{success: boolean, error?: string}> {
    if (!this.apiKey) {
      return {
        success: false,
        error: 'Klaviyo API key not configured'
      };
    }

    try {
      console.log('Updating Klaviyo profile properties for:', email, 'Properties:', properties);
      console.log('About to send PATCH payload:', JSON.stringify({
        data: {
          type: 'profile',
          attributes: {
            properties: properties
          }
        }
      }, null, 2));
      
      // Step 1: Find the profile by email to get the profile ID
      const searchResponse = await fetch(`https://a.klaviyo.com/api/profiles/?filter=equals(email,"${email}")`, {
        method: 'GET',
        headers: {
          'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
          'Accept': 'application/json',
          'revision': '2024-10-15'
        }
      });

      if (!searchResponse.ok) {
        const errorText = await searchResponse.text();
        console.error('Failed to search for profile:', searchResponse.status, errorText);
        return {
          success: false,
          error: `Profile search failed: ${searchResponse.status} - ${errorText}`
        };
      }

      const searchResult = await searchResponse.json();
      
      if (!searchResult.data || searchResult.data.length === 0) {
        console.error('Profile not found for email:', email);
        return {
          success: false,
          error: 'Profile not found for email'
        };
      }

      const profileId = searchResult.data[0].id;
      console.log('Found profile ID:', profileId);

      // Step 2: Update the profile with custom properties using PATCH
      const updatePayload = {
        data: {
          type: 'profile',
          id: profileId,
          attributes: {
            properties: properties
          }
        }
      };

      const updateResponse = await fetch(`https://a.klaviyo.com/api/profiles/${profileId}/`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'revision': '2024-10-15'
        },
        body: JSON.stringify(updatePayload)
      });

      if (updateResponse.ok) {
        const updateResult = await updateResponse.json();
        console.log('Klaviyo profile properties updated successfully for:', email);
        console.log('Update response:', JSON.stringify(updateResult, null, 2));
        
        // Log the properties that were actually set
        const updatedProperties = updateResult.data?.attributes?.properties;
        if (updatedProperties) {
          console.log('Properties now set in Klaviyo:', updatedProperties);
        }
        
        return { success: true };
      } else {
        const errorText = await updateResponse.text();
        console.error('Failed to update Klaviyo profile properties:', updateResponse.status, errorText);
        return {
          success: false,
          error: `Update failed: ${updateResponse.status} - ${errorText}`
        };
      }
    } catch (error) {
      console.error('Error updating Klaviyo profile properties:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  // Helper method to get platform statistics using the same logic as the partners page
  private async getPlatformStats(): Promise<PlatformStats> {
    try {
      // Use the same storage method that the partners page uses
      const { storage } = await import('../storage');
      const stats = await storage.getPlatformStats();
      
      console.log(`Platform stats: ${stats.totalCollections} items collected by ${stats.totalProfiles} collectors`);
      
      return {
        items_collected: stats.totalCollections,
        total_collectors: stats.totalProfiles
      };
    } catch (error) {
      console.error('Error getting platform stats:', error);
      // Return fallback values if there's an error
      return {
        items_collected: 0,
        total_collectors: 0
      };
    }
  }

  // Create a profile in Klaviyo
  async createProfile(email: string, externalId: string): Promise<{success: boolean, profileId?: string, error?: string}> {
    if (!this.apiKey) {
      return {
        success: false,
        error: 'Klaviyo API key not configured'
      };
    }

    try {
      console.log('Creating Klaviyo profile for:', email, 'with external_id:', externalId);
      
      const profilePayload = {
        data: {
          type: 'profile',
          attributes: {
            email: email,
            external_id: externalId,
            subscriptions: {
              email: {
                marketing: {
                  consent: 'SUBSCRIBED'
                }
              }
            }
          }
        }
      };

      const response = await fetch('https://a.klaviyo.com/api/profiles/', {
        method: 'POST',
        headers: {
          'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'revision': '2024-10-15'
        },
        body: JSON.stringify(profilePayload)
      });

      if (response.ok) {
        const result = await response.json();
        console.log('Klaviyo profile created successfully:', result.data?.id);
        return {
          success: true,
          profileId: result.data?.id
        };
      } else {
        const errorText = await response.text();
        console.error('Failed to create Klaviyo profile:', response.status, errorText);
        return {
          success: false,
          error: `API Error: ${response.status} - ${errorText}`
        };
      }
    } catch (error) {
      console.error('Error creating Klaviyo profile:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  // Calculate and update collection properties for a user after they collect an item
  async updateCollectionProperties(email: string, collectedItem: any, hunt: any, profileId: number): Promise<{success: boolean, error?: string}> {
    try {
      const { storage } = await import('../storage');
      
      // Get all collections for this profile to calculate totals
      const userCollections = await storage.getCollectionsByProfile(profileId);
      
      // Get all profiles for this user to calculate total across all profiles
      const user = await storage.getUserByEmail(email);
      if (!user) {
        throw new Error(`User not found for email: ${email}`);
      }
      
      const allUserProfiles = await storage.getProfilesByUser(user.id);
      const allProfileIds = allUserProfiles.map((p: any) => p.id);
      
      // Get all collections across all user's profiles
      const allUserCollections = [];
      for (const pid of allProfileIds) {
        const collections = await storage.getCollectionsByProfile(pid);
        allUserCollections.push(...collections);
      }
      
      // Calculate unique items collected (not total collections)
      const uniqueItemIds = new Set();
      const huntUniqueItemIds = new Set();
      
      console.log('=== DEBUGGING UNIQUE ITEM CALCULATION ===');
      console.log('Total collections found:', allUserCollections.length);
      
      for (const collection of allUserCollections) {
        if (collection.itemId) {
          const item = await storage.getItem(collection.itemId);
          if (item) {
            console.log(`Processing collection - Item ID: ${collection.itemId}, Name: ${item.name}, Hunt: ${item.huntId}`);
            
            // Add to total unique items
            uniqueItemIds.add(collection.itemId);
            console.log(`Added to total unique items. Current total: ${uniqueItemIds.size}`);
            
            // Add to hunt-specific unique items if it belongs to this hunt
            if (item.huntId === hunt.id) {
              huntUniqueItemIds.add(collection.itemId);
              console.log(`Added to hunt-specific unique items. Current hunt total: ${huntUniqueItemIds.size}`);
            }
          } else {
            console.log(`Item not found for collection itemId: ${collection.itemId}`);
          }
        } else {
          console.log('Collection has no itemId:', collection);
        }
      }
      
      const totalItemsCollected = uniqueItemIds.size;
      const huntItemsCollectedCount = huntUniqueItemIds.size;
      
      console.log('=== FINAL CALCULATION RESULTS ===');
      console.log('Unique item IDs:', Array.from(uniqueItemIds));
      console.log('Hunt-specific unique item IDs:', Array.from(huntUniqueItemIds));
      console.log('Total unique items collected:', totalItemsCollected);
      console.log('Hunt-specific unique items collected:', huntItemsCollectedCount);
      
      // Sanitize names for properties
      const sanitizedHuntName = this.sanitizePropertyName(hunt.name);
      const sanitizedItemName = this.sanitizePropertyName(collectedItem.name);
      
      // Build properties object
      const properties = {
        // Total items collected across all hunts
        bumpago_items_collected: totalItemsCollected,
        
        // Hunt-level collection flag (true if they've collected any item from this hunt)
        [`bumpago_${sanitizedHuntName}_collection`]: true,
        
        // Total items collected in this specific hunt
        [`bumpago_${sanitizedHuntName}_items_collected`]: huntItemsCollectedCount,
        
        // Specific item collected (set to true)
        [`bumpago_${sanitizedHuntName}_${sanitizedItemName}`]: true,
        
        // Latest collection date
        bumpago_latest_collection: new Date().toISOString()
      };
      
      console.log('Calculated collection properties:', properties);
      
      // Update the profile properties
      return await this.updateProfileProperties(email, properties);
      
    } catch (error) {
      console.error('Error updating collection properties:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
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

      // Get platform statistics for custom properties
      const platformStats = await this.getPlatformStats();

      // Create Klaviyo event to trigger email automation flow
      console.log('Creating bumpago_welcome event in Klaviyo...');
      
      const eventPayload = {
        data: {
          type: 'event',
          attributes: {
            metric: {
              data: {
                type: 'metric',
                attributes: {
                  name: 'bumpago_welcome'
                }
              }
            },
            profile: {
              data: {
                type: 'profile',
                attributes: {
                  email: userEmail
                }
              }
            },
            properties: {
              source: 'bumpago',
              items_collected: platformStats.items_collected,
              total_collectors: platformStats.total_collectors,
            },
          }
        }
      };

      const eventResponse = await fetch('https://a.klaviyo.com/api/events', {
        method: 'POST',
        headers: {
          'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
          'Accept': 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
          'Revision': '2025-07-15'
        },
        body: JSON.stringify(eventPayload)
      });

      if (!eventResponse.ok) {
        const errorData = await eventResponse.text();
        console.error(`Klaviyo event creation failed: ${eventResponse.status} ${eventResponse.statusText} - ${errorData}`);
        
        return {
          success: false,
          message: `❌ Failed to create bumpago_welcome event for ${userEmail}. Error: ${eventResponse.status} ${eventResponse.statusText}`,
          data: {
            error: errorData,
            email: userEmail,
            profile_id: profileId,
            template_name: 'BumpaGo Welcome',
            template_id: welcomeTemplate.id,
            tested_at: new Date().toISOString()
          }
        };
      }

      // Handle successful event creation (202 status returns empty body)
      let eventData: any = null;
      const responseText = await eventResponse.text();
      
      if (responseText && responseText.trim()) {
        try {
          eventData = JSON.parse(responseText);
        } catch {
          eventData = { message: responseText };
        }
      }
      
      console.log(`Klaviyo bumpago_welcome event created successfully for ${userEmail}`);

      return {
        success: true,
        message: `🎉 bumpago_welcome event created successfully for ${userEmail}!

✅ Event sent to Klaviyo Events API
✅ Profile: ${profileId}
✅ Template ready: "BumpaGo Welcome" (${welcomeTemplate.id})
✅ Custom properties included:
   • items_collected: ${platformStats.items_collected}
   • total_collectors: ${platformStats.total_collectors}

The event will trigger your email automation flow in Klaviyo. Set up a flow triggered by the "bumpago_welcome" metric to send emails automatically.`,
        data: {
          email: userEmail,
          profile_id: profileId,
          template_name: 'BumpaGo Welcome',
          template_id: welcomeTemplate.id,
          event_id: eventData?.data?.id || 'created',
          metric_name: 'bumpago_welcome',
          delivery_method: 'Klaviyo Events API',
          items_collected: platformStats.items_collected,
          total_collectors: platformStats.total_collectors,
          created_at: new Date().toISOString()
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

  // Send collection completion event to Klaviyo
  async sendCollectionCompletionEvent(
    userEmail: string, 
    collectionName: string, 
    grandPrizeValue?: string, 
    collectionEndDate?: string
  ): Promise<KlaviyoTestResult> {
    if (!this.apiKey) {
      return {
        success: false,
        message: "Klaviyo API key is not configured.",
      };
    }

    try {
      let profileId: string;

      // Use Klaviyo's profile upsert (create or update) which handles existing profiles gracefully
      console.log(`Creating/updating Klaviyo profile for collection completion: ${userEmail}`);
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
              properties: {
                source: 'BumpaGo Collection Completion'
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

      // Create event properties
      const eventProperties: any = {
        source: 'bumpago',
        bumpago_collection_name: collectionName,
      };

      if (grandPrizeValue) {
        eventProperties.bumpago_grand_prize = grandPrizeValue;
      }

      if (collectionEndDate) {
        eventProperties.bumpago_collection_end = collectionEndDate;
      }

      // Create Klaviyo event for collection completion
      console.log('Creating bumpago_collection_complete event in Klaviyo...');
      
      const eventPayload = {
        data: {
          type: 'event',
          attributes: {
            metric: {
              data: {
                type: 'metric',
                attributes: {
                  name: 'bumpago_collection_complete'
                }
              }
            },
            profile: {
              data: {
                type: 'profile',
                attributes: {
                  email: userEmail
                }
              }
            },
            properties: eventProperties
          }
        }
      };

      const eventResponse = await fetch('https://a.klaviyo.com/api/events', {
        method: 'POST',
        headers: {
          'Authorization': `Klaviyo-API-Key ${this.apiKey}`,
          'Accept': 'application/vnd.api+json',
          'Content-Type': 'application/vnd.api+json',
          'Revision': '2025-07-15'
        },
        body: JSON.stringify(eventPayload)
      });

      if (!eventResponse.ok) {
        const errorData = await eventResponse.text();
        console.error(`Klaviyo event creation failed: ${eventResponse.status} ${eventResponse.statusText} - ${errorData}`);
        
        return {
          success: false,
          message: `❌ Failed to create bumpago_collection_complete event for ${userEmail}. Error: ${eventResponse.status} ${eventResponse.statusText}`,
          data: {
            error: errorData,
            email: userEmail,
            profile_id: profileId,
            tested_at: new Date().toISOString()
          }
        };
      }

      // Handle successful event creation (202 status returns empty body)
      let eventData: any = null;
      const responseText = await eventResponse.text();
      
      if (responseText && responseText.trim()) {
        try {
          eventData = JSON.parse(responseText);
        } catch {
          eventData = { message: responseText };
        }
      }
      
      console.log(`Klaviyo bumpago_collection_complete event created successfully for ${userEmail}`);

      return {
        success: true,
        message: `🎉 bumpago_collection_complete event created successfully for ${userEmail}!

✅ Event sent to Klaviyo Events API
✅ Profile: ${profileId}
✅ Collection: ${collectionName}
${grandPrizeValue ? `✅ Grand Prize: ${grandPrizeValue}` : ''}
${collectionEndDate ? `✅ Collection End Date: ${collectionEndDate}` : ''}

The event will trigger your collection completion email automation flow in Klaviyo.`,
        data: {
          email: userEmail,
          profile_id: profileId,
          event_id: eventData?.data?.id || 'created',
          metric_name: 'bumpago_collection_complete',
          delivery_method: 'Klaviyo Events API',
          collection_name: collectionName,
          grand_prize: grandPrizeValue,
          collection_end_date: collectionEndDate,
          created_at: new Date().toISOString()
        }
      };

    } catch (error: any) {
      console.error("Klaviyo collection completion event error:", error);
      return {
        success: false,
        message: `Failed to send collection completion event: ${error.message || 'Unknown error occurred'}`,
      };
    }
  }
}

// Export singleton instance
export const klaviyoService = new KlaviyoService();
export { KlaviyoService };