import Shopify from 'shopify-api-node';
import { ShopifyProduct, ShopifyCollection, ShopifyCustomer } from '@shared/schema';

interface ShopifyConfig {
  shopName: string;
  accessToken: string;
}

export class ShopifyService {
  private shopify: Shopify;
  
  constructor(config: ShopifyConfig) {
    // Ensure shop name is in the correct format
    const shopName = config.shopName.includes('.myshopify.com') 
      ? config.shopName 
      : `${config.shopName}.myshopify.com`;
    
    this.shopify = new Shopify({
      shopName: shopName,
      accessToken: config.accessToken,
      apiVersion: '2023-10',
      autoLimit: true,
      timeout: 30000
    });
  }

  // Customer Operations
  async createCustomer(customerData: {
    email: string;
    firstName?: string;
    lastName?: string;
    acceptsMarketing?: boolean;
    hasValidatedEmail?: boolean;
    tags?: string;
  }): Promise<ShopifyCustomer | null> {
    try {
      console.log('Creating Shopify customer:', customerData.email);
      
      const customer = await this.shopify.customer.create({
        email: customerData.email,
        first_name: customerData.firstName || '',
        last_name: customerData.lastName || '',
        email_marketing_consent: customerData.acceptsMarketing !== false ? {
          state: 'subscribed',
          opt_in_level: 'single_opt_in',
          consent_updated_at: new Date().toISOString()
        } : {
          state: 'not_subscribed',
          opt_in_level: 'single_opt_in',
          consent_updated_at: new Date().toISOString()
        },
        tags: customerData.tags || 'BumpaGo User',
        verified_email: customerData.hasValidatedEmail !== false // Default to true for existing users, false only if explicitly set
      });
      


      return {
        id: customer.id.toString(),
        email: customer.email,
        firstName: customer.first_name || undefined,
        lastName: customer.last_name || undefined,
        phone: customer.phone || undefined,
        acceptsMarketing: customer.email_marketing_consent ? customer.email_marketing_consent.state === 'subscribed' : false,
        createdAt: customer.created_at,
        updatedAt: customer.updated_at,
        tags: customer.tags || ''
      };
    } catch (error: any) {
      console.error('Error creating Shopify customer:', error.message);
      
      // If customer already exists, return null (don't overwrite)
      if (error.message.includes('email has already been taken') || 
          error.statusCode === 422) {
        console.log('Customer already exists in Shopify, skipping creation');
        return null;
      }
      
      throw error;
    }
  }

  async getCustomerByEmail(email: string): Promise<ShopifyCustomer | null> {
    try {
      const customers = await this.shopify.customer.search({ 
        query: `email:${email}`,
        limit: 1 
      });
      
      if (customers.length === 0) {
        return null;
      }
      
      const customer = customers[0];
      return {
        id: customer.id.toString(),
        email: customer.email,
        firstName: customer.first_name || undefined,
        lastName: customer.last_name || undefined,
        phone: customer.phone || undefined,
        acceptsMarketing: customer.email_marketing_consent ? customer.email_marketing_consent.state === 'subscribed' : false,
        createdAt: customer.created_at,
        updatedAt: customer.updated_at,
        tags: customer.tags || ''
      };
    } catch (error: any) {
      console.error('Error fetching customer by email:', error.message);
      return null;
    }
  }

  async updateCustomerTags(customerId: string, tags: string[]): Promise<ShopifyCustomer | null> {
    try {
      console.log('Updating customer tags for ID:', customerId);
      console.log('New tags:', tags);
      
      const customer = await this.shopify.customer.update(parseInt(customerId), {
        tags: tags.join(', ')
      });
      
      console.log('Successfully updated customer tags');
      
      return {
        id: customer.id.toString(),
        email: customer.email,
        firstName: customer.first_name || undefined,
        lastName: customer.last_name || undefined,
        phone: customer.phone || undefined,
        acceptsMarketing: customer.email_marketing_consent ? customer.email_marketing_consent.state === 'subscribed' : false,
        createdAt: customer.created_at,
        updatedAt: customer.updated_at,
        tags: customer.tags || ''
      };
    } catch (error: any) {
      console.error('Error updating customer tags:', error.message);
      return null;
    }
  }

