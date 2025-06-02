import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Mail, Clock, RefreshCw, X } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

interface EmailVerificationDialogProps {
  isOpen: boolean;
  onVerificationComplete: () => void;
}

export default function EmailVerificationDialog({ isOpen, onVerificationComplete }: EmailVerificationDialogProps) {
  const [code, setCode] = useState('');
  const [timeLeft, setTimeLeft] = useState(900); // 15 minutes in seconds
  const [canResend, setCanResend] = useState(false);
  const { toast } = useToast();
  const { user, signOut } = useAuth();

  // Fetch user data to get actual email validation expiry
  const { data: userData } = useQuery({
    queryKey: ['/api/users', user?.uid],
    enabled: !!user?.uid && isOpen,
    staleTime: 30000, // 30 seconds
  });

  // Calculate actual time remaining based on user's expiry time
  useEffect(() => {
    if (!userData?.emailValidationExpiry || !isOpen) return;

    const calculateTimeRemaining = () => {
      let expiryTime;
      
      // Handle different timestamp formats
      if (userData.emailValidationExpiry._seconds) {
        // Firestore timestamp format
        expiryTime = new Date(userData.emailValidationExpiry._seconds * 1000 + (userData.emailValidationExpiry._nanoseconds || 0) / 1000000);
      } else if (typeof userData.emailValidationExpiry === 'string') {
        // ISO string format
        expiryTime = new Date(userData.emailValidationExpiry);
      } else {
        // Direct date object
        expiryTime = new Date(userData.emailValidationExpiry);
      }
      
      const now = new Date();
      const remainingMs = expiryTime.getTime() - now.getTime();
      const remainingSeconds = Math.max(0, Math.floor(remainingMs / 1000));
      
      console.log('Email validation expiry calculation:', {
        expiryTime: expiryTime.toISOString(),
        now: now.toISOString(),
        remainingMs,
        remainingSeconds
      });
      
      setTimeLeft(remainingSeconds);
      if (remainingSeconds <= 0) {
        setCanResend(true);
      }
    };

    // Calculate immediately and then every second
    calculateTimeRemaining();
    const interval = setInterval(calculateTimeRemaining, 1000);
    
    return () => clearInterval(interval);
  }, [userData, isOpen]);

  // Timer countdown
  useEffect(() => {
    if (!isOpen || timeLeft <= 0) {
      if (timeLeft <= 0) {
        setCanResend(true);
      }
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          setCanResend(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, timeLeft]);

  // Format time display
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Send verification link mutation
  const sendCodeMutation = useMutation({
    mutationFn: () => {
      // Get QR code from URL if present
      const urlParams = new URLSearchParams(window.location.search);
      const qrCode = urlParams.get('qr');
      
      return fetch('/api/auth/send-validation-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          firebaseUid: user?.uid,
          qrCode: qrCode || undefined
        }),
      }).then(res => res.json());
    },
    onSuccess: () => {
      setTimeLeft(900); // Reset timer to 15 minutes
      setCanResend(false);
      toast({
        title: "Code Sent",
        description: "A new verification code has been sent to your email.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Failed to Send Code",
        description: error.message || "Please try again later.",
      });
    },
  });

  // Verify code mutation
  const verifyCodeMutation = useMutation({
    mutationFn: (verificationCode: string) => fetch('/api/auth/verify-email-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firebaseUid: user?.uid, code: verificationCode }),
    }).then(res => {
      if (!res.ok) {
        throw new Error('Invalid or expired code');
      }
      return res.json();
    }),
    onSuccess: () => {
      toast({
        title: "Email Verified!",
        description: "Your email has been successfully verified.",
      });
      onVerificationComplete();
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Verification Failed",
        description: error.message || "Please check your code and try again.",
      });
      setCode('');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length === 6) {
      verifyCodeMutation.mutate(code);
    }
  };

  const handleResendCode = () => {
    if (canResend) {
      sendCodeMutation.mutate();
    }
  };

  // No automatic code sending - user creation already sends the initial code
  // Users can manually request a new code using the "Resend Code" button if needed

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()} hideCloseButton>
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-blue-600" />
              Check Your Email
            </DialogTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={signOut}
              className="h-8 w-8 p-0 hover:bg-gray-100"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
          <DialogDescription>
            We've sent a verification email with a "Click here to start your journey" button. Please check your email and click the button to continue.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
            <div className="flex items-center gap-2 text-blue-800 font-medium mb-2">
              <Mail className="h-4 w-4" />
              Email Sent!
            </div>
            <p className="text-blue-700 text-sm">
              Look for an email from Bumpa Built and click the "Click here to start your journey" button to verify your account.
            </p>
          </div>

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {timeLeft > 0 ? `Link expires in ${formatTime(timeLeft)}` : 'Link expired'}
            </div>
            
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleResendCode}
              disabled={!canResend || sendCodeMutation.isPending}
              className="h-auto p-0 text-blue-600 hover:text-blue-700"
            >
              {sendCodeMutation.isPending ? (
                <>
                  <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                  Sending...
                </>
              ) : (
                'Resend Email'
              )}
            </Button>
          </div>
        
          <div className="text-center text-sm text-muted-foreground">
            Didn't receive the email? Check your spam folder or try resending.
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}