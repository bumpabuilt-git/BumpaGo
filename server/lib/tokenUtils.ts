import crypto from 'crypto';

// Use environment variable or fallback for development
const SECRET_KEY = process.env.PREFERENCE_TOKEN_SECRET || 'dev-secret-key-change-in-production';

interface PreferenceTokenPayload {
  email: string;
  issuedAt: number;
  expiresAt: number;
  purpose: 'preferences' | 'unsubscribe';
}

/**
 * Generate a secure token for guest preference access
 */
export function generatePreferenceToken(email: string, purpose: 'preferences' | 'unsubscribe' = 'preferences'): string {
  const now = Date.now();
  const expiresAt = now + (30 * 24 * 60 * 60 * 1000); // 30 days
  
  const payload: PreferenceTokenPayload = {
    email,
    issuedAt: now,
    expiresAt,
    purpose
  };
  
  const payloadString = JSON.stringify(payload);
  const payloadBase64 = Buffer.from(payloadString).toString('base64url');
  
  // Create HMAC signature
  const hmac = crypto.createHmac('sha256', SECRET_KEY);
  hmac.update(payloadBase64);
  const signature = hmac.digest('base64url');
  
  return `${payloadBase64}.${signature}`;
}

/**
 * Validate and decode a preference token
 */
export function validatePreferenceToken(token: string): { valid: boolean; email?: string; purpose?: string; error?: string } {
  try {
    const [payloadBase64, signature] = token.split('.');
    
    if (!payloadBase64 || !signature) {
      return { valid: false, error: 'Invalid token format' };
    }
    
    // Verify signature
    const hmac = crypto.createHmac('sha256', SECRET_KEY);
    hmac.update(payloadBase64);
    const expectedSignature = hmac.digest('base64url');
    
    if (signature !== expectedSignature) {
      return { valid: false, error: 'Invalid token signature' };
    }
    
    // Decode payload
    const payloadString = Buffer.from(payloadBase64, 'base64url').toString();
    const payload: PreferenceTokenPayload = JSON.parse(payloadString);
    
    // Check expiration
    if (Date.now() > payload.expiresAt) {
      return { valid: false, error: 'Token expired' };
    }
    
    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(payload.email)) {
      return { valid: false, error: 'Invalid email in token' };
    }
    
    return { 
      valid: true, 
      email: payload.email, 
      purpose: payload.purpose 
    };
    
  } catch (error) {
    return { valid: false, error: 'Token parsing failed' };
  }
}

/**
 * Generate unsubscribe URL with token - goes directly to unsubscribe endpoint
 */
export function generateUnsubscribeUrl(email: string, baseUrl?: string): string {
  const token = generatePreferenceToken(email, 'unsubscribe');
  // Check for production environment or if we're on the production domain
  const isProduction = process.env.NODE_ENV === 'production' || 
                      (process.env.REPL_URL && process.env.REPL_URL.includes('bumpago.com'));
  const base = baseUrl || (isProduction ? 'https://bumpago.com' : (process.env.REPL_URL || 'http://localhost:5000'));
  return `${base}/preferences?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
}

/**
 * Generate preference management URL with token
 */
export function generatePreferenceUrl(email: string, baseUrl?: string): string {
  const token = generatePreferenceToken(email, 'preferences');
  // Check for production environment or if we're on the production domain
  const isProduction = process.env.NODE_ENV === 'production' || 
                      (process.env.REPL_URL && process.env.REPL_URL.includes('bumpago.com'));
  const base = baseUrl || (isProduction ? 'https://bumpago.com' : (process.env.REPL_URL || 'http://localhost:5000'));
  return `${base}/preferences?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
}