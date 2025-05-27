import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Mail, Send, CheckCircle, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import AdminRoute from '@/components/AdminRoute';

export default function EmailTest() {
  const [testEmail, setTestEmail] = useState('');
  const [subject, setSubject] = useState('Test Email from Bumpa Built');
  const [message, setMessage] = useState('This is a test email to verify that your email configuration is working properly.');
  const { toast } = useToast();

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
    mutationFn: (data: { to: string; subject: string; message: string }) =>
      fetch('/api/admin/email/send-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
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
    sendTestEmailMutation.mutate({ to: testEmail, subject, message });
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

  return (
    <AdminRoute>
      <div className="container mx-auto p-6 max-w-4xl">
        <div className="mb-6">
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Mail className="h-8 w-8" />
            Email Testing
          </h1>
          <p className="text-muted-foreground mt-2">
            Test your email configuration and send sample emails
          </p>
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

        {/* Custom Test Email */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="h-5 w-5" />
              Send Test Email
            </CardTitle>
            <CardDescription>
              Send a custom test email to verify email delivery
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
              
              <div className="space-y-2">
                <Label htmlFor="subject">Subject</Label>
                <Input
                  id="subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  required
                />
              </div>
              
              <Button 
                type="submit"
                disabled={sendTestEmailMutation.isPending}
                className="w-full sm:w-auto"
              >
                {sendTestEmailMutation.isPending ? "Sending..." : "Send Test Email"}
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

        {/* Email Configuration Info */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Configuration Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Alert>
              <AlertDescription>
                Email service is configured to use Microsoft 365 SMTP. 
                Make sure your SMTP credentials are properly set in the environment variables.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    </div>
    </AdminRoute>
  );
}