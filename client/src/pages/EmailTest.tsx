import { useState, useEffect, useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Mail, Send, CheckCircle, ArrowLeft, Shield, Edit3, Save, Eye, Bold, Italic, Underline as UnderlineIcon, AlignLeft, AlignCenter, AlignRight, List, ListOrdered, Link as LinkIcon, Plus, Palette, Type, Megaphone, Settings, Clock, Play, Pause, Trash2, Calendar, Users, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import { default as UnderlineExtension } from '@tiptap/extension-underline';
import TextStyle from '@tiptap/extension-text-style';
import Color from '@tiptap/extension-color';
import LinkExtension from '@tiptap/extension-link';
import Layout from '@/components/Layout';
export default function EmailTest() {
  const [testEmail, setTestEmail] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [editingContent, setEditingContent] = useState('');
  const [editingTitle, setEditingTitle] = useState('');
  const [editingPreheader, setEditingPreheader] = useState('');
  const [editingTemplateName, setEditingTemplateName] = useState('');
  const [selectedAnnouncementTemplate, setSelectedAnnouncementTemplate] = useState('');
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  
  // Email job queue state
  const [emailJobs, setEmailJobs] = useState<any[]>([]);
  const [scheduledTemplate, setScheduledTemplate] = useState('');
  const [scheduledDateTime, setScheduledDateTime] = useState('');
  const websocketRef = useRef<WebSocket | null>(null);
  
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // WebSocket connection for real-time email job updates
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws/email-jobs`;
    
    const ws = new WebSocket(wsUrl);
    websocketRef.current = ws;

    ws.onopen = () => {
      console.log('Connected to email jobs WebSocket');
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        
        if (message.type === 'initialJobs') {
          setEmailJobs(message.data || []);
        } else if (message.type === 'emailJobUpdate') {
          const jobData = message.data;
          
          if (jobData.deleted) {
            setEmailJobs(prev => prev.filter(job => job.id !== jobData.id));
          } else {
            setEmailJobs(prev => {
              const existingIndex = prev.findIndex(job => job.id === jobData.id);
              if (existingIndex >= 0) {
                const updated = [...prev];
                updated[existingIndex] = jobData;
                return updated;
              } else {
                return [jobData, ...prev];
              }
            });
          }
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    ws.onclose = () => {
      console.log('Disconnected from email jobs WebSocket');
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    return () => {
      if (websocketRef.current) {
        websocketRef.current.close();
      }
    };
  }, []);

  // Fetch initial email jobs
  const { data: initialJobs } = useQuery({
    queryKey: ['/api/admin/email-jobs'],
    queryFn: () => fetch('/api/admin/email-jobs').then(res => res.json())
  });

  // Update email jobs when data is fetched
  useEffect(() => {
    if (initialJobs) {
      setEmailJobs(initialJobs);
    }
  }, [initialJobs]);

  // Create scheduled email job mutation
  const createEmailJobMutation = useMutation({
    mutationFn: ({ templateKey, templateName, scheduledAt }: any) =>
      fetch('/api/admin/email-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateKey, templateName, scheduledAt }),
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Email Job Scheduled",
        description: "Your email campaign has been scheduled successfully!",
      });
      setScheduledTemplate('');
      setScheduledDateTime('');
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Scheduling Failed",
        description: error.message || "Failed to schedule email job",
      });
    },
  });

  // Delete email job mutation
  const deleteEmailJobMutation = useMutation({
    mutationFn: (jobId: string) =>
      fetch(`/api/admin/email-jobs/${jobId}`, {
        method: 'DELETE',
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Job Deleted",
        description: "Email job has been deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Deletion Failed",
        description: error.message || "Failed to delete email job",
      });
    },
  });

  // Format date for Eastern Time display
  const formatEasternTime = (date: any) => {
    if (!date) return 'N/A';
    
    const dateObj = date.toDate ? date.toDate() : new Date(date);
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(dateObj);
  };

  // Get current Eastern Time for datetime-local input
  const getCurrentEasternTime = () => {
    const now = new Date();
    const easternTime = new Date(now.toLocaleString("en-US", {timeZone: "America/New_York"}));
    easternTime.setMinutes(easternTime.getMinutes() + 5); // Default to 5 minutes from now
    
    const year = easternTime.getFullYear();
    const month = String(easternTime.getMonth() + 1).padStart(2, '0');
    const day = String(easternTime.getDate()).padStart(2, '0');
    const hours = String(easternTime.getHours()).padStart(2, '0');
    const minutes = String(easternTime.getMinutes()).padStart(2, '0');
    
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  // Handle scheduling email job
  const handleScheduleEmailJob = () => {
    if (!scheduledTemplate || !scheduledDateTime) {
      toast({
        variant: "destructive",
        title: "Missing Information",
        description: "Please select a template and schedule time",
      });
      return;
    }

    // Convert local datetime to UTC for API
    const localDate = new Date(scheduledDateTime);
    const utcDate = new Date(localDate.getTime() - (localDate.getTimezoneOffset() * 60000));
    
    const template = templates && (templates as any)[scheduledTemplate];
    const templateName = template?.contentTitle || getTemplateDisplayName(scheduledTemplate);

    createEmailJobMutation.mutate({
      templateKey: scheduledTemplate,
      templateName,
      scheduledAt: utcDate.toISOString()
    });
  };

  // Get status badge variant
  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'scheduled': return 'secondary';
      case 'running': return 'default';
      case 'completed': return 'secondary';
      case 'failed': return 'destructive';
      default: return 'secondary';
    }
  };

  // Helper functions for editor actions
  const addLink = () => {
    const url = window.prompt('Enter the URL:');
    if (url && editor) {
      editor.chain().focus().setLink({ href: url }).run();
    }
  };

  const addButton = () => {
    const text = window.prompt('Enter button text:');
    if (!text) return;
    
    const url = window.prompt('Enter button URL:');
    if (!url) return;

    const buttonHTML = `<div style="text-align: center; margin: 32px 0;">
      <a href="${url}" 
         style="display: inline-block; background-color: #173075; color: #ffffff; text-decoration: none; padding: 16px 32px; border-radius: 6px; font-weight: 600; font-size: 18px;">
        ${text}
      </a>
    </div>`;
    
    // Add button HTML to the current content and update both editor and state
    const currentContent = editingContent || '';
    const newContent = currentContent + '\n\n' + buttonHTML;
    
    setEditingContent(newContent);
    if (editor) {
      editor.commands.setContent(newContent);
    }
  };

  // Brand colors used across website and emails
  const brandColors = [
    '#173075', // Navy blue
    '#ffffff', // White
    '#000000', // Black
    '#333333', // Dark gray
    '#6c757d', // Medium gray
    '#f8f9fa', // Light gray
    '#e9ecef', // Border gray
  ];

  // Rich text editor for WYSIWYG editing
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Allow HTML preservation
        paragraph: {
          HTMLAttributes: {
            style: null,
          },
        },
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      UnderlineExtension,
      TextStyle,
      Color,
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: {
          style: null,
        },
      }),
    ],
    content: editingContent,
    onUpdate: ({ editor }) => {
      setEditingContent(editor.getHTML());
    },
    parseOptions: {
      preserveWhitespace: 'full',
    },
  });

  // Fetch email templates
  const { data: templates, isLoading: templatesLoading } = useQuery({
    queryKey: ['/api/admin/email/templates'],
    enabled: true
  });

  // Update editing fields when template is selected
  useEffect(() => {
    if (selectedTemplate && templates) {
      if (selectedTemplate === 'new') {
        // Clear all fields for new template creation
        setEditingContent('');
        setEditingTitle('');
        setEditingPreheader('');
        setEditingTemplateName('');
        
        // Clear the rich text editor content
        if (editor) {
          editor.commands.setContent('');
        }
      } else if (typeof templates === 'object' && selectedTemplate in templates) {
        const template = (templates as any)[selectedTemplate];
        const content = template?.content || '';
        setEditingContent(content);
        setEditingTitle(template?.title || '');
        setEditingPreheader(template?.preheader || '');
        setEditingTemplateName(template?.displayName || getTemplateDisplayName(selectedTemplate));
        
        // Update the rich text editor content
        if (editor && content !== editor.getHTML()) {
          editor.commands.setContent(content);
        }
      }
    }
  }, [selectedTemplate, templates, editor]);

  // Save template mutation
  const saveTemplateMutation = useMutation({
    mutationFn: ({ templateType, content, title, preheader, templateName }: { 
      templateType: string; 
      content: string; 
      title: string; 
      preheader: string;
      templateName: string;
    }) =>
      fetch(`/api/admin/email/templates/${templateType}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, title, preheader, templateName }),
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Template Updated",
        description: "Email template has been saved successfully!",
      });
      // Refresh the templates dropdown to show updated names
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/templates'] });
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

    if (selectedTemplate === 'new') {
      // For new templates, require all fields
      if (!editingTemplateName || !editingTitle) {
        toast({
          variant: "destructive",
          title: "Required Fields Missing",
          description: "Please fill in template name and subject line for new templates",
        });
        return;
      }
      
      // Generate a template key from the template name
      const templateKey = editingTemplateName.toLowerCase().replace(/[^a-z0-9]/g, '_');
      
      saveTemplateMutation.mutate({
        templateType: templateKey,
        content: editingContent,
        title: editingTitle,
        preheader: editingPreheader,
        templateName: editingTemplateName
      });
    } else {
      saveTemplateMutation.mutate({
        templateType: selectedTemplate,
        content: editingContent,
        title: editingTitle,
        preheader: editingPreheader,
        templateName: editingTemplateName
      });
    }
  };

  const getTemplateDisplayName = (key: string) => {
    if (templates && typeof templates === 'object' && key in templates) {
      const template = (templates as any)[key];
      return template?.displayName || key;
    }
    
    // Fallback to hardcoded names if template not found in database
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

  // Unified test email mutation that handles all template types
  const sendTemplateTestMutation = useMutation({
    mutationFn: ({ templateType, email }: { templateType: string; email: string }) =>
      fetch('/api/admin/email/send-template-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateType, email }),
      }).then(res => res.json()),
    onSuccess: (data, variables) => {
      toast({
        title: "Test Email Sent",
        description: `${getTemplateDisplayName(variables.templateType)} sent successfully to ${variables.email}`,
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

  // Migration mutation for announcements preference
  const migrationMutation = useMutation({
    mutationFn: () =>
      fetch('/api/admin/migrate-announcements-preference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      }).then(res => res.json()),
    onSuccess: (data) => {
      toast({
        title: "Migration Complete",
        description: `Updated ${data.updated} users, skipped ${data.skipped} users`,
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Migration Failed",
        description: error.message || "Failed to run migration",
      });
    },
  });

  // Bulk announcement email mutation
  const sendAnnouncementMutation = useMutation({
    mutationFn: (templateType: string) =>
      fetch('/api/admin/email/send-announcement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateType }),
      }).then(res => res.json()),
    onSuccess: (data) => {
      toast({
        title: "Announcement Sent",
        description: `Email announcement sent successfully to ${data.sentCount || 'all'} users`,
      });
      setSelectedAnnouncementTemplate('');
      setShowConfirmationModal(false);
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Announcement Failed",
        description: error.message || "Failed to send announcement email",
      });
      setShowConfirmationModal(false);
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

  const [selectedTestTemplate, setSelectedTestTemplate] = useState('');

  const handleSendTemplateTest = () => {
    if (!testEmail) {
      toast({
        variant: "destructive",
        title: "Email Required",
        description: "Please enter an email address",
      });
      return;
    }
    if (!selectedTestTemplate) {
      toast({
        variant: "destructive",
        title: "Template Required", 
        description: "Please select a template to test",
      });
      return;
    }
    sendTemplateTestMutation.mutate({ templateType: selectedTestTemplate, email: testEmail });
  };

  const handleAnnouncementSubmit = () => {
    if (!selectedAnnouncementTemplate) {
      toast({
        variant: "destructive",
        title: "Template Required",
        description: "Please select a template for the announcement",
      });
      return;
    }
    setShowConfirmationModal(true);
  };

  const confirmAnnouncementSend = () => {
    sendAnnouncementMutation.mutate(selectedAnnouncementTemplate);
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

          {/* Migration Tool */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                User Migration
              </CardTitle>
              <CardDescription>
                Add the "announcements" email preference to existing users who don't have it yet.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="text-sm text-gray-600 dark:text-gray-400">
                  <p>This migration will:</p>
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>Add "announcements" preference to users missing it</li>
                    <li>Default existing users to opted-in for announcements</li>
                    <li>Skip users who already have the preference</li>
                  </ul>
                </div>
                
                <Button
                  onClick={() => migrationMutation.mutate()}
                  disabled={migrationMutation.isPending}
                  className="w-full sm:w-auto"
                  variant="outline"
                >
                  {migrationMutation.isPending ? "Running Migration..." : "Run Announcements Migration"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Consolidated Template Test Email */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="h-5 w-5" />
                Send Template Test Email
              </CardTitle>
              <CardDescription>
                Select an email template and send a test to verify delivery and formatting
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="templateTestSelect">Email Template</Label>
                  <Select value={selectedTestTemplate} onValueChange={setSelectedTestTemplate}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a template to test" />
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

                <div className="space-y-2">
                  <Label htmlFor="testEmail">Recipient Email</Label>
                  <Input
                    id="testEmail"
                    type="email"
                    placeholder="test@example.com"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                  />
                </div>
                
                <Button 
                  onClick={handleSendTemplateTest}
                  disabled={sendTemplateTestMutation.isPending || !selectedTestTemplate || !testEmail}
                  className="w-full sm:w-auto"
                >
                  {sendTemplateTestMutation.isPending ? "Sending..." : "Send Test Email"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Bulk Announcement Email */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Megaphone className="h-5 w-5" />
                Send Announcement to All Users
              </CardTitle>
              <CardDescription>
                Send a template-based email announcement to all active users in the system
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="announcementTemplateSelect">Email Template</Label>
                  <Select value={selectedAnnouncementTemplate} onValueChange={setSelectedAnnouncementTemplate}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a template for announcement" />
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
                
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                  <div className="flex items-start gap-2">
                    <Shield className="h-5 w-5 text-yellow-600 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-yellow-800">
                        Mass Email Warning
                      </p>
                      <p className="text-sm text-yellow-700">
                        This will send the selected email template to all active users in the system. 
                        Please verify the template content before proceeding.
                      </p>
                    </div>
                  </div>
                </div>
                
                <Button 
                  onClick={handleAnnouncementSubmit}
                  disabled={sendAnnouncementMutation.isPending || !selectedAnnouncementTemplate}
                  className="w-full sm:w-auto"
                >
                  {sendAnnouncementMutation.isPending ? "Sending..." : "Send Announcement to All Users"}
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
                        <>
                          <SelectItem value="new" className="text-blue-600 font-medium">
                            + Add New Template
                          </SelectItem>
                          {Object.keys(templates).map((key) => (
                            <SelectItem key={key} value={key}>
                              {getTemplateDisplayName(key)}
                            </SelectItem>
                          ))}
                        </>
                      ) : (
                        <SelectItem value="error">Failed to load templates</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>

                {/* Template Editor */}
                {selectedTemplate && (
                  <div className="w-full space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="templateName">Template Name</Label>
                      <Input
                        id="templateName"
                        value={editingTemplateName}
                        onChange={(e) => setEditingTemplateName(e.target.value)}
                        placeholder="Display name for this template"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="emailTitle">Subject</Label>
                      <Input
                        id="emailTitle"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        placeholder="Email subject line"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="emailPreheader">Preview Text</Label>
                      <Input
                        id="emailPreheader"
                        value={editingPreheader}
                        onChange={(e) => setEditingPreheader(e.target.value)}
                        placeholder="Preview text that appears in email clients"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="emailContent">Email Content (HTML)</Label>
                      
                      <Tabs defaultValue="edit" className="w-full">
                        <TabsList className="grid w-full grid-cols-2">
                          <TabsTrigger value="edit" className="flex items-center gap-2">
                            <Edit3 className="h-4 w-4" />
                            HTML
                          </TabsTrigger>
                          <TabsTrigger value="preview" className="flex items-center gap-2">
                            <Eye className="h-4 w-4" />
                            Preview
                          </TabsTrigger>
                        </TabsList>
                        
                        <TabsContent value="edit" className="mt-2">
                          <Textarea
                            id="emailContent"
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            placeholder="Enter email HTML content..."
                            className="min-h-[300px] font-mono text-sm"
                          />
                        </TabsContent>
                        
                        <TabsContent value="preview" className="mt-2">
                          <div className="border rounded-lg bg-white dark:bg-gray-800">
                            {/* Rich Text Editor Toolbar */}
                            {editor && (
                              <div className="border-b p-2 space-y-2">
                                {/* First Row: Text Formatting */}
                                <div className="flex flex-wrap gap-1">
                                  {/* Font Type Dropdown */}
                                  <Select
                                    value={editor.isActive('heading', { level: 1 }) ? 'h1' : 
                                           editor.isActive('heading', { level: 2 }) ? 'h2' : 
                                           editor.isActive('heading', { level: 3 }) ? 'h3' : 'p'}
                                    onValueChange={(value) => {
                                      if (value === 'p') {
                                        editor.chain().focus().setParagraph().run();
                                      } else if (value === 'h1') {
                                        editor.chain().focus().toggleHeading({ level: 1 }).run();
                                      } else if (value === 'h2') {
                                        editor.chain().focus().toggleHeading({ level: 2 }).run();
                                      } else if (value === 'h3') {
                                        editor.chain().focus().toggleHeading({ level: 3 }).run();
                                      }
                                    }}
                                  >
                                    <SelectTrigger className="h-8 w-24">
                                      <Type className="h-3 w-3 mr-1" />
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="p">Paragraph</SelectItem>
                                      <SelectItem value="h1">Heading 1</SelectItem>
                                      <SelectItem value="h2">Heading 2</SelectItem>
                                      <SelectItem value="h3">Heading 3</SelectItem>
                                    </SelectContent>
                                  </Select>

                                  <div className="w-px h-8 bg-gray-300 mx-1" />
                                  
                                  <Button
                                    type="button"
                                    variant={editor.isActive('bold') ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => editor.chain().focus().toggleBold().run()}
                                  >
                                    <Bold className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant={editor.isActive('italic') ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => editor.chain().focus().toggleItalic().run()}
                                  >
                                    <Italic className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant={editor.isActive('underline') ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => editor.chain().focus().toggleUnderline().run()}
                                  >
                                    <UnderlineIcon className="h-4 w-4" />
                                  </Button>

                                  {/* Color Picker */}
                                  <Select
                                    onValueChange={(color) => {
                                      editor.chain().focus().setColor(color).run();
                                    }}
                                  >
                                    <SelectTrigger className="h-8 w-12">
                                      <Palette className="h-3 w-3" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {brandColors.map((color) => (
                                        <SelectItem key={color} value={color}>
                                          <div className="flex items-center gap-2">
                                            <div 
                                              className="w-4 h-4 rounded border" 
                                              style={{ backgroundColor: color }}
                                            />
                                            {color}
                                          </div>
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>

                                {/* Second Row: Alignment, Lists, Links */}
                                <div className="flex flex-wrap gap-1">
                                  <Button
                                    type="button"
                                    variant={editor.isActive({ textAlign: 'left' }) ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => editor.chain().focus().setTextAlign('left').run()}
                                  >
                                    <AlignLeft className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant={editor.isActive({ textAlign: 'center' }) ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => editor.chain().focus().setTextAlign('center').run()}
                                  >
                                    <AlignCenter className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant={editor.isActive({ textAlign: 'right' }) ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => editor.chain().focus().setTextAlign('right').run()}
                                  >
                                    <AlignRight className="h-4 w-4" />
                                  </Button>

                                  <div className="w-px h-8 bg-gray-300 mx-1" />

                                  <Button
                                    type="button"
                                    variant={editor.isActive('bulletList') ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => editor.chain().focus().toggleBulletList().run()}
                                  >
                                    <List className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant={editor.isActive('orderedList') ? 'default' : 'outline'}
                                    size="sm"
                                    onClick={() => editor.chain().focus().toggleOrderedList().run()}
                                  >
                                    <ListOrdered className="h-4 w-4" />
                                  </Button>

                                  <div className="w-px h-8 bg-gray-300 mx-1" />

                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={addLink}
                                  >
                                    <LinkIcon className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={addButton}
                                  >
                                    <Plus className="h-4 w-4" />
                                    Button
                                  </Button>
                                </div>
                              </div>
                            )}
                            
                            {/* Rich Text Editor Content */}
                            <div className="p-4">
                              <div className="space-y-2 mb-4 text-sm text-gray-600 dark:text-gray-400">
                                <div>Subject: {editingTitle}</div>
                                <div>Preview: {editingPreheader}</div>
                              </div>
                              <div className="border rounded p-4 min-h-[300px] prose prose-sm max-w-none">
                                <style>
                                  {`
                                    .ProseMirror div[style*="text-align: center"] a[style*="background-color: #173075"] {
                                      display: inline-block !important;
                                      background-color: #173075 !important;
                                      color: #ffffff !important;
                                      text-decoration: none !important;
                                      padding: 16px 32px !important;
                                      border-radius: 6px !important;
                                      font-weight: 600 !important;
                                      font-size: 18px !important;
                                    }
                                    .ProseMirror div[style*="text-align: center"] {
                                      text-align: center !important;
                                      margin: 32px 0 !important;
                                    }
                                  `}
                                </style>
                                <EditorContent editor={editor} />
                              </div>
                            </div>
                          </div>
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-2">
                            Use the formatting toolbar above to edit your email like a word document. Changes sync automatically with the HTML code.
                          </div>
                        </TabsContent>
                      </Tabs>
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
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Confirmation Modal */}
      <Dialog open={showConfirmationModal} onOpenChange={setShowConfirmationModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-red-600" />
              Confirm Mass Email Send
            </DialogTitle>
            <DialogDescription>
              You are about to send the "{getTemplateDisplayName(selectedAnnouncementTemplate)}" email template to all active users in the system.
            </DialogDescription>
          </DialogHeader>
          
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 my-4">
            <div className="flex items-start gap-2">
              <Shield className="h-5 w-5 text-red-600 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-red-800">
                  Warning: This action cannot be undone
                </p>
                <p className="text-sm text-red-700">
                  This will send an email to every active user in the database. Please ensure:
                </p>
                <ul className="text-sm text-red-700 mt-2 list-disc list-inside">
                  <li>The template content is correct and ready for production</li>
                  <li>The subject line and preview text are appropriate</li>
                  <li>You have approval for this mass communication</li>
                </ul>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowConfirmationModal(false)}
              disabled={sendAnnouncementMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmAnnouncementSend}
              disabled={sendAnnouncementMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {sendAnnouncementMutation.isPending ? "Sending..." : "Send to All Users"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Email Job Queue Management */}
      <Tabs defaultValue="testing" className="w-full mt-8">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="testing">Email Testing</TabsTrigger>
          <TabsTrigger value="queue">Email Job Queue</TabsTrigger>
        </TabsList>
        
        <TabsContent value="queue" className="space-y-6 mt-6">
          {/* Schedule New Email Job */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Schedule Email Campaign
              </CardTitle>
              <CardDescription>
                Schedule an email template to be sent to all users with announcements enabled
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="scheduledTemplate">Email Template</Label>
                    <Select value={scheduledTemplate} onValueChange={setScheduledTemplate}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a template" />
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

                  <div className="space-y-2">
                    <Label htmlFor="scheduledDateTime">Schedule Time (Eastern Time)</Label>
                    <Input
                      id="scheduledDateTime"
                      type="datetime-local"
                      value={scheduledDateTime}
                      onChange={(e) => setScheduledDateTime(e.target.value)}
                      min={getCurrentEasternTime()}
                    />
                    <p className="text-xs text-gray-500">
                      Times are in Eastern Time (New York). Minimum 5 minutes from now.
                    </p>
                  </div>
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-start gap-2">
                    <Users className="h-5 w-5 text-blue-600 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-blue-800">
                        Scheduled Email Information
                      </p>
                      <p className="text-sm text-blue-700">
                        This will send the selected template to all active users who have announcements enabled in their email preferences.
                      </p>
                    </div>
                  </div>
                </div>

                <Button 
                  onClick={handleScheduleEmailJob}
                  disabled={createEmailJobMutation.isPending || !scheduledTemplate || !scheduledDateTime}
                  className="w-full sm:w-auto"
                >
                  {createEmailJobMutation.isPending ? "Scheduling..." : "Schedule Email Campaign"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Email Jobs List */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Email Job History & Status
              </CardTitle>
              <CardDescription>
                Track all past, current, and scheduled email campaigns with real-time progress
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                {emailJobs.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>No email jobs found</p>
                    <p className="text-sm">Schedule your first email campaign above</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {emailJobs.map((job) => (
                      <Card key={job.id} className="border">
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-2">
                                <h4 className="font-medium">{job.templateName}</h4>
                                <Badge variant={getStatusBadgeVariant(job.status)}>
                                  {job.status === 'scheduled' && <Clock className="h-3 w-3 mr-1" />}
                                  {job.status === 'running' && <Play className="h-3 w-3 mr-1" />}
                                  {job.status === 'completed' && <CheckCircle2 className="h-3 w-3 mr-1" />}
                                  {job.status === 'failed' && <AlertCircle className="h-3 w-3 mr-1" />}
                                  {job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                                </Badge>
                                {job.retryOfJobId && (
                                  <Badge variant="outline" className="text-xs">
                                    Retry
                                  </Badge>
                                )}
                              </div>
                              
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm text-gray-600">
                                <div>
                                  <p className="font-medium">Created:</p>
                                  <p>{formatEasternTime(job.createdAt)}</p>
                                </div>
                                <div>
                                  <p className="font-medium">Scheduled:</p>
                                  <p>{formatEasternTime(job.scheduledAt)}</p>
                                </div>
                                <div>
                                  <p className="font-medium">Recipients:</p>
                                  <p>{job.totalUsers} users</p>
                                </div>
                                <div>
                                  <p className="font-medium">Progress:</p>
                                  <p>{job.sentCount || 0} sent, {job.failedCount || 0} failed</p>
                                </div>
                              </div>

                              {/* Real-time Progress Bar for Running Jobs */}
                              {job.status === 'running' && job.totalUsers > 0 && (
                                <div className="mt-3">
                                  <div className="flex justify-between text-sm mb-1">
                                    <span>Sending Progress</span>
                                    <span>{Math.round(((job.sentCount + job.failedCount) / job.totalUsers) * 100)}%</span>
                                  </div>
                                  <Progress 
                                    value={((job.sentCount + job.failedCount) / job.totalUsers) * 100} 
                                    className="h-2"
                                  />
                                  <p className="text-xs text-gray-500 mt-1">
                                    {job.sentCount + job.failedCount} of {job.totalUsers} emails processed
                                  </p>
                                </div>
                              )}

                              {/* Completion Summary */}
                              {job.status === 'completed' && (
                                <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded text-sm">
                                  <p className="text-green-800">
                                    ✓ Campaign completed: {job.sentCount} emails sent successfully
                                    {job.failedCount > 0 && `, ${job.failedCount} failed`}
                                  </p>
                                  {job.completedAt && (
                                    <p className="text-green-600 text-xs">
                                      Finished: {formatEasternTime(job.completedAt)}
                                    </p>
                                  )}
                                </div>
                              )}

                              {/* Failure Summary */}
                              {job.status === 'failed' && (
                                <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded text-sm">
                                  <p className="text-red-800">
                                    ✗ Campaign failed: {job.failedCount || 0} emails failed to send
                                  </p>
                                </div>
                              )}
                            </div>

                            {/* Action Buttons */}
                            <div className="flex gap-2">
                              {job.status === 'scheduled' && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => deleteEmailJobMutation.mutate(job.id)}
                                  disabled={deleteEmailJobMutation.isPending}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Layout>
  );
}