  async addTagToCustomer(email: string, newTag: string): Promise<{ success: boolean; customer?: ShopifyCustomer; error?: string }> {
    try {
      // First get the customer
      const existingCustomer = await this.getCustomerByEmail(email);
      if (!existingCustomer) {
        return { success: false, error: 'Customer not found in Shopify' };
      }

      // Parse existing tags and add new one if not already present
      const currentTags = existingCustomer.tags ? existingCustomer.tags.split(',').map(tag => tag.trim()) : [];
      const tagSet = new Set([...currentTags, newTag]);
      const updatedTags = Array.from(tagSet); // Remove duplicates

      // Update customer with new tags
      const updatedCustomer = await this.updateCustomerTags(existingCustomer.id, updatedTags);
      
      if (updatedCustomer) {
        return { success: true, customer: updatedCustomer };
      } else {
        return { success: false, error: 'Failed to update customer tags' };
      }
    } catch (error: any) {
      console.error('Error adding tag to customer:', error.message);
      return { success: false, error: error.message };
    }
  }

  async checkUsersWithoutTag(users: Array<{id: number; email: string; firstName?: string; lastName?: string}>, targetTag: string): Promise<{
    total: number;
    withoutTag: number;
    withTag: number;
    usersWithoutTag: Array<{id: number; email: string; firstName?: string; lastName?: string; shopifyCustomer?: ShopifyCustomer}>;
    usersWithTag: Array<{id: number; email: string; firstName?: string; lastName?: string; shopifyCustomer: ShopifyCustomer}>;
  }> {
    try {
      console.log(`Checking ${users.length} users for tag: ${targetTag}`);
      
      const usersWithoutTag = [];
      const usersWithTag = [];
      
      // Check each user for the specific tag
      for (const user of users) {
        try {
          const shopifyCustomer = await this.getCustomerByEmail(user.email);
          
          if (shopifyCustomer) {
            const customerTags = shopifyCustomer.tags ? shopifyCustomer.tags.split(',').map(tag => tag.trim()) : [];
            const hasTargetTag = customerTags.includes(targetTag);
            
            if (hasTargetTag) {
              usersWithTag.push({
                ...user,
                shopifyCustomer
              });
            } else {
              usersWithoutTag.push({
                ...user,
                shopifyCustomer
              });
            }
          } else {
            // User doesn't exist in Shopify at all, so they definitely don't have the tag
            usersWithoutTag.push({
              ...user,
              shopifyCustomer: undefined
            });
          }
        } catch (error) {
          console.error(`Error checking user ${user.email}:`, error);
          // If there's an error checking this user, assume they don't have the tag
          usersWithoutTag.push({
            ...user,
            shopifyCustomer: undefined
          });
        }
      }
      
      console.log(`Tag check results: ${usersWithTag.length} with tag, ${usersWithoutTag.length} without tag`);
      
      return {
        total: users.length,
        withoutTag: usersWithoutTag.length,
        withTag: usersWithTag.length,
        usersWithoutTag,
        usersWithTag
      };
    } catch (error: any) {
      console.error('Error checking users for tag:', error.message);
      throw error;
    }
  }

