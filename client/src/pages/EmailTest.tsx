import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Mail, Send, CheckCircle, ArrowLeft, Shield, Edit3, Save, Eye } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import Layout from '@/components/Layout';
export default function EmailTest() {
  const [testEmail, setTestEmail] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [editingContent, setEditingContent] = useState('');
  const [editingTitle, setEditingTitle] = useState('');
  const [editingPreheader, setEditingPreheader] = useState('');
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // Fetch email templates
  const { data: templates, isLoading: templatesLoading } = useQuery({
    queryKey: ['/api/admin/email/templates'],
    enabled: true
  });

  // Update editing fields when template is selected
  useEffect(() => {
    if (selectedTemplate && templates && typeof templates === 'object' && selectedTemplate in templates) {
      const template = (templates as any)[selectedTemplate];
      setEditingContent(template?.content || '');
      setEditingTitle(template?.title || '');
      setEditingPreheader(template?.preheader || '');
    }
  }, [selectedTemplate, templates]);

  // Save template mutation
  const saveTemplateMutation = useMutation({
    mutationFn: ({ templateType, content, title, preheader }: { 
      templateType: string; 
      content: string; 
      title: string; 
      preheader: string;
    }) =>
      fetch(`/api/admin/email/templates/${templateType}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, title, preheader }),
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Template Updated",
        description: "Email template has been saved successfully!",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Save Failed",
        description: error.message || "Failed to save email template",
      });
    },
  });

  // Helper functions
  const handleSaveTemplate = () => {
    if (!selectedTemplate) {
      toast({
        variant: "destructive",
        title: "No Template Selected",
        description: "Please select a template to save",
      });
      return;
    }

    saveTemplateMutation.mutate({
      templateType: selectedTemplate,
      content: editingContent,
      title: editingTitle,
      preheader: editingPreheader
    });
  };

  const getTemplateDisplayName = (key: string) => {
    const names: Record<string, string> = {
      welcome: 'Welcome Email',
      verification: 'Email Verification',
      reward: 'Reward Email', 
      completion: 'Collection Completion'
    };
    return names[key] || key;
  };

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
      console.log('Sending verification test request to:', '/api/email-test/verification');
      const response = await fetch('/api/email-test/verification', {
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

          {/* Email Template Editor */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Edit3 className="h-5 w-5" />
                Email Template Editor
              </CardTitle>
              <CardDescription>
                Select and modify email templates used throughout the application
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Template Selection */}
                <div className="space-y-2">
                  <Label htmlFor="templateSelect">Select Template</Label>
                  <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a template to edit" />
                    </SelectTrigger>
                    <SelectContent>
                      {templatesLoading ? (
                        <SelectItem value="loading">Loading templates...</SelectItem>
                      ) : templates ? (
                        Object.keys(templates).map((key) => (
                          <SelectItem key={key} value={key}>
                            {getTemplateDisplayName(key)}
                          </SelectItem>
                        ))
                      ) : (
                        <SelectItem value="error">Failed to load templates</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>

                {/* Template Editor */}
                {selectedTemplate && (
                  <Tabs defaultValue="edit" className="w-full">
                    <TabsList className="grid w-full grid-cols-2">
                      <TabsTrigger value="edit" className="flex items-center gap-2">
                        <Edit3 className="h-4 w-4" />
                        Edit
                      </TabsTrigger>
                      <TabsTrigger value="preview" className="flex items-center gap-2">
                        <Eye className="h-4 w-4" />
                        Preview
                      </TabsTrigger>
                    </TabsList>
                    
                    <TabsContent value="edit" className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="emailTitle">Email Title</Label>
                        <Input
                          id="emailTitle"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          placeholder="Email subject line"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="emailPreheader">Preheader Text</Label>
                        <Input
                          id="emailPreheader"
                          value={editingPreheader}
                          onChange={(e) => setEditingPreheader(e.target.value)}
                          placeholder="Preview text that appears in email clients"
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="emailContent">Email Content (HTML)</Label>
                        <Textarea
                          id="emailContent"
                          value={editingContent}
                          onChange={(e) => setEditingContent(e.target.value)}
                          placeholder="Enter email HTML content..."
                          className="min-h-[300px] font-mono text-sm"
                        />
                      </div>
                      
                      <div className="flex gap-2">
                        <Button 
                          onClick={handleSaveTemplate}
                          disabled={saveTemplateMutation.isPending}
                          className="flex items-center gap-2"
                        >
                          <Save className="h-4 w-4" />
                          {saveTemplateMutation.isPending ? "Saving..." : "Save Template"}
                        </Button>
                      </div>
                    </TabsContent>
                    
                    <TabsContent value="preview" className="space-y-4">
                      <div className="border rounded-lg p-4 bg-gray-50 dark:bg-gray-900">
                        <div className="space-y-2 mb-4">
                          <div className="text-sm font-medium">Subject: {editingTitle}</div>
                          <div className="text-xs text-gray-600 dark:text-gray-400">Preheader: {editingPreheader}</div>
                        </div>
                        <div 
                          className="border rounded bg-white dark:bg-gray-800 p-4 max-h-[400px] overflow-y-auto"
                          dangerouslySetInnerHTML={{ __html: editingContent }}
                        />
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">
                        Note: This is a basic preview. Actual email rendering may vary across email clients.
                      </div>
                    </TabsContent>
                  </Tabs>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}