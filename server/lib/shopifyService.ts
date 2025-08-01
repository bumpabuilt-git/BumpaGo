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

  // Check API permissions
  async checkPermissions(): Promise<{ success: boolean; scopes?: string[]; error?: string }> {
    try {
      console.log('Checking Shopify API permissions...');
      const scopes = await this.shopify.accessScope.list();
      const scopeList = scopes.map(scope => scope.handle);
      console.log('Available Shopify API scopes:', scopeList);
      
      return {
        success: true,
        scopes: scopeList
      };
    } catch (error: any) {
      console.error('Error checking permissions:', error.message);
      return { 
        success: false, 
        error: error.message || 'Failed to check permissions' 
      };
    }
  }

  // Discount Code Operations
  async createDiscountCode(options: {
    code: string;
    customerEmail: string;
    discountPercentage: number;
    usageLimit?: number;
    expiresAt?: Date;
  }): Promise<{ success: boolean; discountCode?: any; error?: string }> {
    try {
      console.log(`Creating discount code ${options.code} for ${options.customerEmail}`);
      
      // First, ensure the customer exists in Shopify
      let customer = await this.getCustomerByEmail(options.customerEmail);
      if (!customer) {
        // Create the customer if they don't exist
        console.log(`Customer ${options.customerEmail} not found, creating...`);
        customer = await this.createCustomer({
          email: options.customerEmail,
          acceptsMarketing: true,
          tags: 'BumpaGo User'
        });
        
        if (!customer) {
          return { success: false, error: 'Failed to create customer in Shopify' };
        }
      }

      // Create price rule (discount)
      const priceRule = await this.shopify.priceRule.create({
        title: `BumpaGo Discount - ${options.code}`,
        target_type: 'line_item',
        target_selection: 'all',
        allocation_method: 'across',
        value_type: 'percentage',
        value: `-${options.discountPercentage}`, // Negative for discount
        customer_selection: 'prerequisite',
        prerequisite_customer_ids: [parseInt(customer.id)],
        usage_limit: options.usageLimit || 1,
        starts_at: new Date().toISOString(),
        ends_at: options.expiresAt?.toISOString() || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(), // 1 year from now if no expiry
        once_per_customer: true
      });

      // Create discount code for the price rule
      const discountCode = await this.shopify.discountCode.create(priceRule.id, {
        code: options.code,
        usage_count: 0
      });

      console.log(`Successfully created discount code: ${options.code}`);
      
      return {
        success: true,
        discountCode: {
          id: discountCode.id,
          code: discountCode.code,
          priceRuleId: priceRule.id,
          customerEmail: options.customerEmail,
          discountPercentage: options.discountPercentage,
          usageLimit: options.usageLimit || 1,
          expiresAt: options.expiresAt
        }
      };
    } catch (error: any) {
      console.error('Error creating discount code:', error.message);
      
      // Provide specific error message for permission issues
      if (error.message.includes('403') || error.message.includes('Forbidden')) {
        return { 
          success: false, 
          error: 'Insufficient permissions. The Shopify API access token needs "write_price_rules" permission to create discount codes. Please update your Shopify app permissions to include Price Rules (read/write) access.' 
        };
      }
      
      return { 
        success: false, 
        error: error.message || 'Failed to create discount code' 
      };
    }
  }

  // Get existing discount codes for BumpaGo users
  async getDiscountCodes(customerEmails: string[] = []): Promise<{ success: boolean; discounts?: any[]; error?: string }> {
    try {
      console.log('Fetching existing discount codes...');
      
      // Get all price rules that contain "BumpaGo" in the title
      const priceRules = await this.shopify.priceRule.list({ 
        limit: 250 // Get up to 250 discount rules
      });
      
      const bumpaGoRules = priceRules.filter(rule => 
        rule.title && rule.title.includes('BumpaGo Discount')
      );
      
      console.log(`Found ${bumpaGoRules.length} BumpaGo discount rules`);
      
      const discounts = [];
      
      for (const rule of bumpaGoRules) {
        try {
          // Get discount codes for this price rule
          const codes = await this.shopify.discountCode.list(rule.id);
          
          for (const code of codes) {
            // Get customer information if we have prerequisite customer IDs
            let customerEmail = null;
            if (rule.prerequisite_customer_ids && rule.prerequisite_customer_ids.length > 0) {
              try {
                const customer = await this.shopify.customer.get(rule.prerequisite_customer_ids[0]);
                customerEmail = customer.email;
              } catch (customerError) {
                console.warn(`Could not fetch customer for discount ${code.code}`);
              }
            }
            
            // Only include discounts for BumpaGo users if we have customer emails filter
            if (customerEmails.length === 0 || !customerEmail || customerEmails.includes(customerEmail)) {
              discounts.push({
                id: code.id,
                code: code.code,
                priceRuleId: rule.id,
                customerEmail: customerEmail,
                discountPercentage: Math.abs(parseFloat(rule.value || '0')), // Convert to positive percentage
                usageLimit: rule.usage_limit,
                usageCount: code.usage_count,
                createdAt: code.created_at,
                expiresAt: rule.ends_at,
                isActive: new Date(rule.ends_at) > new Date() && rule.usage_limit > code.usage_count
              });
            }
          }
        } catch (codeError: any) {
          console.warn(`Error fetching codes for rule ${rule.id}: ${codeError.message}`);
        }
      }
      
      console.log(`Found ${discounts.length} discount codes for BumpaGo users`);
      
      return {
        success: true,
        discounts: discounts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) // Sort by newest first
      };
    } catch (error: any) {
      console.error('Error fetching discount codes:', error.message);
      return { 
        success: false, 
        error: error.message || 'Failed to fetch discount codes' 
      };
    }
  }

  // Update existing discount code percentage
  async updateDiscountCode(options: {
    priceRuleId: string;
    newDiscountPercentage: number;
  }): Promise<{ success: boolean; discountCode?: any; error?: string }> {
    try {
      console.log(`Updating discount code percentage to ${options.newDiscountPercentage}% for price rule ${options.priceRuleId}`);
      
      // Get the current price rule
      const currentRule = await this.shopify.priceRule.get(parseInt(options.priceRuleId));
      
      // Update the price rule with new percentage
      const updatedRule = await this.shopify.priceRule.update(parseInt(options.priceRuleId), {
        value: `-${options.newDiscountPercentage}` // Negative for discount
      });
      
      console.log(`Successfully updated discount percentage to ${options.newDiscountPercentage}%`);
      
      return {
        success: true,
        discountCode: {
          priceRuleId: updatedRule.id,
          discountPercentage: options.newDiscountPercentage,
          title: updatedRule.title
        }
      };
    } catch (error: any) {
      console.error('Error updating discount code:', error.message);
      
      // Provide specific error message for permission issues
      if (error.message.includes('403') || error.message.includes('Forbidden')) {
        return { 
          success: false, 
          error: 'Insufficient permissions. The Shopify API access token needs "write_price_rules" permission to update discount codes.' 
        };
      }
      
      return { 
        success: false, 
        error: error.message || 'Failed to update discount code' 
      };
    }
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