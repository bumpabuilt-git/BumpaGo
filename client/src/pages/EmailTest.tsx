import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Mail, Send, CheckCircle, ArrowLeft } from 'lucide-react';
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

  const diagnoseDeliveryMutation = useMutation({
    mutationFn: ({ email, testValidation }: { email: string; testValidation?: boolean }) =>
      fetch('/api/admin/email/diagnose-delivery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, testValidation }),
      }).then(res => res.json()),
    onSuccess: (data) => {
      toast({
        title: data.success ? "Diagnostic Complete" : "Delivery Issue Found",
        description: data.message,
        variant: data.success ? "default" : "destructive",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Diagnostic Failed",
        description: error.message || "Failed to run email delivery diagnostic",
      });
    },
  });

  const testValidationFormatMutation = useMutation({
    mutationFn: (email: string) =>
      fetch('/api/admin/email/test-validation-format', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      }).then(res => res.json()),
    onSuccess: (data) => {
      toast({
        title: data.success ? "Validation Format Test Sent" : "Validation Format Test Failed",
        description: data.message,
        variant: data.success ? "default" : "destructive",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Test Failed",
        description: error.message || "Failed to send validation format test",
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

  const handleDiagnoseDelivery = () => {
    if (!testEmail) {
      toast({
        variant: "destructive",
        title: "Email Required",
        description: "Please enter an email address",
      });
      return;
    }
    diagnoseDeliveryMutation.mutate({ email: testEmail });
  };

  const handleTestValidationEmail = () => {
    if (!testEmail) {
      toast({
        variant: "destructive",
        title: "Email Required",
        description: "Please enter an email address",
      });
      return;
    }
    diagnoseDeliveryMutation.mutate({ email: testEmail, testValidation: true });
  };

  const handleTestValidationFormat = () => {
    if (!testEmail) {
      toast({
        variant: "destructive",
        title: "Email Required",
        description: "Please enter an email address",
      });
      return;
    }
    testValidationFormatMutation.mutate(testEmail);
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

          {/* Email Delivery Diagnostic */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Email Delivery Diagnostic
              </CardTitle>
              <CardDescription>
                Run a comprehensive diagnostic to identify email delivery issues
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="diagnosticEmail">Test Email Address</Label>
                  <Input
                    id="diagnosticEmail"
                    type="email"
                    placeholder="test@example.com"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                  />
                </div>
                
                <div className="flex gap-2 flex-wrap">
                  <Button 
                    onClick={handleDiagnoseDelivery}
                    disabled={diagnoseDeliveryMutation.isPending}
                    className="flex-1 sm:flex-none"
                  >
                    {diagnoseDeliveryMutation.isPending ? "Running..." : "Test Regular Email"}
                  </Button>
                  
                  <Button 
                    onClick={handleTestValidationEmail}
                    disabled={diagnoseDeliveryMutation.isPending}
                    variant="outline"
                    className="flex-1 sm:flex-none"
                  >
                    {diagnoseDeliveryMutation.isPending ? "Sending..." : "Test Validation Email"}
                  </Button>
                </div>
              </div>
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