  async syncUserToShopify(userData: {
    email: string;
    firstName?: string;
    lastName?: string;
    acceptsMarketing?: boolean;
    hasValidatedEmail?: boolean;
  }): Promise<{ success: boolean; customer?: ShopifyCustomer; existed?: boolean }> {
    try {
      // First check if customer already exists
      const existingCustomer = await this.getCustomerByEmail(userData.email);
      if (existingCustomer) {
        console.log('Customer already exists in Shopify:', userData.email);
        return { success: true, customer: existingCustomer, existed: true };
      }

      // Create new customer
      const newCustomer = await this.createCustomer({
        email: userData.email,
        firstName: userData.firstName,
        lastName: userData.lastName,
        acceptsMarketing: userData.acceptsMarketing !== undefined ? userData.acceptsMarketing : true,
        hasValidatedEmail: userData.hasValidatedEmail,
        tags: 'BumpaGo User'
      });

      if (newCustomer) {
        console.log('Successfully created customer in Shopify:', userData.email);
        return { success: true, customer: newCustomer, existed: false };
      } else {
        return { success: false };
      }
    } catch (error: any) {
      console.error('Error syncing user to Shopify:', error.message);
      return { success: false };
    }
  }

  // Collection Operations
  async getAllCollections(): Promise<ShopifyCollection[]> {
    try {
      console.log('Fetching all Shopify collections...');
      
      // Fetch both custom and smart collections
      const [customCollections, smartCollections] = await Promise.all([
        this.shopify.customCollection.list({ limit: 250 }),
        this.shopify.smartCollection.list({ limit: 250 })
      ]);

      const allCollections = [...customCollections, ...smartCollections];
      
      return allCollections.map(collection => ({
        id: collection.id.toString(),
        title: collection.title,
        handle: collection.handle,
        description: collection.body_html || undefined,
        productsCount: collection.products_count || 0,
        products: [], // Products will be loaded separately when needed
        image: collection.image ? {
          src: collection.image.src,
          alt: collection.image.alt || undefined
        } : undefined
      }));
    } catch (error: any) {
      console.error('Error fetching collections:', error.message);
      throw error;
    }
  }

  async getCollectionProducts(collectionId: string, limit: number = 20): Promise<ShopifyProduct[]> {
    try {
      console.log(`Fetching products for collection ${collectionId}...`);
      
      // Get collection products
      const collectionProducts = await this.shopify.collect.list({
        collection_id: parseInt(collectionId),
        limit: limit
      });

      const productIds = collectionProducts.map(cp => cp.product_id);
      
      if (productIds.length === 0) {
        return [];
      }

      // Fetch product details
      const products = await Promise.all(
        productIds.map(async (productId) => {
          try {
            return await this.shopify.product.get(productId);
          } catch (error) {
            console.error(`Error fetching product ${productId}:`, error);
            return null;
          }
        })
      );

      return products
        .filter(product => product !== null)
        .map(product => ({
          id: product.id.toString(),
          title: product.title,
          handle: product.handle,
          description: product.body_html || undefined,
          vendor: product.vendor || undefined,
          productType: product.product_type || undefined,
          tags: product.tags ? product.tags.split(',').map(tag => tag.trim()) : [],
          images: product.images.map(image => ({
            id: image.id.toString(),
            src: image.src,
            alt: image.alt || undefined
          })),
          variants: product.variants.map(variant => ({
            id: variant.id.toString(),
            title: variant.title,
            price: variant.price,
            availableForSale: variant.available,
            inventoryQuantity: variant.inventory_quantity || undefined,
            sku: variant.sku || undefined
          })),
          status: product.status,
          createdAt: product.created_at,
          updatedAt: product.updated_at
        }));
    } catch (error: any) {
      console.error('Error fetching collection products:', error.message);
      throw error;
    }
  }

