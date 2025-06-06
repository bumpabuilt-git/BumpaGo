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
      content: contentWithReplacements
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
      content: contentWithReplacements
    });
    
    return await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
  } catch (error) {
    console.error('Email validation link sending error:', error);
    return false;
  }
}



// Welcome email for new users
export async function sendWelcomeEmail(userEmail: string, firstName: string): Promise<boolean> {
  try {
    // Get template from Firestore database with templateKey "welcome"
    const emailTemplate = await getEmailTemplate('welcome');
    const subject = emailTemplate.title || "Welcome to BumpaGo!";
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, firstName);
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      content: contentWithReplacements
    });
    
    return await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
  } catch (error) {
    console.error('Welcome email sending error:', error);
    return false;
  }
}

// Send template-based announcement email
export async function sendAnnouncementEmail(userEmail: string, firstName: string, templateType: string): Promise<boolean> {
  try {
    // Get template from Firestore database with the specified templateKey
    const emailTemplate = await getEmailTemplate(templateType);
    const subject = emailTemplate.title || "Important Announcement - BumpaGo";
    
    // Replace placeholders in template content
    const contentWithReplacements = emailTemplate.content
      .replace(/\{\{firstName\}\}/g, firstName);
    
    const formattedEmail = formatEmailContent({
      ...emailTemplate,
      content: contentWithReplacements
    });
    
    return await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
  } catch (error) {
    console.error('Announcement email sending error:', error);
    return false;
  }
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