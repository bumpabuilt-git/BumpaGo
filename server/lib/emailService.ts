import nodemailer from 'nodemailer';
import type { Profile } from '@shared/schema';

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
    return false;
  }
}

export async function sendRewardEmail(profile: Profile, rewardCode: string): Promise<boolean> {
  try {
    // Use the actual email from the profile if available, otherwise construct one
    const emailAddress = (profile as any).email || `${profile.firstName.toLowerCase()}.${profile.lastName.toLowerCase()}@example.com`;
    
    await transporter.sendMail({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: emailAddress,
      subject: "🎉 Congratulations! You've completed the Bumpa Built Hunt!",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="text-align: center; margin-bottom: 30px;">
            <h1 style="color: #6366F1; font-size: 28px; margin-bottom: 10px;">🏗️ Bumpa Built</h1>
            <h2 style="color: #1F2937; font-size: 24px; margin-bottom: 20px;">Hunt Complete!</h2>
          </div>
          
          <div style="background: linear-gradient(135deg, #FEF3C7, #FCD34D); padding: 30px; border-radius: 15px; text-align: center; margin-bottom: 30px;">
            <h3 style="color: #92400E; font-size: 20px; margin-bottom: 15px;">🎉 Congratulations ${profile.firstName}!</h3>
            <p style="color: #78350F; font-size: 16px; margin-bottom: 20px;">You've successfully found all items in the Bumpa Built scavenger hunt!</p>
            
            <div style="background: white; padding: 20px; border-radius: 10px; border: 2px solid #FCD34D;">
              <p style="color: #1F2937; font-size: 14px; margin-bottom: 10px; font-weight: bold;">Your Reward Code:</p>
              <p style="color: #DC2626; font-size: 24px; font-weight: bold; letter-spacing: 2px; margin: 0;">${rewardCode}</p>
            </div>
          </div>
          
          <div style="background: #F9FAFB; padding: 25px; border-radius: 10px; margin-bottom: 25px;">
            <h4 style="color: #1F2937; font-size: 18px; margin-bottom: 15px;">How to redeem your reward:</h4>
            <ul style="color: #4B5563; font-size: 14px; line-height: 1.6; margin: 0; padding-left: 20px;">
              <li>Present this code at any participating Bumpa Built location</li>
              <li>Show this email as proof of completion</li>
              <li>Enjoy your well-deserved reward!</li>
            </ul>
          </div>
          
          <div style="text-align: center; color: #6B7280; font-size: 12px; border-top: 1px solid #E5E7EB; padding-top: 20px;">
            <p>Thank you for participating in the Bumpa Built Scavenger Hunt!</p>
            <p>Keep building great experiences! 🔧</p>
          </div>
        </div>
      `,
      text: `
Congratulations ${profile.firstName}!

You've successfully completed the Bumpa Built Scavenger Hunt!

Your reward code: ${rewardCode}

Present this code at any participating Bumpa Built location to claim your reward.

Thank you for participating!
      `.trim(),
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
    await transporter.sendMail({
      from: `"${process.env.FROM_NAME}" <${process.env.FROM_EMAIL}>`,
      to: to,
      subject: subject,
      html: html,
      text: text,
    });
    
    console.log(`✅ Email sent to ${to}: ${subject}`);
    return true;
  } catch (error) {
    console.error('Email sending error:', error);
    return false;
  }
}

// Email validation link sending function
export async function sendEmailValidationLink(userEmail: string, firstName: string, code: string, baseUrl: string, qrCode?: string): Promise<boolean> {
  const subject = "Verify Your Email - Bumpa Built";
  
  // Build validation URL
  let validationUrl = `${baseUrl}/api/auth/verify-email-link?code=${code}`;
  if (qrCode) {
    validationUrl += `&qr=${qrCode}`;
  }
  
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #173075; font-size: 28px; margin-bottom: 10px;">🏗️ Bumpa Built</h1>
        <h2 style="color: #1F2937; font-size: 24px; margin-bottom: 20px;">Email Verification</h2>
      </div>
      
      <div style="background: #F0F9FF; padding: 25px; border-radius: 10px; margin-bottom: 25px;">
        <h3 style="color: #0369A1; font-size: 20px; margin-bottom: 15px;">Hello ${firstName}!</h3>
        <p style="color: #0C4A6E; font-size: 16px; line-height: 1.6;">
          Welcome to Bumpa Built! Please verify your email address to start your adventure.
        </p>
      </div>
      
      <div style="background: #173075; padding: 30px; border-radius: 15px; text-align: center; margin-bottom: 30px;">
        <p style="color: white; font-size: 16px; margin-bottom: 20px;">Ready to begin your journey?</p>
        <a href="${validationUrl}" style="background: #B2DCF6; color: #173075; padding: 15px 30px; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 16px; display: inline-block; border: 2px solid #173075;">
          Click here to start your journey
        </a>
        <p style="color: #B2DCF6; font-size: 14px; margin-top: 15px;">This link will expire in 5 minutes.</p>
      </div>
      
      <div style="background: #FEE2E2; padding: 20px; border-radius: 10px; margin-bottom: 25px;">
        <p style="color: #991B1B; font-size: 14px; margin: 0;">
          If you didn't request this verification, please ignore this email.
        </p>
      </div>
      
      <div style="text-align: center; color: #6B7280; font-size: 14px;">
        <p>The Bumpa Built Team</p>
        <p style="margin-top: 10px; font-style: italic;">"Explore - Discover - Collect"</p>
      </div>
    </div>
  `;
  
  const text = `
Hello ${firstName}!

Welcome to Bumpa Built! Please verify your email address to start your adventure.

Click this link to verify your email: ${validationUrl}

This link will expire in 5 minutes.

If you didn't request this verification, please ignore this email.

The Bumpa Built Team
"Explore - Discover - Collect"
  `.trim();
  
  return await sendEmail(userEmail, subject, html, text);
}

// Email validation code sending function
export async function sendEmailValidationCode(userEmail: string, firstName: string, code: string): Promise<boolean> {
  const subject = "Verify Your Email - Bumpa Built";
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #6366F1; font-size: 28px; margin-bottom: 10px;">🏗️ Bumpa Built</h1>
        <h2 style="color: #1F2937; font-size: 24px; margin-bottom: 20px;">Email Verification</h2>
      </div>
      
      <div style="background: #F0F9FF; padding: 25px; border-radius: 10px; margin-bottom: 25px;">
        <h3 style="color: #0369A1; font-size: 20px; margin-bottom: 15px;">Hello ${firstName}!</h3>
        <p style="color: #0C4A6E; font-size: 16px; line-height: 1.6;">
          Please verify your email address by entering the following 6-digit code:
        </p>
      </div>
      
      <div style="background: #FEF3C7; padding: 30px; border-radius: 15px; text-align: center; margin-bottom: 30px;">
        <p style="color: #92400E; font-size: 16px; margin-bottom: 15px;">Your verification code:</p>
        <div style="background: white; padding: 20px; border-radius: 10px; border: 2px solid #FCD34D;">
          <p style="color: #DC2626; font-size: 32px; font-weight: bold; letter-spacing: 4px; margin: 0;">${code}</p>
        </div>
        <p style="color: #78350F; font-size: 14px; margin-top: 15px;">This code will expire in 5 minutes.</p>
      </div>
      
      <div style="text-align: center; color: #6B7280; font-size: 12px; border-top: 1px solid #E5E7EB; padding-top: 20px;">
        <p>If you didn't request this verification, please ignore this email.</p>
        <p>The Bumpa Built Team</p>
      </div>
    </div>
  `;
  
  const text = `
Hello ${firstName}!

Please verify your email address by entering the following 6-digit code: ${code}

This code will expire in 5 minutes.

If you didn't request this verification, please ignore this email.

The Bumpa Built Team
  `.trim();
  
  return await sendEmail(userEmail, subject, html, text);
}

// Welcome email for new users
export async function sendWelcomeEmail(userEmail: string, firstName: string): Promise<boolean> {
  const subject = "Welcome to Bumpa Built Scavenger Hunt!";
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <div style="text-align: center; margin-bottom: 30px;">
        <h1 style="color: #6366F1; font-size: 28px; margin-bottom: 10px;">🏗️ Bumpa Built</h1>
        <h2 style="color: #1F2937; font-size: 24px; margin-bottom: 20px;">Welcome to the Hunt!</h2>
      </div>
      
      <div style="background: #F0F9FF; padding: 25px; border-radius: 10px; margin-bottom: 25px;">
        <h3 style="color: #0369A1; font-size: 20px; margin-bottom: 15px;">Hello ${firstName}!</h3>
        <p style="color: #0C4A6E; font-size: 16px; line-height: 1.6;">
          Welcome to the Bumpa Built Scavenger Hunt! Get ready for an exciting adventure as you explore and collect items throughout your hunt.
        </p>
      </div>
      
      <div style="background: #F9FAFB; padding: 25px; border-radius: 10px; margin-bottom: 25px;">
        <h4 style="color: #1F2937; font-size: 18px; margin-bottom: 15px;">How to get started:</h4>
        <ul style="color: #4B5563; font-size: 14px; line-height: 1.6; margin: 0; padding-left: 20px;">
          <li>Log into your account and view your collection</li>
          <li>Scan QR codes at participating locations to collect items</li>
          <li>Complete your hunt to earn exciting rewards!</li>
        </ul>
      </div>
      
      <div style="text-align: center; color: #6B7280; font-size: 12px; border-top: 1px solid #E5E7EB; padding-top: 20px;">
        <p>Happy hunting! 🔍</p>
        <p>The Bumpa Built Team</p>
      </div>
    </div>
  `;
  
  return await sendEmail(userEmail, subject, html);
}