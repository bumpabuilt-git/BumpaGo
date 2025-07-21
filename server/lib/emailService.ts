import nodemailer from 'nodemailer';
import type { Profile } from '@shared/schema';
import { formatEmailContent } from './emailTemplate';
import { adminDb } from './firestore';
import { generateUnsubscribeUrl, generatePreferenceUrl } from './tokenUtils';

// Create reusable transporter object using Microsoft 365 SMTP
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
  pool: true, // Use pooled connections for better performance
  maxConnections: 5, // Limit concurrent connections to avoid overwhelming SMTP server
  maxMessages: 100, // Allow up to 100 messages per connection
  rateLimit: 20, // Max 20 emails per second to respect provider limits
  tls: {
    rejectUnauthorized: false
  },
  requireTLS: true,
  logger: process.env.NODE_ENV === 'development', // Only log in development
  debug: process.env.NODE_ENV === 'development' // Only debug in development
});

// Helper function to get email template from Firestore database
async function getEmailTemplate(templateType: string): Promise<any> {
  try {
    const templatesSnapshot = await adminDb.collection('EmailTemplates')
      .where('templateKey', '==', templateType)
      .limit(1)
      .get();
    
    if (!templatesSnapshot.empty) {
      const template = templatesSnapshot.docs[0].data();
      return {
        content: template?.emailContent || '',
        title: template?.emailTitle || 'BumpaGo',
        preheader: template?.emailPreheader || 'Explore – Discover – Collect'
      };
    }
    
    throw new Error(`No template found with templateKey: ${templateType}`);
  } catch (error) {
    console.error(`Error fetching ${templateType} template from Firestore:`, error);
    throw error;
  }
}

// Helper function to get default email template settings
async function getDefaultEmailTemplates(): Promise<any> {
  try {
    const defaultsSnapshot = await adminDb.collection('EmailDefaults').doc('settings').get();
    
    if (defaultsSnapshot.exists) {
      return defaultsSnapshot.data();
    }
    
    // Return default configuration if none exists
    return {
      newUserSignup: 'welcome',
      firstItemCollection: 'welcome', 
      collectionCompletion: 'completion'
    };
  } catch (error) {
    console.error('Error fetching default email template settings:', error);
    // Return fallback defaults if error occurs
    return {
      newUserSignup: 'welcome',
      firstItemCollection: 'welcome',
      collectionCompletion: 'completion'
    };
  }
}

// Get email template using default settings for specific scenario
async function getDefaultTemplateForScenario(scenario: 'newUserSignup' | 'firstItemCollection' | 'collectionCompletion'): Promise<any> {
  try {
    const defaults = await getDefaultEmailTemplates();
    const templateKey = defaults[scenario] || 'welcome'; // fallback to welcome
    return await getEmailTemplate(templateKey);
  } catch (error) {
    console.error(`Error fetching default template for scenario ${scenario}:`, error);
    // Fallback to welcome template
    return await getEmailTemplate('welcome');
  }
}

// Verify SMTP connection configuration
export async function verifyEmailConnection(): Promise<boolean> {
  try {
    await transporter.verify();
    console.log('✅ Email server connection verified');
    return true;
  } catch (error) {
    console.error('❌ Email server connection failed:', error);
    console.error('SMTP Config:', {
      host: process.env.SMTP_HOST,
      port: process.env.SMTP_PORT,
      user: process.env.SMTP_USER ? 'SET' : 'NOT SET',
      pass: process.env.SMTP_PASSWORD ? 'SET' : 'NOT SET',
      from: process.env.FROM_EMAIL,
      name: process.env.FROM_NAME
    });
    return false;
  }
}

export async function sendRewardEmail(profile: Profile, rewardCode: string): Promise<boolean> {
  try {
    // Use the actual email from the profile if available, otherwise construct one
    const emailAddress = (profile as any).email || `${profile.firstName.toLowerCase()}.${profile.lastName.toLowerCase()}@example.com`;
    
    // Get template from Firestore database with templateKey "reward"
    const emailTemplate = await getEmailTemplate('reward');
    const subject = emailTemplate.title || "🎉 Congratulations! You've earned a reward!";
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, profile.firstName)
      .replace(/\{\{rewardCode\}\}/g, rewardCode);
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      content: contentWithReplacements,
      recipientEmail: emailAddress
    });
    
    await transporter.sendMail({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: emailAddress,
      subject: subject,
      html: formattedEmail.html,
      text: formattedEmail.text,
    });
    
    console.log(`✅ Reward email sent to ${emailAddress}`);
    return true;
  } catch (error) {
    console.error('Email sending error:', error);
    return false;
  }
}