  // Batch sync operations with improved reliability
  async syncAllUsers(
    users: Array<{ email: string; firstName?: string; lastName?: string; acceptsMarketing?: boolean; hasValidatedEmail?: boolean }>,
    onProgress?: (progress: { processed: number; total: number; created: number; existed: number; failed: number; currentEmail?: string }) => void
  ): Promise<{
    total: number;
    created: number;
    existed: number;
    failed: number;
    results: Array<{ email: string; success: boolean; existed?: boolean; error?: string }>
  }> {
    console.log(`Starting reliable sequential sync of ${users.length} users to Shopify...`);
    
    const results: Array<{ email: string; success: boolean; existed?: boolean; error?: string }> = [];
    let created = 0;
    let existed = 0;
    let failed = 0;

    // Process users sequentially for maximum reliability
    for (let i = 0; i < users.length; i++) {
      const user = users[i];
      
      try {
        console.log(`Syncing user ${i + 1}/${users.length}: ${user.email}`);
        
        // Report progress to caller
        if (onProgress) {
          onProgress({
            processed: i,
            total: users.length,
            created,
            existed,
            failed,
            currentEmail: user.email
          });
        }
        
        const result = await this.syncUserToShopify(user);
        
        if (result.success) {
          if (result.existed) {
            existed++;
          } else {
            created++;
          }
          results.push({ email: user.email, success: true, existed: result.existed });
          console.log(`✓ User ${user.email}: ${result.existed ? 'existed' : 'created'}`);
        } else {
          failed++;
          results.push({ email: user.email, success: false, error: 'Unknown error' });
          console.log(`✗ User ${user.email}: sync failed`);
        }
      } catch (error: any) {
        failed++;
        results.push({ email: user.email, success: false, error: error.message });
        console.log(`✗ User ${user.email}: error - ${error.message}`);
      }

      // Small delay between each user to prevent overwhelming the API and maintain responsiveness
      await new Promise(resolve => setTimeout(resolve, 200));
    }

    // Final progress update
    if (onProgress) {
      onProgress({
        processed: users.length,
        total: users.length,
        created,
        existed,
        failed
      });
    }

    console.log(`Sequential sync completed: ${created} created, ${existed} existed, ${failed} failed`);
    
    return {
      total: users.length,
      created,
      existed,
      failed,
      results
    };
  }

  // Blog Operations
  async getBlogPosts(limit: number = 3): Promise<Array<{
    id: string;
    title: string;
    handle: string;
    summary: string;
    content: string;
    featuredImage?: string;
    publishedAt: string;
    updatedAt: string;
    url: string;
  }>> {
    try {
      console.log('Fetching blog posts from Shopify...');
      
      // First, get all blogs
      const blogs = await this.shopify.blog.list();
      console.log(`Found ${blogs.length} blogs in Shopify`);
      
      if (blogs.length === 0) {
        return [];
      }
      
      // Get articles from the first blog (or you could target a specific blog)
      const blog = blogs[0];
      console.log(`Getting articles from blog: ${blog.title} (ID: ${blog.id})`);
      
      const articles = await this.shopify.article.list(blog.id, { 
        limit: limit,
        published_status: 'published'
      });
      
      console.log(`Found ${articles.length} published articles`);
      
      return articles.map(article => ({
        id: article.id.toString(),
        title: article.title,
        handle: article.handle,
        summary: (article as any).summary || '',
        content: (article as any).content || '',
        featuredImage: (article as any).image?.src || undefined,
        publishedAt: article.published_at,
        updatedAt: article.updated_at,
        url: `https://${this.shopify.options?.shopName || process.env.SHOPIFY_SHOP_NAME}/blogs/${blog.handle}/${article.handle}`
      }));
      
    } catch (error: any) {
      console.error('Error fetching blog posts from Shopify:', error.message);
      throw error;
    }
  }

