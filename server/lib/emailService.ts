import nodemailer from 'nodemailer';
import type { Profile } from '@shared/schema';
import { 
  formatEmailContent, 
  buildWelcomeEmail, 
  buildEmailVerificationEmail, 
  buildRewardEmail,
  buildCollectionCompletionEmail 
} from './emailTemplate';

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
    
    const emailTemplate = buildRewardEmail(profile.firstName, rewardCode);
    const formattedEmail = formatEmailContent(emailTemplate);
    
    await transporter.sendMail({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: emailAddress,
      subject: "🎉 Congratulations! You've earned a reward!",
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
      text: text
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
  console.log('=== EMAIL VALIDATION SENDING DEBUG ===');
  console.log('User email:', userEmail);
  console.log('First name:', firstName);
  console.log('Code:', code);
  console.log('Base URL:', baseUrl);
  console.log('QR Code:', qrCode);
  
  // Build validation URL
  let validationUrl = `${baseUrl}/api/auth/verify-email-link?code=${code}`;
  if (qrCode) {
    validationUrl += `&qr=${qrCode}`;
  }
  
  console.log('Validation URL:', validationUrl);
  
  // TEMPORARY FIX: Use the exact same format as the working test email
  const testContent = `
    <h1 style="color: #173075; font-size: 28px; font-weight: 700; margin: 0 0 24px 0; text-align: center;">
      Complete Your Account Setup
    </h1>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      Welcome to BumpaGo! Please click the button below to complete your account setup and start exploring.
    </p>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${validationUrl}" 
         style="display: inline-block; background-color: #173075; color: #ffffff; text-decoration: none; padding: 16px 32px; border-radius: 6px; font-weight: 600; font-size: 18px;">
        Complete Setup
      </a>
    </div>
    
    <div style="background-color: #f8f9fa; border-left: 4px solid #173075; padding: 16px; margin: 24px 0;">
      <p style="color: #173075; font-size: 16px; font-weight: 600; margin: 0 0 8px 0;">
        Account Setup Required
      </p>
      <p style="color: #666666; font-size: 14px; margin: 0;">
        This step is required to access your BumpaGo account and start collecting.
      </p>
    </div>
  `;
  
  try {
    console.log('Using simplified email template format...');
    const emailTemplate = {
      content: testContent,
      title: "Complete Your BumpaGo Account Setup",
      preheader: "Welcome to BumpaGo! One quick step to get started.",
      baseUrl
    };
    
    console.log('Email template created successfully');
    console.log('Email template title:', emailTemplate.title);
    console.log('Email template preheader:', emailTemplate.preheader);
    
    console.log('Formatting email content...');
    const formattedEmail = formatEmailContent(emailTemplate);
    console.log('Email content formatted successfully');
    console.log('HTML length:', formattedEmail.html.length);
    console.log('Text length:', formattedEmail.text.length);
    
    const subject = "Complete Your BumpaGo Account Setup";
    console.log('About to send validation email...');
    const result = await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
    
    console.log('Validation email send result:', result);
    console.log('=== EMAIL VALIDATION SENDING COMPLETE ===');
    
    return result;
  } catch (error) {
    console.error('❌ ERROR in sendEmailValidationLink:', error);
    console.error('Error details:', {
      name: (error as any)?.name,
      message: (error as any)?.message,
      stack: (error as any)?.stack
    });
    return false;
  }
}



// Welcome email for new users
export async function sendWelcomeEmail(userEmail: string, firstName: string): Promise<boolean> {
  const subject = "Welcome to BumpaGo!";
  
  const emailTemplate = buildWelcomeEmail(firstName);
  const formattedEmail = formatEmailContent(emailTemplate);
  
  return await sendEmail(userEmail, subject, formattedEmail.html, formattedEmail.text);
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

// Test validation email using the same format as working test email
export async function sendTestValidationEmail(userEmail: string): Promise<boolean> {
  const testContent = `
    <h1 style="color: #173075; font-size: 28px; font-weight: 700; margin: 0 0 24px 0; text-align: center;">
      Test Email Validation
    </h1>
    
    <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
      This is a test validation email. If you're receiving this, it means validation emails should work properly.
    </p>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="https://bumpago.com" 
         style="display: inline-block; background-color: #173075; color: #ffffff; text-decoration: none; padding: 16px 32px; border-radius: 6px; font-weight: 600; font-size: 18px;">
        Test Validation Link
      </a>
    </div>
    
    <div style="background-color: #f8f9fa; border-left: 4px solid #173075; padding: 16px; margin: 24px 0;">
      <p style="color: #173075; font-size: 16px; font-weight: 600; margin: 0 0 8px 0;">
        Email Validation Test: ✅ Success
      </p>
      <p style="color: #666666; font-size: 14px; margin: 0;">
        This email uses the same format as real validation emails.
      </p>
    </div>
  `;
  
  const baseUrl = process.env.NODE_ENV === 'production' ? 'https://bumpago.com' : (process.env.REPL_URL || 'http://localhost:5000');
  const emailTemplate = {
    content: testContent,
    title: "BumpaGo Test Validation",
    preheader: "Testing validation email delivery",
    baseUrl
  };
  
  const formattedEmail = formatEmailContent(emailTemplate);
  
  return await sendEmail(userEmail, "BumpaGo Test Validation", formattedEmail.html, formattedEmail.text);
}

export async function sendCollectionCompletionEmail(profile: Profile, huntName: string): Promise<boolean> {
  try {
    // Use the actual email from the profile if available, otherwise construct one
    const userEmail = (profile as any).email || `${profile.firstName.toLowerCase()}.${profile.lastName.toLowerCase()}@example.com`;
    
    const baseUrl = process.env.NODE_ENV === 'production' ? 'https://bumpago.com' : (process.env.REPL_URL || 'http://localhost:5000');
    const emailTemplate = buildCollectionCompletionEmail(profile.firstName, huntName);
    emailTemplate.baseUrl = baseUrl;
    
    const formattedEmail = formatEmailContent(emailTemplate);
    const subject = `Congratulations! ${profile.firstName} completed the ${huntName} collection!`;
    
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
    const emailTemplate = buildCollectionCompletionEmail(firstName, huntName);
    emailTemplate.baseUrl = baseUrl;
    
    const formattedEmail = formatEmailContent(emailTemplate);
    const subject = `Congratulations! ${firstName} completed the ${huntName} collection!`;
    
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