// Email address validation
function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// Connection cache to avoid repeated verification
let lastConnectionCheck = 0;
let connectionStatus = false;
const CONNECTION_CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutes

// Generic email sending function for other email types
export async function sendEmail(to: string, subject: string, html: string, text?: string): Promise<boolean> {
  try {
    // Validate email address first
    if (!isValidEmail(to)) {
      console.error('❌ Invalid email address:', to);
      return false;
    }

    console.log('=== EMAIL SENDING ATTEMPT ===');
    console.log('Environment:', process.env.NODE_ENV);
    console.log('To:', to);
    console.log('Subject:', subject);
    
    // Only check connection periodically, not for every email
    const now = Date.now();
    if (now - lastConnectionCheck > CONNECTION_CHECK_INTERVAL) {
      connectionStatus = await verifyEmailConnection();
      lastConnectionCheck = now;
    }
    
    if (!connectionStatus) {
      console.error('❌ SMTP connection failed - email will not be sent');
      return false;
    }
    
    await transporter.sendMail({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: to,
      subject: subject,
      html: html,
      text: text,
      headers: {
        'X-Mailer': 'BumpaGo v1.0',
        'X-Priority': '3',
        'X-MSMail-Priority': 'Normal',
        'Importance': 'normal',
        'Reply-To': process.env.FROM_EMAIL || '',
        'Return-Path': process.env.FROM_EMAIL || '',
        'Message-ID': `<${Date.now()}.${Math.random().toString(36)}@bumpago.com>`,
        'List-Unsubscribe': '<https://bumpago.com/preferences>',
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click'
      } as any
    });
    
    console.log(`✅ Email sent to ${to}: ${subject}`);
    console.log('=== EMAIL SENDING SUCCESS ===');
    return true;
  } catch (error) {
    console.error('❌ Email sending error:', error);
    console.error('Error details:', {
      name: (error as any)?.name,
      message: (error as any)?.message,
      code: (error as any)?.code,
      command: (error as any)?.command
    });
    console.log('=== EMAIL SENDING FAILED ===');
    return false;
  }
}

// Email validation link sending function
export async function sendEmailValidationLink(userEmail: string, firstName: string, code: string, baseUrl: string, qrCode?: string): Promise<boolean> {
  try {
    // Build validation URL
    let validationUrl = `${baseUrl}/api/auth/verify-email-link?code=${code}`;
    if (qrCode) {
      validationUrl += `&qr=${qrCode}`;
    }
    
    console.log('=== EMAIL SERVICE DEBUG ===');
    console.log('Email:', userEmail);
    console.log('Base URL:', baseUrl);
    console.log('Validation URL:', validationUrl);
    console.log('Environment:', process.env.NODE_ENV);
    
    // Get template from Firestore database with templateKey "verification"
    const emailTemplate = await getEmailTemplate('verification');
    const subject = emailTemplate.title || "Verify Your Email - BumpaGo";
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, firstName)
      .replace(/\{\{verificationLink\}\}/g, validationUrl);
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      content: contentWithReplacements,
      recipientEmail: userEmail
    });
    
    return await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
  } catch (error) {
    console.error('Email validation link sending error:', error);
    return false;
  }
}



// Welcome email for new users
export async function sendWelcomeEmail(userEmail: string, firstName: string, templateKey?: string): Promise<boolean> {
  try {
    // Use custom template if provided, otherwise default to "welcome"
    const templateToUse = templateKey || 'welcome';
    console.log(`Sending welcome email using template: ${templateToUse}`);
    
    // Get template from Firestore database
    const emailTemplate = await getEmailTemplate(templateToUse);
    const subject = emailTemplate.title || "Welcome to BumpaGo!";
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, firstName);
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      content: contentWithReplacements,
      recipientEmail: userEmail
    });
    
    return await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
  } catch (error) {
    console.error('Welcome email sending error:', error);
    return false;
  }
}

// Template cache to avoid repeated Firestore queries
const templateCache = new Map<string, any>();
const TEMPLATE_CACHE_TTL = 10 * 60 * 1000; // 10 minutes

