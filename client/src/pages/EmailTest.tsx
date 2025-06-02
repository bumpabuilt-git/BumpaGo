import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Mail, Send, CheckCircle, ArrowLeft, Shield } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import Layout from '@/components/Layout';
export default function EmailTest() {
  const [testEmail, setTestEmail] = useState('');
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const testConnectionMutation = useMutation({
    mutationFn: () => fetch('/api/admin/email/test-connection', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Connection Verified",
        description: "Email server connection is working properly!",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Connection Failed",
        description: error.message || "Failed to connect to email server",
      });
    },
  });

  const sendTestEmailMutation = useMutation({
    mutationFn: (to: string) =>
      fetch('/api/admin/email/send-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to }),
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Test Email Sent",
        description: `Test email sent successfully to ${testEmail}`,
      });
      setTestEmail('');
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Email Failed",
        description: error.message || "Failed to send test email",
      });
    },
  });

  const sendRewardTestMutation = useMutation({
    mutationFn: (email: string) =>
      fetch('/api/admin/email/test-reward', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Reward Email Sent",
        description: `Test reward email sent successfully to ${testEmail}`,
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Email Failed",
        description: error.message || "Failed to send test reward email",
      });
    },
  });

  const sendCompletionTestMutation = useMutation({
    mutationFn: (email: string) =>
      fetch('/api/admin/email/test-completion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Collection Completion Email Sent",
        description: `Test collection completion email sent successfully to ${testEmail}`,
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Email Failed",
        description: error.message || "Failed to send test collection completion email",
      });
    },
  });

  const sendVerificationTestMutation = useMutation({
    mutationFn: async (email: string) => {
      console.log('Sending verification test request to:', '/api/admin/email/test-verification');
      const response = await fetch('/api/admin/email/test-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      
      console.log('Response status:', response.status);
      console.log('Response headers:', response.headers.get('content-type'));
      
      const responseText = await response.text();
      console.log('Response text (first 200 chars):', responseText.substring(0, 200));
      
      try {
        return JSON.parse(responseText);
      } catch (e) {
        console.error('Failed to parse JSON response:', e);
        console.error('Full response text:', responseText);
        throw new Error('Server returned invalid JSON response');
      }
    },
    onSuccess: (data) => {
      toast({
        title: "Verification Email Sent",
        description: `Test verification email sent successfully to ${testEmail}`,
      });
      console.log('Test verification link:', data.verificationUrl);
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Email Failed",
        description: error.message || "Failed to send test verification email",
      });
    },
  });

  const handleTestConnection = () => {
    testConnectionMutation.mutate();
  };

  const handleSendTestEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail) {
      toast({
        variant: "destructive",
        title: "Email Required",
        description: "Please enter an email address",
      });
      return;
    }
    sendTestEmailMutation.mutate(testEmail);
  };

  const handleSendRewardTest = () => {
    if (!testEmail) {
      toast({
        variant: "destructive",
        title: "Email Required",
        description: "Please enter an email address",
      });
      return;
    }
    sendRewardTestMutation.mutate(testEmail);
  };

  const handleSendCompletionTest = () => {
    if (!testEmail) {
      toast({
        variant: "destructive",
        title: "Email Required",
        description: "Please enter an email address",
      });
      return;
    }
    sendCompletionTestMutation.mutate(testEmail);
  };

  const handleSendVerificationTest = () => {
    if (!testEmail) {
      toast({
        variant: "destructive",
        title: "Email Required",
        description: "Please enter an email address",
      });
      return;
    }
    sendVerificationTestMutation.mutate(testEmail);
  };

  return (
    <Layout>
      <div className="p-6">
        {/* Inline Navigation Header */}
        <div className="flex items-center justify-between mb-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation('/admin')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </div>

        <div className="grid gap-6">
          {/* Connection Test */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                Connection Test
              </CardTitle>
              <CardDescription>
                Verify that the email server connection is working properly
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={handleTestConnection}
                disabled={testConnectionMutation.isPending}
                className="w-full sm:w-auto"
              >
                {testConnectionMutation.isPending ? "Testing..." : "Test Connection"}
              </Button>
            </CardContent>
          </Card>

          {/* BumpaGo Template Test Email */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="h-5 w-5" />
                Send Template Test Email
              </CardTitle>
              <CardDescription>
                Send a test email using the BumpaGo template to verify email delivery and formatting
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSendTestEmail} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="testEmail">Recipient Email</Label>
                  <Input
                    id="testEmail"
                    type="email"
                    placeholder="test@example.com"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    required
                  />
                </div>
                
                <Button 
                  type="submit"
                  disabled={sendTestEmailMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {sendTestEmailMutation.isPending ? "Sending..." : "Send Template Test Email"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Reward Email Test */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Test Reward Email
              </CardTitle>
              <CardDescription>
                Send a sample reward completion email with the actual template
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="rewardEmail">Recipient Email</Label>
                  <Input
                    id="rewardEmail"
                    type="email"
                    placeholder="test@example.com"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                  />
                </div>
                
                <Button 
                  onClick={handleSendRewardTest}
                  disabled={sendRewardTestMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {sendRewardTestMutation.isPending ? "Sending..." : "Send Test Reward Email"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Email Verification Test */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Test Email Verification
              </CardTitle>
              <CardDescription>
                Send a sample email verification message with the actual verification link template
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="verificationEmail">Recipient Email</Label>
                  <Input
                    id="verificationEmail"
                    type="email"
                    placeholder="test@example.com"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                  />
                </div>
                
                <Button 
                  onClick={handleSendVerificationTest}
                  disabled={sendVerificationTestMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {sendVerificationTestMutation.isPending ? "Sending..." : "Send Test Verification Email"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Collection Completion Email Test */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                Test Collection Completion Email
              </CardTitle>
              <CardDescription>
                Send a sample collection completion email with congratulations and grand prize instructions
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="completionEmail">Recipient Email</Label>
                  <Input
                    id="completionEmail"
                    type="email"
                    placeholder="test@example.com"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                  />
                </div>
                
                <Button 
                  onClick={handleSendCompletionTest}
                  disabled={sendCompletionTestMutation.isPending}
                  className="w-full sm:w-auto"
                >
                  {sendCompletionTestMutation.isPending ? "Sending..." : "Send Test Collection Completion Email"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}