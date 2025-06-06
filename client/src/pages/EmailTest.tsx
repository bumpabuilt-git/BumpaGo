import { useState, useEffect } from 'react';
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
import { Mail, Send, CheckCircle, ArrowLeft, Shield, Edit3, Save, Eye, Bold, Italic, Underline as UnderlineIcon, AlignLeft, AlignCenter, AlignRight, List, ListOrdered, Link as LinkIcon, Plus, Palette, Type, Megaphone, Settings, Calendar, Clock, X, Trash2, Edit } from 'lucide-react';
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
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledHour, setScheduledHour] = useState('12');
  const [scheduledMinute, setScheduledMinute] = useState('00');
  const [scheduledPeriod, setScheduledPeriod] = useState('PM');
  const [sendImmediately, setSendImmediately] = useState(true);
  const [testMode, setTestMode] = useState(false);
  const [editingJob, setEditingJob] = useState<string | null>(null);
  const [editingJobTemplate, setEditingJobTemplate] = useState('');
  const [editingJobDate, setEditingJobDate] = useState('');
  const [editingJobHour, setEditingJobHour] = useState('12');
  const [editingJobMinute, setEditingJobMinute] = useState('00');
  const [editingJobPeriod, setEditingJobPeriod] = useState('PM');
  const [jobToDelete, setJobToDelete] = useState<string | null>(null);
  const [jobProgress, setJobProgress] = useState<{[jobId: string]: {sent: number, total: number, status: string}}>({});
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  // WebSocket connection for real-time progress updates
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const socket = new WebSocket(wsUrl);

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'job-progress') {
          setJobProgress(prev => ({
            ...prev,
            [data.jobId]: {
              sent: data.sent,
              total: data.total,
              status: data.status
            }
          }));
        }
      } catch (error) {
        console.error('WebSocket message parsing error:', error);
      }
    };

    socket.onclose = () => {
      console.log('WebSocket connection closed');
    };

    socket.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    return () => {
      socket.close();
    };
  }, []);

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

  // Fetch email jobs
  const { data: emailJobs, isLoading: jobsLoading } = useQuery({
    queryKey: ['/api/admin/email/jobs'],
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  // Fetch user count for announcement confirmation
  const { data: userCount, isLoading: userCountLoading } = useQuery({
    queryKey: ['/api/admin/users/count'],
    enabled: showScheduleModal, // Only fetch when modal is open
  });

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

  // Unified test email mutation that handles all template types from EmailTemplates collection
  const sendTemplateTestMutation = useMutation({
    mutationFn: ({ templateKey, email }: { templateKey: string; email: string }) =>
      fetch('/api/admin/email/send-template-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateKey, email }),
      }).then(res => res.json()),
    onSuccess: (data, variables) => {
      toast({
        title: "Test Email Sent",
        description: `Template '${variables.templateKey}' sent successfully to ${variables.email}`,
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

  // Schedule announcement email mutation - uses job queue system
  const scheduleAnnouncementMutation = useMutation({
    mutationFn: ({ templateKey, templateName, scheduledAt }: { 
      templateKey: string; 
      templateName: string; 
      scheduledAt?: string;
    }) => {
      return fetch('/api/admin/email/schedule-announcement', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateKey, templateName, scheduledAt }),
      }).then(res => res.json());
    },
    onSuccess: (data) => {
      toast({
        title: "Announcement Scheduled",
        description: `Email announcement scheduled successfully`,
      });
      setSelectedAnnouncementTemplate('');
      setShowScheduleModal(false);
      setSendImmediately(true);
      setScheduledDate('');
      setScheduledHour('12');
      setScheduledMinute('00');
      setScheduledPeriod('PM');
      // Refresh jobs list
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/jobs'] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Scheduling Failed",
        description: error.message || "Failed to schedule announcement email",
      });
    },
  });

  // Update email job mutation
  const updateJobMutation = useMutation({
    mutationFn: ({ jobId, updates }: { jobId: string; updates: any }) => {
      return fetch(`/api/admin/email/jobs/${jobId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      }).then(res => res.json());
    },
    onSuccess: () => {
      toast({
        title: "Job Updated",
        description: "Email job updated successfully",
      });
      setEditingJob(null);
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/jobs'] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: error.message || "Failed to update email job",
      });
    },
  });

  // Delete email job mutation
  const deleteJobMutation = useMutation({
    mutationFn: (jobId: string) => {
      return fetch(`/api/admin/email/jobs/${jobId}`, {
        method: 'DELETE',
      }).then(res => res.json());
    },
    onSuccess: () => {
      toast({
        title: "Job Cancelled",
        description: "Email job cancelled successfully",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/jobs'] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Cancellation Failed",
        description: error.message || "Failed to cancel email job",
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
    sendTemplateTestMutation.mutate({ templateKey: selectedTestTemplate, email: testEmail });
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
    setShowScheduleModal(true);
  };

  const confirmScheduleAnnouncement = () => {
    if (!selectedAnnouncementTemplate) return;
    
    const templateName = getTemplateDisplayName(selectedAnnouncementTemplate);
    let scheduledAt: string | undefined;
    
    if (!sendImmediately && scheduledDate && scheduledHour && scheduledMinute && scheduledPeriod) {
      // Convert 12-hour format to 24-hour format
      let hour24 = parseInt(scheduledHour);
      if (scheduledPeriod === 'AM' && hour24 === 12) {
        hour24 = 0;
      } else if (scheduledPeriod === 'PM' && hour24 !== 12) {
        hour24 += 12;
      }
      
      const timeString = `${hour24.toString().padStart(2, '0')}:${scheduledMinute}`;
      const dateTime = `${scheduledDate}T${timeString}:00`;
      const utcDate = new Date(dateTime);
      scheduledAt = utcDate.toISOString();
    }
    
    scheduleAnnouncementMutation.mutate({
      templateKey: selectedAnnouncementTemplate,
      templateName,
      scheduledAt
    });
  };

  // Inline editing functions
  const startEditingJob = (job: any) => {
    setEditingJob(job.id);
    setEditingJobTemplate(job.templateKey);
    
    // Parse the scheduled date/time
    const scheduledDate = new Date(job.scheduledAt);
    const localDate = scheduledDate.toLocaleDateString('en-CA'); // YYYY-MM-DD format
    let hours = scheduledDate.getHours();
    const minutes = scheduledDate.getMinutes();
    const period = hours >= 12 ? 'PM' : 'AM';
    
    if (hours > 12) hours -= 12;
    if (hours === 0) hours = 12;
    
    setEditingJobDate(localDate);
    setEditingJobHour(hours.toString());
    setEditingJobMinute(minutes.toString().padStart(2, '0'));
    setEditingJobPeriod(period);
  };

  const saveJobEdit = () => {
    if (!editingJobTemplate || !editingJobDate || !editingJobHour || !editingJobMinute || !editingJobPeriod) {
      toast({
        variant: "destructive",
        title: "Missing Fields",
        description: "Please fill in all fields",
      });
      return;
    }

    // Convert 12-hour format to 24-hour format
    let hour24 = parseInt(editingJobHour);
    if (editingJobPeriod === 'AM' && hour24 === 12) {
      hour24 = 0;
    } else if (editingJobPeriod === 'PM' && hour24 !== 12) {
      hour24 += 12;
    }
    
    const timeString = `${hour24.toString().padStart(2, '0')}:${editingJobMinute}`;
    const dateTime = `${editingJobDate}T${timeString}:00`;
    const utcDate = new Date(dateTime);
    const scheduledAt = utcDate.toISOString();

    const templateName = getTemplateDisplayName(editingJobTemplate);
    
    updateJobMutation.mutate({
      jobId: editingJob!,
      updates: {
        templateKey: editingJobTemplate,
        templateName,
        scheduledAt
      }
    });
  };

  const cancelJobEdit = () => {
    setEditingJob(null);
    setEditingJobTemplate('');
    setEditingJobDate('');
    setEditingJobHour('12');
    setEditingJobMinute('00');
    setEditingJobPeriod('PM');
  };

  // Confirmation functions for job deletion
  const confirmDeleteJob = (jobId: string) => {
    setJobToDelete(jobId);
  };

  const handleDeleteJob = () => {
    if (jobToDelete) {
      deleteJobMutation.mutate(jobToDelete);
      setJobToDelete(null);
    }
  };

  const cancelDeleteJob = () => {
    setJobToDelete(null);
  };

  const generateTimeSlots = () => {
    const slots = [];
    for (let hour = 0; hour < 24; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const time = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        const displayTime = new Date(`2000-01-01T${time}`).toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });
        slots.push({ value: time, label: displayTime });
      }
    }
    return slots;
  };

  const formatJobStatus = (status: string) => {
    switch (status) {
      case 'scheduled': return <Badge variant="outline">Scheduled</Badge>;
      case 'running': return <Badge variant="secondary">Running</Badge>;
      case 'completed': return <Badge variant="default">Completed</Badge>;
      case 'failed': return <Badge variant="destructive">Failed</Badge>;
      case 'retrying': return <Badge variant="secondary">Retrying</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatDateTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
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
                  disabled={scheduleAnnouncementMutation.isPending || !selectedAnnouncementTemplate}
                  className="w-full sm:w-auto"
                >
                  {scheduleAnnouncementMutation.isPending ? "Scheduling..." : "Schedule Announcement"}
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

          {/* Email Jobs Log */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Email Announcement Log
              </CardTitle>
              <CardDescription>
                View scheduled, running, and completed email announcements
              </CardDescription>
            </CardHeader>
            <CardContent>
              {jobsLoading ? (
                <div className="text-center py-4 text-muted-foreground">Loading email jobs...</div>
              ) : !emailJobs || (Array.isArray(emailJobs) && emailJobs.length === 0) ? (
                <div className="text-center py-4 text-muted-foreground">No email jobs found</div>
              ) : (
                <div className="space-y-3">
                  {(Array.isArray(emailJobs) ? emailJobs : []).map((job: any) => {
                    const progress = jobProgress[job.id];
                    return (
                      <div key={job.id} className="border rounded-lg p-4 space-y-2">
                        {editingJob === job.id ? (
                          // Inline editing mode
                          <div className="space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              <div className="space-y-2">
                                <Label>Email Template</Label>
                                <Select value={editingJobTemplate} onValueChange={setEditingJobTemplate}>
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
                                <Label>Date</Label>
                                <Input
                                  type="date"
                                  value={editingJobDate}
                                  onChange={(e) => setEditingJobDate(e.target.value)}
                                  min={new Date().toISOString().split('T')[0]}
                                />
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-2">
                              <Label className="text-sm">Time (Eastern):</Label>
                              <div className="flex items-center gap-1">
                                <Select value={editingJobHour} onValueChange={setEditingJobHour}>
                                  <SelectTrigger className="w-20">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {Array.from({ length: 12 }, (_, i) => {
                                      const hour = i + 1;
                                      return (
                                        <SelectItem key={hour} value={hour.toString()}>
                                          {hour.toString()}
                                        </SelectItem>
                                      );
                                    })}
                                  </SelectContent>
                                </Select>
                                <span className="text-sm text-muted-foreground">:</span>
                                <Select value={editingJobMinute} onValueChange={setEditingJobMinute}>
                                  <SelectTrigger className="w-20">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {['00', '15', '30', '45'].map((minute) => (
                                      <SelectItem key={minute} value={minute}>
                                        {minute}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Select value={editingJobPeriod} onValueChange={setEditingJobPeriod}>
                                  <SelectTrigger className="w-20">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="AM">AM</SelectItem>
                                    <SelectItem value="PM">PM</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                onClick={saveJobEdit}
                                disabled={updateJobMutation.isPending}
                                className="flex items-center gap-1"
                              >
                                <Save className="h-3 w-3" />
                                {updateJobMutation.isPending ? "Saving..." : "Save"}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={cancelJobEdit}
                                disabled={updateJobMutation.isPending}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        ) : (
                          // Display mode
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-medium">{job.templateName}</p>
                                  {job.testMode && (
                                    <Badge variant="secondary" className="text-xs">
                                      TEST MODE
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm text-muted-foreground">
                                  {formatDateTime(job.scheduledAt)}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {formatJobStatus(job.status)}
                              {job.status === 'scheduled' && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => startEditingJob(job)}
                                    disabled={updateJobMutation.isPending}
                                  >
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => confirmDeleteJob(job.id)}
                                    disabled={deleteJobMutation.isPending}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                        
                        {job.status === 'running' && progress && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <span>Sending emails...</span>
                              <span className="text-muted-foreground">
                                {progress.sent} of {progress.total}
                              </span>
                            </div>
                            <Progress 
                              value={progress.total > 0 ? (progress.sent / progress.total) * 100 : 0} 
                              className="h-2"
                            />
                          </div>
                        )}
                        
                        {(job.status === 'completed' || job.status === 'failed') && (
                          <div className="text-sm text-muted-foreground">
                            Sent: {job.sentCount || 0} | Failed: {job.failedCount || 0} | Total: {job.totalUsers || 0}
                          </div>
                        )}
                        
                        {job.retryOfJobId && (
                          <div className="text-sm text-amber-600">
                            Retry of previous failed job
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Schedule Announcement Modal */}
      <Dialog open={showScheduleModal} onOpenChange={setShowScheduleModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Schedule Email Announcement
            </DialogTitle>
            <DialogDescription>
              Schedule "{getTemplateDisplayName(selectedAnnouncementTemplate)}" to be sent to all active users.
              {userCountLoading ? (
                <span className="block mt-2 text-sm text-gray-600">Loading user count...</span>
              ) : userCount ? (
                <span className="block mt-2 text-sm font-medium text-blue-600">
                  This email will be sent to {userCount.activeUsers} active user{userCount.activeUsers !== 1 ? 's' : ''}.
                </span>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="space-y-4">
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <input
                    type="radio"
                    id="sendNow"
                    checked={sendImmediately}
                    onChange={(e) => setSendImmediately(e.target.checked)}
                    className="h-4 w-4"
                  />
                  <Label htmlFor="sendNow" className="text-sm font-medium">
                    Send immediately
                  </Label>
                </div>
                
                <div className="flex items-center space-x-2">
                  <input
                    type="radio"
                    id="scheduleFor"
                    checked={!sendImmediately}
                    onChange={(e) => setSendImmediately(!e.target.checked)}
                    className="h-4 w-4"
                  />
                  <Label htmlFor="scheduleFor" className="text-sm font-medium">
                    Schedule for later
                  </Label>
                </div>
              </div>


            </div>

            {!sendImmediately && (
              <div className="space-y-3 pl-6">
                <div className="space-y-2">
                  <Label htmlFor="scheduledDate">Date (Eastern Time)</Label>
                  <Input
                    id="scheduledDate"
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    min={(() => {
                      const now = new Date();
                      const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });
                      return formatter.format(now);
                    })()}
                  />
                </div>
                
                <div className="space-y-2">
                  <Label>Time (Eastern)</Label>
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <Label htmlFor="scheduledHour" className="text-xs text-gray-600">Hour</Label>
                      <Select value={scheduledHour} onValueChange={setScheduledHour}>
                        <SelectTrigger>
                          <SelectValue placeholder="Hour" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((hour) => (
                            <SelectItem key={hour} value={hour.toString().padStart(2, '0')}>
                              {hour}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-1">
                      <Label htmlFor="scheduledMinute" className="text-xs text-gray-600">Minute</Label>
                      <Select value={scheduledMinute} onValueChange={setScheduledMinute}>
                        <SelectTrigger>
                          <SelectValue placeholder="Min" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 60 }, (_, i) => i).map((minute) => (
                            <SelectItem key={minute} value={minute.toString().padStart(2, '0')}>
                              {minute.toString().padStart(2, '0')}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex-1">
                      <Label htmlFor="scheduledPeriod" className="text-xs text-gray-600">Period</Label>
                      <Select value={scheduledPeriod} onValueChange={setScheduledPeriod}>
                        <SelectTrigger>
                          <SelectValue placeholder="AM/PM" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AM">AM</SelectItem>
                          <SelectItem value="PM">PM</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-start gap-2">
                <Clock className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-blue-800">
                    Job Queue System
                  </p>
                  <p className="text-sm text-blue-700">
                    Emails are processed in the background. You can navigate away and track progress in the Email Logs below.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowScheduleModal(false)}
              disabled={scheduleAnnouncementMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={confirmScheduleAnnouncement}
              disabled={scheduleAnnouncementMutation.isPending || (!sendImmediately && (!scheduledDate || !scheduledHour || !scheduledMinute || !scheduledPeriod))}
            >
              {scheduleAnnouncementMutation.isPending ? "Scheduling..." : sendImmediately ? "Send Now" : "Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Job Confirmation Modal */}
      <Dialog open={!!jobToDelete} onOpenChange={() => setJobToDelete(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              Cancel Scheduled Email
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel this scheduled email? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={cancelDeleteJob}
              disabled={deleteJobMutation.isPending}
            >
              Keep Email
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteJob}
              disabled={deleteJobMutation.isPending}
              className="flex items-center gap-2"
            >
              <Trash2 className="h-4 w-4" />
              {deleteJobMutation.isPending ? "Cancelling..." : "Cancel Email"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </Layout>
  );
}