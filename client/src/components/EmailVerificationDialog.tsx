import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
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
  const [timeLeft, setTimeLeft] = useState(300); // 5 minutes in seconds
  const [canResend, setCanResend] = useState(false);
  const { toast } = useToast();
  const { user, signOut } = useAuth();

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

  // Send verification code mutation
  const sendCodeMutation = useMutation({
    mutationFn: () => fetch('/api/auth/send-validation-code', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firebaseUid: user?.uid }),
    }).then(res => res.json()),
    onSuccess: () => {
      setTimeLeft(300); // Reset timer to 5 minutes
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
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-blue-600" />
              Verify Your Email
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
            We've sent a 6-digit verification code to your email address. Please enter it below to continue.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="verification-code">Verification Code</Label>
            <Input
              id="verification-code"
              type="text"
              placeholder="Enter 6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="text-center text-lg tracking-widest"
              maxLength={6}
              autoComplete="one-time-code"
              autoFocus
            />
          </div>

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {timeLeft > 0 ? `Expires in ${formatTime(timeLeft)}` : 'Code expired'}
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
                'Resend Code'
              )}
            </Button>
          </div>

          <Button 
            type="submit" 
            className="w-full" 
            disabled={code.length !== 6 || verifyCodeMutation.isPending}
          >
            {verifyCodeMutation.isPending ? 'Verifying...' : 'Verify Email'}
          </Button>
        </form>

        <div className="text-center text-sm text-muted-foreground">
          Didn't receive the code? Check your spam folder or try resending.
        </div>
      </DialogContent>
    </Dialog>
  );
}