// Get cached template or fetch from Firestore
async function getCachedEmailTemplate(templateType: string): Promise<any> {
  const cacheKey = templateType;
  const cached = templateCache.get(cacheKey);
  
  if (cached && (Date.now() - cached.timestamp) < TEMPLATE_CACHE_TTL) {
    return cached.template;
  }
  
  const template = await getEmailTemplate(templateType);
  templateCache.set(cacheKey, {
    template,
    timestamp: Date.now()
  });
  
  return template;
}

// Send template-based announcement email with cached templates
export async function sendAnnouncementEmail(userEmail: string, firstName: string, templateType: string): Promise<boolean> {
  try {
    // Get cached template to avoid repeated Firestore queries
    const emailTemplate = await getCachedEmailTemplate(templateType);
    const subject = emailTemplate.title || "Important Announcement - BumpaGo";
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, firstName);
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      content: contentWithReplacements,
      recipientEmail: userEmail
    });
    
    return await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
  } catch (error) {
    console.error('Announcement email sending error:', error);
    return false;
  }
}

// Bulk email sending with improved batching and rate limiting
export async function sendBulkAnnouncementEmails(users: Array<{email: string, firstName: string}>, templateType: string, onProgress?: (sent: number, failed: number) => void): Promise<{sent: number, failed: number, failedEmails: string[]}> {
  let sentCount = 0;
  let failedCount = 0;
  const failedEmails: string[] = [];
  
  // Pre-cache the template
  await getCachedEmailTemplate(templateType);
  
  // Larger batch size for better efficiency
  const batchSize = 25;
  
  for (let i = 0; i < users.length; i += batchSize) {
    try {
      const batch = users.slice(i, i + batchSize);
      console.log(`Processing batch ${Math.floor(i/batchSize) + 1} of ${Math.ceil(users.length/batchSize)} (${batch.length} emails)`);
      
      // Process batch with rate limiting
      const promises = batch.map(async (user) => {
        try {
          const emailSent = await sendAnnouncementEmail(user.email, user.firstName || 'Friend', templateType);
          
          if (emailSent) {
            sentCount++;
          } else {
            failedCount++;
            failedEmails.push(user.email);
          }
        } catch (error) {
          console.error(`Failed to send email to ${user.email}:`, error);
          failedCount++;
          failedEmails.push(user.email);
        }
      });

      await Promise.all(promises);
      
      console.log(`Batch ${Math.floor(i/batchSize) + 1} completed: ${sentCount} sent, ${failedCount} failed so far`);
      
      // Report progress
      if (onProgress) {
        onProgress(sentCount, failedCount);
      }

      // Rate limiting: 2-second delay between large batches to avoid SMTP limits
      if (i + batchSize < users.length) {
        console.log('Waiting 2 seconds before next batch...');
        await new Promise(resolve => setTimeout(resolve, 2000));
      }
    } catch (batchError) {
      // If entire batch fails, mark all emails in this batch as failed
      console.error(`Entire batch ${Math.floor(i/batchSize) + 1} failed:`, batchError);
      const batch = users.slice(i, i + batchSize);
      batch.forEach(user => {
        failedCount++;
        failedEmails.push(user.email);
      });
      
      // Continue to next batch even if this one failed
      console.log('Continuing to next batch despite error...');
    }
  }
  
  return { sent: sentCount, failed: failedCount, failedEmails };
}

// Test email function for admin panel
export async function sendTestEmail(adminEmail: string): Promise<boolean> {
  const testContent = `
    <h1 style="color: #173075; font-size: 28px; font-weight: 700; margin: 0 0 24px 0; text-align: center;">
      Hello from BumpaGo!
    </h1>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      This is a test email from the BumpaGo admin panel. If you're seeing this, your email configuration is working correctly!
    </p>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      Thanks for joining the hunt! Here's what makes BumpaGo special:
    </p>
    
    <ul style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 24px 0; padding-left: 20px;">
      <li style="margin-bottom: 8px;">Family-friendly treasure hunting adventures</li>
      <li style="margin-bottom: 8px;">Support for local businesses</li>
      <li style="margin-bottom: 8px;">Collectible 3D-printed miniatures</li>
      <li style="margin-bottom: 8px;">Exciting rewards and exclusive items</li>
    </ul>
    
    <div style="background-color: #f8f9fa; border-left: 4px solid #173075; padding: 16px; margin: 24px 0;">
      <p style="color: #173075; font-size: 16px; font-weight: 600; margin: 0 0 8px 0;">
        Test Email Status: ✅ Success
      </p>
      <p style="color: #666666; font-size: 14px; margin: 0;">
        Email template and delivery system are functioning properly.
      </p>
    </div>
  `;
  
  const baseUrl = process.env.NODE_ENV === 'production' ? 'https://bumpago.com' : (process.env.REPL_URL || 'http://localhost:5000');
  const emailTemplate = {
    content: testContent,
    title: "BumpaGo Test Email",
    preheader: "Testing email delivery and template formatting",
    baseUrl
  };
  
  const formattedEmail = formatEmailContent({
    ...emailTemplate,
    recipientEmail: adminEmail
  });
  
  return await sendEmail(adminEmail, "BumpaGo Email Test", formattedEmail.html, formattedEmail.text);
}

