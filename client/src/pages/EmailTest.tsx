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
  const [showDeleteJobModal, setShowDeleteJobModal] = useState(false);
  const [jobToDelete, setJobToDelete] = useState<any>(null);
  const [showEditJobModal, setShowEditJobModal] = useState(false);
  const [jobToEdit, setJobToEdit] = useState<any>(null);
  const [editJobTemplate, setEditJobTemplate] = useState('');
  const [editJobDateTime, setEditJobDateTime] = useState('');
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

  // Edit email job mutation
  const editEmailJobMutation = useMutation({
    mutationFn: ({ jobId, templateKey, templateName, scheduledAt }: any) =>
      fetch(`/api/admin/email-jobs/${jobId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateKey, templateName, scheduledAt }),
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Job Updated",
        description: "Email job has been updated successfully",
      });
      setShowEditJobModal(false);
      setJobToEdit(null);
      setEditJobTemplate('');
      setEditJobDateTime('');
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: error.message || "Failed to update email job",
      });
    },
  });

  // Format date for Eastern Time display
  const formatEasternTime = (date: any) => {
    if (!date) return 'N/A';
    
    try {
      let dateObj;
      
      // Handle Firestore Timestamp objects
      if (date && typeof date.toDate === 'function') {
        dateObj = date.toDate();
      }
      // Handle Firestore Timestamp-like objects with _seconds
      else if (date && typeof date._seconds === 'number') {
        dateObj = new Date(date._seconds * 1000 + (date._nanoseconds || 0) / 1000000);
      }
      // Handle ISO string or timestamp
      else if (typeof date === 'string' || typeof date === 'number') {
        dateObj = new Date(date);
      }
      // Handle Date objects
      else if (date instanceof Date) {
        dateObj = date;
      }
      else {
        console.error('Unknown date format:', date);
        return 'Invalid Date';
      }
      
      // Validate the date
      if (isNaN(dateObj.getTime())) {
        console.error('Invalid date value:', date);
        return 'Invalid Date';
      }
      
      // Convert UTC time to Eastern Time for display
      const easternTime = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }).format(dateObj);
      
      return easternTime + ' ET';
    } catch (error) {
      console.error('Error formatting date:', error, date);
      return 'Invalid Date';
    }
  };

  // Get current Eastern Time for datetime-local input
  const getCurrentEasternTime = () => {
    try {
      const now = new Date();
      // Add 5 minutes to current time
      const futureTime = new Date(now.getTime() + 5 * 60 * 1000);
      
      // Format for datetime-local input (YYYY-MM-DDTHH:MM)
      const year = futureTime.getFullYear();
      const month = String(futureTime.getMonth() + 1).padStart(2, '0');
      const day = String(futureTime.getDate()).padStart(2, '0');
      const hours = String(futureTime.getHours()).padStart(2, '0');
      const minutes = String(futureTime.getMinutes()).padStart(2, '0');
      
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    } catch (error) {
      console.error('Error getting current time:', error);
      // Fallback to a simple future time
      const now = new Date();
      now.setMinutes(now.getMinutes() + 5);
      return now.toISOString().slice(0, 16);
    }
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

    // Parse the datetime-local input as if it's in Eastern Time
    // Format: "2025-06-06T02:52" -> we want this to be 2:52 AM Eastern
    const [datePart, timePart] = scheduledDateTime.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour, minute] = timePart.split(':').map(Number);
    
    // Create date in Eastern timezone using a more reliable method
    // First create the date components
    const easternDate = new Date();
    easternDate.setFullYear(year, month - 1, day); // month is 0-based
    easternDate.setHours(hour, minute, 0, 0);
    
    // Get the timezone offset for Eastern Time
    const easternOffset = new Date().toLocaleString("en-US", {timeZone: "America/New_York"});
    const utcOffset = new Date().toLocaleString("en-US", {timeZone: "UTC"});
    
    // Calculate Eastern Time offset (EST is UTC-5, EDT is UTC-4)
    const now = new Date();
    const januaryOffset = new Date(now.getFullYear(), 0, 1).getTimezoneOffset();
    const julyOffset = new Date(now.getFullYear(), 6, 1).getTimezoneOffset();
    const isDST = Math.max(januaryOffset, julyOffset) !== now.getTimezoneOffset();
    const easternOffsetHours = isDST ? -4 : -5; // EDT or EST
    
    // Convert Eastern Time to UTC: subtract the negative offset (which adds hours)
    const utcDate = new Date(easternDate.getTime() - (easternOffsetHours * 60 * 60 * 1000));
    
    console.log('Scheduling job:', {
      inputDateTime: scheduledDateTime,
      easternDate: easternDate.toISOString(),
      utcDate: utcDate.toISOString(),
      easternOffsetHours,
      isDST,
      currentTime: now.toISOString(),
      easternTimeDisplay: new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }).format(utcDate)
    });
    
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

  const setColor = (color: string) => {
    if (editor) {
      editor.chain().focus().setColor(color).run();
    }
  };

  const editor = useEditor({
    extensions: [
      StarterKit,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      UnderlineExtension,
      TextStyle,
      Color,
      LinkExtension.configure({
        openOnClick: false,
      }),
    ],
    content: editingContent,
    onUpdate: ({ editor }) => {
      setEditingContent(editor.getHTML());
    },
  });

  useEffect(() => {
    if (editor && editingContent !== editor.getHTML()) {
      editor.commands.setContent(editingContent);
    }
  }, [editingContent, editor]);

  const {
    data: templates,
    isLoading: templatesLoading,
    refetch: refetchTemplates,
  } = useQuery({
    queryKey: ['/api/admin/email/templates'],
  });

  // Email connection test mutation
  const testConnectionMutation = useMutation({
    mutationFn: () => fetch('/api/admin/email/test-connection', { method: 'POST' }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Connection Successful",
        description: "Email server connection is working properly",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Connection Failed",
        description: error.message || "Could not connect to email server",
      });
    },
  });

  // Send template test email mutation
  const sendTemplateTestMutation = useMutation({
    mutationFn: ({ templateType, email }: { templateType: string; email: string }) =>
      fetch('/api/admin/email/test-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateType, email }),
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Test Email Sent",
        description: `Template test email sent successfully to ${testEmail}`,
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Email Failed",
        description: error.message || "Failed to send test email",
      });
    },
  });

  // Send test verification email mutation
  const sendTestVerificationMutation = useMutation({
    mutationFn: () =>
      fetch('/api/admin/email/test-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testEmail }),
      }).then(res => res.json()),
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

  // Send announcement mutation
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
        description: `Email sent to ${data.emailsSent} users successfully`,
      });
      setShowConfirmationModal(false);
      setSelectedAnnouncementTemplate('');
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Announcement Failed",
        description: error.message || "Failed to send announcement",
      });
      setShowConfirmationModal(false);
    },
  });

  // Update template mutation
  const updateTemplateMutation = useMutation({
    mutationFn: () =>
      fetch(`/api/admin/email/templates/${editingTemplateName}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentTitle: editingTitle,
          contentPreheader: editingPreheader,
          contentBody: editingContent,
        }),
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Template Updated",
        description: "Email template has been saved successfully",
      });
      setSelectedTemplate('');
      refetchTemplates();
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/templates'] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: error.message || "Failed to update template",
      });
    },
  });

  const getTemplateDisplayName = (key: string) => {
    switch (key) {
      case 'item_collection_confirmation':
        return 'Item Collection Confirmation';
      case 'collection_completion':
        return 'Collection Completion';
      case 'exclusive_item_release':
        return 'Exclusive Item Release';
      case 'new_collection_released':
        return 'New Collection Released';
      case 'leaderboard_update':
        return 'Leaderboard Update';
      case 'test_bumpago_announcement':
        return 'BumpaGo Announcement';
      default:
        return key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }
  };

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

  const handleDeleteJob = (job: any) => {
    setJobToDelete(job);
    setShowDeleteJobModal(true);
  };

  const confirmDeleteJob = () => {
    if (jobToDelete) {
      deleteEmailJobMutation.mutate(jobToDelete.id);
      setShowDeleteJobModal(false);
      setJobToDelete(null);
    }
  };

  const handleEditJob = (job: any) => {
    setJobToEdit(job);
    setEditJobTemplate(job.templateKey);
    
    // Convert the scheduled time back to datetime-local format in Eastern Time
    try {
      let scheduleDate;
      if (job.scheduledAt && typeof job.scheduledAt.toDate === 'function') {
        scheduleDate = job.scheduledAt.toDate();
      } else if (job.scheduledAt && typeof job.scheduledAt._seconds === 'number') {
        scheduleDate = new Date(job.scheduledAt._seconds * 1000);
      } else {
        scheduleDate = new Date(job.scheduledAt);
      }
      
      // Convert UTC time to Eastern Time for editing
      const easternDateTime = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).formatToParts(scheduleDate);
      
      const year = easternDateTime.find(part => part.type === 'year')?.value;
      const month = easternDateTime.find(part => part.type === 'month')?.value;
      const day = easternDateTime.find(part => part.type === 'day')?.value;
      const hour = easternDateTime.find(part => part.type === 'hour')?.value;
      const minute = easternDateTime.find(part => part.type === 'minute')?.value;
      
      setEditJobDateTime(`${year}-${month}-${day}T${hour}:${minute}`);
    } catch (error) {
      console.error('Error parsing schedule date:', error);
      setEditJobDateTime('');
    }
    
    setShowEditJobModal(true);
  };

  const handleEditJobSave = () => {
    if (!editJobTemplate || !editJobDateTime) {
      toast({
        variant: "destructive",
        title: "Missing Information",
        description: "Please select a template and schedule time",
      });
      return;
    }

    // Use the exact same timezone conversion logic as the initial scheduling
    const [datePart, timePart] = editJobDateTime.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour, minute] = timePart.split(':').map(Number);
    
    // Create Eastern Time date
    const easternDate = new Date();
    easternDate.setFullYear(year, month - 1, day);
    easternDate.setHours(hour, minute, 0, 0);
    
    // Determine if we're in DST
    const now = new Date();
    const januaryOffset = new Date(now.getFullYear(), 0, 1).getTimezoneOffset();
    const julyOffset = new Date(now.getFullYear(), 6, 1).getTimezoneOffset();
    const isDST = Math.max(januaryOffset, julyOffset) !== now.getTimezoneOffset();
    const easternOffsetHours = isDST ? -4 : -5;
    
    // Convert Eastern Time to UTC: subtract the negative offset (which adds hours)
    const utcDate = new Date(easternDate.getTime() - (easternOffsetHours * 60 * 60 * 1000));
    
    console.log('Edit job save timezone conversion:', {
      inputDateTime: editJobDateTime,
      easternDate: easternDate.toISOString(),
      utcDate: utcDate.toISOString(),
      easternOffsetHours,
      isDST,
      easternTimeDisplay: new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      }).format(utcDate)
    });
    
    const template = templates && (templates as any)[editJobTemplate];
    const templateName = template?.contentTitle || getTemplateDisplayName(editJobTemplate);

    editEmailJobMutation.mutate({
      jobId: jobToEdit.id,
      templateKey: editJobTemplate,
      templateName,
      scheduledAt: utcDate.toISOString()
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

        {/* Email Management Tabs */}
        <Tabs defaultValue="testing" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="testing">Email Testing</TabsTrigger>
            <TabsTrigger value="queue">Email Job Queue</TabsTrigger>
          </TabsList>
          
          <TabsContent value="testing" className="space-y-6 mt-6">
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

              {/* Test Email Address Input */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Mail className="h-5 w-5" />
                    Test Email Address
                  </CardTitle>
                  <CardDescription>
                    Enter an email address to receive test emails
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid w-full max-w-sm items-center gap-1.5">
                    <Label htmlFor="test-email">Email Address</Label>
                    <Input
                      type="email"
                      id="test-email"
                      placeholder="Enter email address"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                    />
                  </div>
                  
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button 
                      onClick={() => sendTestVerificationMutation.mutate()}
                      disabled={sendTestVerificationMutation.isPending || !testEmail}
                      variant="outline"
                    >
                      {sendTestVerificationMutation.isPending ? "Sending..." : "Send Test Verification"}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Template Testing */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Send className="h-5 w-5" />
                    Template Testing
                  </CardTitle>
                  <CardDescription>
                    Send test emails using existing templates
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid w-full max-w-sm items-center gap-1.5">
                    <Label htmlFor="template-select">Select Template</Label>
                    <Select value={selectedTestTemplate} onValueChange={setSelectedTestTemplate}>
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
                  
                  <Button 
                    onClick={handleSendTemplateTest}
                    disabled={sendTemplateTestMutation.isPending || !testEmail || !selectedTestTemplate}
                    className="w-full sm:w-auto"
                  >
                    {sendTemplateTestMutation.isPending ? "Sending..." : "Send Template Test"}
                  </Button>
                </CardContent>
              </Card>

              {/* Mass Announcement */}
              <Card className="border-orange-200">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-orange-700">
                    <Megaphone className="h-5 w-5" />
                    Mass Email Announcement
                  </CardTitle>
                  <CardDescription className="text-orange-600">
                    Send announcement emails to all active users (use with caution)
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid w-full max-w-sm items-center gap-1.5">
                    <Label htmlFor="announcement-template">Select Template</Label>
                    <Select value={selectedAnnouncementTemplate} onValueChange={setSelectedAnnouncementTemplate}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose announcement template" />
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
                  
                  <Button 
                    onClick={handleAnnouncementSubmit}
                    disabled={sendAnnouncementMutation.isPending || !selectedAnnouncementTemplate}
                    className="w-full sm:w-auto bg-orange-600 hover:bg-orange-700"
                  >
                    {sendAnnouncementMutation.isPending ? "Sending..." : "Send to All Users"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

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
                                  <>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleEditJob(job)}
                                      disabled={editEmailJobMutation.isPending}
                                      className="text-blue-600 hover:text-blue-700"
                                    >
                                      <Edit3 className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleDeleteJob(job)}
                                      disabled={deleteEmailJobMutation.isPending}
                                      className="text-red-600 hover:text-red-700"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </>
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

        {/* Delete Email Job Confirmation Modal */}
        <Dialog open={showDeleteJobModal} onOpenChange={setShowDeleteJobModal}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Trash2 className="h-5 w-5 text-red-600" />
                Delete Scheduled Email Job
              </DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this scheduled email campaign?
              </DialogDescription>
            </DialogHeader>
            
            {jobToDelete && (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 my-4">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-800">
                    Campaign: {jobToDelete.templateName}
                  </p>
                  <p className="text-sm text-gray-600">
                    Scheduled for: {formatEasternTime(jobToDelete.scheduledAt)} (Eastern Time)
                  </p>
                  <p className="text-sm text-gray-600">
                    Recipients: {jobToDelete.totalUsers} users
                  </p>
                </div>
              </div>
            )}

            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 my-4">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-yellow-800">
                    This action cannot be undone
                  </p>
                  <p className="text-sm text-yellow-700">
                    The scheduled email campaign will be permanently removed and will not be sent to users.
                  </p>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowDeleteJobModal(false)}
                disabled={deleteEmailJobMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                onClick={confirmDeleteJob}
                disabled={deleteEmailJobMutation.isPending}
                className="bg-red-600 hover:bg-red-700"
              >
                {deleteEmailJobMutation.isPending ? "Deleting..." : "Delete Campaign"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Email Job Modal */}
        <Dialog open={showEditJobModal} onOpenChange={setShowEditJobModal}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Edit3 className="h-5 w-5 text-blue-600" />
                Edit Scheduled Email Campaign
              </DialogTitle>
              <DialogDescription>
                Modify the template or schedule time for this email campaign
              </DialogDescription>
            </DialogHeader>
            
            {jobToEdit && (
              <div className="space-y-4">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-blue-800">
                      Current Campaign: {jobToEdit.templateName}
                    </p>
                    <p className="text-sm text-blue-600">
                      Recipients: {jobToEdit.totalUsers} users
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="editJobTemplate">Email Template</Label>
                    <Select value={editJobTemplate} onValueChange={setEditJobTemplate}>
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
                    <Label htmlFor="editJobDateTime">Schedule Time (Eastern Time)</Label>
                    <Input
                      id="editJobDateTime"
                      type="datetime-local"
                      value={editJobDateTime}
                      onChange={(e) => setEditJobDateTime(e.target.value)}
                      min={getCurrentEasternTime()}
                    />
                    <p className="text-xs text-gray-500">
                      Times are in Eastern Time (New York). Must be in the future.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShowEditJobModal(false)}
                disabled={editEmailJobMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                onClick={handleEditJobSave}
                disabled={editEmailJobMutation.isPending || !editJobTemplate || !editJobDateTime}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {editEmailJobMutation.isPending ? "Updating..." : "Update Campaign"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}