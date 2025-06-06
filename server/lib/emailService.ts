import nodemailer from 'nodemailer';
import type { Profile } from '@shared/schema';
import { formatEmailContent } from './emailTemplate';
import { adminDb } from './firestore';

// Create reusable transporter object using Microsoft 365 SMTP
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
  tls: {
    ciphers: 'SSLv3',
    rejectUnauthorized: false
  },
  requireTLS: true,
  logger: true,
  debug: true
});

// Helper function to get email template from Firestore database
async function getEmailTemplate(templateKey: string): Promise<any> {
  try {
    const templatesSnapshot = await adminDb.collection('EmailTemplates')
      .where('templateKey', '==', templateKey)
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
    
    throw new Error(`No template found with templateKey: ${templateKey}`);
  } catch (error) {
    console.error(`Error fetching ${templateKey} template from Firestore:`, error);
    throw error;
  }
}

// Universal email sending function that works with any template from EmailTemplates collection
export async function sendTemplateEmail(
  email: string, 
  firstName: string, 
  templateKey: string, 
  replacements: Record<string, string> = {}
): Promise<boolean> {
  const requestId = Math.random().toString(36).substring(7);
  try {
    console.log(`[${requestId}] Starting template email send: ${templateKey} to: ${email}`);
    
    // Get template from Firestore database
    const emailTemplate = await getEmailTemplate(templateKey);
    const subject = emailTemplate.title || "BumpaGo";
    
    console.log(`[${requestId}] Template retrieved, preparing content for: ${email}`);
    
    // Start with base replacements
    let contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, firstName)
      .replace(/\{\{email\}\}/g, email);
    
    // Apply additional replacements
    for (const [key, value] of Object.entries(replacements)) {
      const placeholder = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      contentWithReplacements = contentWithReplacements.replace(placeholder, value);
    }
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      content: contentWithReplacements
    });
    
    console.log(`[${requestId}] Sending email to SMTP server: ${email}`);
    
    await transporter.sendMail({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: email,
      subject: subject,
      html: formattedEmail.html,
      text: formattedEmail.text,
    });
    
    console.log(`[${requestId}] ✅ Template email '${templateKey}' sent to ${email}`);
    return true;
  } catch (error) {
    console.error(`[${requestId}] ❌ Failed to send template email '${templateKey}':`, error);
    return false;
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
  const emailAddress = (profile as any).email || `${profile.firstName.toLowerCase()}.${profile.lastName.toLowerCase()}@example.com`;
  return sendTemplateEmail(emailAddress, profile.firstName, 'reward', { rewardCode });
}

// Generic email sending function for other email types
export async function sendEmail(to: string, subject: string, html: string, text?: string): Promise<boolean> {
  try {
    console.log('=== EMAIL SENDING ATTEMPT ===');
    console.log('Environment:', process.env.NODE_ENV);
    console.log('To:', to);
    console.log('Subject:', subject);
    console.log('From Name:', process.env.FROM_NAME);
    console.log('From Email:', process.env.FROM_EMAIL);
    console.log('SMTP Host:', process.env.SMTP_HOST);
    console.log('SMTP Port:', process.env.SMTP_PORT);
    
    // Test connection first
    const connectionTest = await verifyEmailConnection();
    if (!connectionTest) {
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
  
  return sendTemplateEmail(userEmail, firstName, 'verification', { verificationLink: validationUrl });
}



// Welcome email for new users
export async function sendWelcomeEmail(userEmail: string, firstName: string): Promise<boolean> {
  return sendTemplateEmail(userEmail, firstName, 'welcome');
}

// Send template-based announcement email - now uses unified function
export async function sendAnnouncementEmail(userEmail: string, firstName: string, templateKey: string): Promise<boolean> {
  return sendTemplateEmail(userEmail, firstName, templateKey);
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
  
  const formattedEmail = formatEmailContent(emailTemplate);
  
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
      content: contentWithReplacements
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
    
    const baseUrl = process.env.NODE_ENV === 'production' ? 'https://bumpago.com' : (process.env.REPL_URL || 'http://localhost:5000');
    
    // Get template from Firestore database with templateKey "completion"
    const emailTemplate = await getEmailTemplate('completion');
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, firstName)
      .replace(/\{\{huntName\}\}/g, huntName);
    
    emailTemplate.content = contentWithReplacements;
    
    const formattedEmail = formatEmailContent(emailTemplate);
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