export async function sendCollectionCompletionEmail(profile: Profile, huntName: string): Promise<boolean> {
  try {
    // Use the actual email from the profile if available, otherwise construct one
    const userEmail = (profile as any).email || `${profile.firstName.toLowerCase()}.${profile.lastName.toLowerCase()}@example.com`;
    
    // Get template from Firestore database with templateKey "completion"
    const emailTemplate = await getEmailTemplate('completion');
    const subject = emailTemplate.title || `Congratulations! ${profile.firstName} completed the ${huntName} collection!`;
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, profile.firstName)
      .replace(/\{\{huntName\}\}/g, huntName);
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      content: contentWithReplacements,
      recipientEmail: userEmail
    });
    
    return await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
  } catch (error) {
    console.error('Collection completion email error:', error);
    return false;
  }
}

export async function sendCollectionCompletionEmailWithUserEmail(userEmail: string, firstName: string, huntName: string): Promise<boolean> {
  try {
    console.log("=== SENDING COLLECTION COMPLETION EMAIL ===");
    console.log("To:", userEmail);
    console.log("First name:", firstName);
    console.log("Hunt name:", huntName);
    
    // Use default template for collection completion scenario
    const emailTemplate = await getDefaultTemplateForScenario('collectionCompletion');
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, firstName)
      .replace(/\{\{huntName\}\}/g, huntName);
    
    emailTemplate.content = contentWithReplacements;
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      recipientEmail: userEmail
    });
    const subject = emailTemplate.title || `Congratulations! ${firstName} completed the ${huntName} collection!`;
    
    console.log("Email subject:", subject);
    console.log("About to send email...");
    
    const result = await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
    
    console.log("Email send result:", result);
    console.log("=== EMAIL SEND COMPLETE ===");
    
    return result;
  } catch (error) {
    console.error('Collection completion email error:', error);
    return false;
  }
}

// Send welcome email for new user signup using default template
export async function sendNewUserWelcomeEmail(userEmail: string, firstName: string): Promise<boolean> {
  try {
    console.log("=== SENDING NEW USER WELCOME EMAIL ===");
    console.log("To:", userEmail);
    console.log("First name:", firstName);
    
    // Use default template for new user signup scenario
    const emailTemplate = await getDefaultTemplateForScenario('newUserSignup');
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, firstName);
    
    emailTemplate.content = contentWithReplacements;
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      recipientEmail: userEmail
    });
    const subject = emailTemplate.title || `Welcome to BumpaGo, ${firstName}!`;
    
    console.log("Email subject:", subject);
    console.log("About to send email...");
    
    const result = await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
    
    console.log("Email send result:", result);
    console.log("=== EMAIL SEND COMPLETE ===");
    
    return result;
  } catch (error) {
    console.error('New user welcome email error:', error);
    return false;
  }
}

// Send welcome email for existing user's first item collection using default template
export async function sendFirstItemCollectionEmail(userEmail: string, firstName: string, huntName: string): Promise<boolean> {
  try {
    console.log("=== SENDING FIRST ITEM COLLECTION EMAIL ===");
    console.log("To:", userEmail);
    console.log("First name:", firstName);
    console.log("Hunt name:", huntName);
    
    // Use default template for first item collection scenario
    const emailTemplate = await getDefaultTemplateForScenario('firstItemCollection');
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, firstName)
      .replace(/\{\{huntName\}\}/g, huntName);
    
    emailTemplate.content = contentWithReplacements;
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      recipientEmail: userEmail
    });
    const subject = emailTemplate.title || `Welcome to ${huntName}, ${firstName}!`;
    
    console.log("Email subject:", subject);
    console.log("About to send email...");
    
    const result = await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
    
    console.log("Email send result:", result);
    console.log("=== EMAIL SEND COMPLETE ===");
    
    return result;
  } catch (error) {
    console.error('First item collection email error:', error);
    return false;
  }
}