  // Discount Code Operations
  async getAllDiscountCodes() {
    try {
      console.log('Fetching all discount codes from Shopify');
      
      // First get price rules (the main discount objects)
      const priceRules = await this.shopify.priceRule.list({
        limit: 250 // Max allowed by Shopify
      });
      
      const discountCodes = [];
      
      // For each price rule, get its associated discount codes
      for (const priceRule of priceRules) {
        try {
          const codes = await this.shopify.discountCode.list(priceRule.id, { limit: 250 });
          
          // Combine price rule data with discount code data
          for (const code of codes) {
            discountCodes.push({
              id: priceRule.id.toString(),
              code: code.code,
              title: priceRule.title,
              value: priceRule.value,
              value_type: priceRule.value_type,
              target_type: priceRule.target_type,
              target_selection: priceRule.target_selection,
              allocation_method: priceRule.allocation_method,
              usage_limit: priceRule.usage_limit,
              once_per_customer: priceRule.once_per_customer,
              prerequisite_amount: priceRule.prerequisite_subtotal_range ? 
                priceRule.prerequisite_subtotal_range.greater_than_or_equal_to : null,
              starts_at: priceRule.starts_at,
              ends_at: priceRule.ends_at,
              created_at: priceRule.created_at,
              updated_at: priceRule.updated_at,
              status: new Date() >= new Date(priceRule.starts_at || 0) && 
                     (priceRule.ends_at ? new Date() <= new Date(priceRule.ends_at) : true) ? 'active' : 'inactive'
            });
          }
        } catch (codeError: any) {
          console.error(`Error fetching codes for price rule ${priceRule.id}:`, codeError.message);
        }
      }
      
      console.log(`Successfully fetched ${discountCodes.length} discount codes`);
      return discountCodes;
      
    } catch (error: any) {
      console.error('Error fetching discount codes from Shopify:', error.message);
      throw error;
    }
  }

  async createDiscountCode(discountData: {
    title: string;
    code: string;
    value: number;
    valueType: 'percentage' | 'fixed_amount';
    usageLimit?: number | null;
    startsAt?: string | null;
    endsAt?: string | null;
    minimumAmount?: number | null;
    oncePerCustomer?: boolean;
    specificUserId?: string | null;
  }) {
    try {
      console.log('Creating discount code in Shopify:', discountData.code);
      console.log('Discount data received:', JSON.stringify(discountData, null, 2));
      
      // Create the price rule first
      const priceRuleData: any = {
        title: discountData.title,
        target_type: 'line_item',
        target_selection: 'all',
        allocation_method: 'across',
        value_type: discountData.valueType,
        value: discountData.valueType === 'percentage' ? 
          `-${discountData.value}` : `-${discountData.value}`,
        customer_selection: 'all',
        once_per_customer: discountData.oncePerCustomer ?? true
      };

      // If a specific user is selected, find or create their Shopify customer and restrict the discount
      if (discountData.specificUserId) {
        try {
          const storage = require('../storage').getInstance();
          const user = await storage.getUser(parseInt(discountData.specificUserId));
          
          if (user && user.email) {
            console.log(`Setting up customer-specific discount for user: ${user.email}`);
            
            // Search for the customer in Shopify by email
            let customers = await this.shopify.customer.search({ query: `email:${user.email}` });
            let customerId;
            
            if (customers && customers.length > 0) {
              customerId = customers[0].id;
              console.log(`Found existing Shopify customer ID: ${customerId} for user: ${user.email}`);
            } else {
              console.log(`Creating new Shopify customer for email: ${user.email}`);
              
              // Create a new customer in Shopify
              const newCustomer = await this.shopify.customer.create({
                email: user.email,
                first_name: user.firstName || '',
                last_name: user.lastName || '',
                verified_email: false,
                accepts_marketing: false
              });
              
              customerId = newCustomer.id;
              console.log(`Created new Shopify customer ID: ${customerId} for user: ${user.email}`);
            }
            
            if (customerId) {
              // Restrict discount to this specific customer
              priceRuleData.customer_selection = 'prerequisite';
              priceRuleData.prerequisite_customer_ids = [customerId];
              console.log(`Restricting discount to customer ID: ${customerId}`);
            }
          }
        } catch (userError: any) {
          console.warn('Error setting up customer-specific discount:', userError.message);
          // Continue creating the discount without customer restriction
        }
      }

      // Add optional fields
      if (discountData.usageLimit) {
        priceRuleData.usage_limit = discountData.usageLimit;
      }

      // starts_at is required by Shopify, default to current time if not provided
      priceRuleData.starts_at = discountData.startsAt || new Date().toISOString();

      if (discountData.endsAt) {
        priceRuleData.ends_at = discountData.endsAt;
      }

      if (discountData.minimumAmount) {
        priceRuleData.prerequisite_subtotal_range = {
          greater_than_or_equal_to: discountData.minimumAmount
        };
      }

      console.log('Creating price rule with data:', JSON.stringify(priceRuleData, null, 2));
      const priceRule = await this.shopify.priceRule.create(priceRuleData);
      
      // Now create the discount code for this price rule
      const discountCode = await this.shopify.discountCode.create(priceRule.id, {
        code: discountData.code
      });
      
      console.log('Successfully created discount code:', discountData.code);
      
      return {
        id: priceRule.id.toString(),
        code: discountCode.code,
        title: priceRule.title,
        value: priceRule.value,
        value_type: priceRule.value_type,
        usage_limit: priceRule.usage_limit,
        once_per_customer: priceRule.once_per_customer,
        starts_at: priceRule.starts_at,
        ends_at: priceRule.ends_at,
        created_at: priceRule.created_at,
        status: 'active'
      };
      
    } catch (error: any) {
      console.error('Error creating discount code in Shopify:', error.message);
      console.error('Error details:', error.response?.body || error);
      
      // If it's a validation error, provide more specific details
      if (error.statusCode === 422) {
        const errorBody = error.response?.body;
        if (errorBody && errorBody.errors) {
          throw new Error(`Shopify validation error: ${JSON.stringify(errorBody.errors)}`);
        } else {
          throw new Error(`Shopify validation error: ${error.message}`);
        }
      }
      
      throw error;
    }
  }

  async updateDiscountCode(priceRuleId: string, updates: any) {
    try {
      console.log('Updating discount code in Shopify:', priceRuleId);
      
      const updatedPriceRule = await this.shopify.priceRule.update(parseInt(priceRuleId), updates);
      
      console.log('Successfully updated discount code:', priceRuleId);
      return updatedPriceRule;
      
    } catch (error: any) {
      console.error('Error updating discount code in Shopify:', error.message);
      throw error;
    }
  }

  async deleteDiscountCode(priceRuleId: string) {
    try {
      console.log('Deleting discount code from Shopify:', priceRuleId);
      
      const priceRuleIdNum = parseInt(priceRuleId);
      
      // First get all discount codes for this price rule and delete them
      const codes = await this.shopify.discountCode.list(priceRuleIdNum);
      for (const code of codes) {
        await this.shopify.discountCode.delete(priceRuleIdNum, code.id);
      }
      
      // Then delete the price rule itself
      await this.shopify.priceRule.delete(priceRuleIdNum);
      
      console.log('Successfully deleted discount code:', priceRuleId);
      
    } catch (error: any) {
      console.error('Error deleting discount code from Shopify:', error.message);
      throw error;
    }
  }
}

// Singleton instance
let shopifyServiceInstance: ShopifyService | null = null;

export function getShopifyService(): ShopifyService {
  if (!shopifyServiceInstance) {
    const shopName = process.env.SHOPIFY_SHOP_NAME;
    const accessToken = process.env.SHOPIFY_ACCESS_TOKEN;
    
    console.log('Shopify Environment Variables:');
    console.log('SHOPIFY_SHOP_NAME:', shopName ? 'SET' : 'MISSING');
    console.log('SHOPIFY_ACCESS_TOKEN:', accessToken ? 'SET' : 'MISSING');
    
    if (!shopName || !accessToken) {
      throw new Error('Shopify credentials not configured. Please set SHOPIFY_SHOP_NAME and SHOPIFY_ACCESS_TOKEN environment variables.');
    }
    
    console.log('Creating Shopify service with shop name:', shopName);
    
    try {
      shopifyServiceInstance = new ShopifyService({
        shopName,
        accessToken
      });
      console.log('Shopify service created successfully');
    } catch (error) {
      console.error('Error creating Shopify service:', error);
      throw error;
    }
  }
  
  return shopifyServiceInstance;
}