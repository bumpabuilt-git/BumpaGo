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
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [editingContent, setEditingContent] = useState('');
  const [editingTitle, setEditingTitle] = useState('');
  const [editingPreheader, setEditingPreheader] = useState('');
  const [editingTemplateName, setEditingTemplateName] = useState('');
  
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
  const [editorMode, setEditorMode] = useState<'visual' | 'html'>('visual');
  const [showDeleteTemplateModal, setShowDeleteTemplateModal] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState('');

  // Default email template configuration state
  const [defaultSettings, setDefaultSettings] = useState({
    newUserSignup: 'welcome',
    firstItemCollection: 'welcome',
    collectionCompletion: 'completion'
  });

  // Initialize WYSIWYG editor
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



  // Helper function to determine if a date is in daylight saving time
  const isDaylightSavingTime = (date: Date) => {
    const january = new Date(date.getFullYear(), 0, 1);
    const july = new Date(date.getFullYear(), 6, 1);
    const std = Math.max(january.getTimezoneOffset(), july.getTimezoneOffset());
    return date.getTimezoneOffset() < std;
  };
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

  // Fetch default email template settings
  const { data: emailDefaults, isLoading: defaultsLoading, refetch: refetchDefaults } = useQuery({
    queryKey: ['/api/admin/email/defaults'],
    queryFn: () => fetch('/api/admin/email/defaults').then(res => res.json())
  });

  // Update default email template settings
  const updateDefaultsMutation = useMutation({
    mutationFn: (defaults: any) =>
      fetch('/api/admin/email/defaults', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(defaults),
      }).then(res => res.json()),
    onSuccess: () => {
      toast({
        title: "Default Settings Updated",
        description: "Default email template settings have been saved successfully",
      });
      refetchDefaults();
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: error.message || "Failed to update default settings",
      });
    },
  });

  // Update local state when data is fetched
  useEffect(() => {
    if (emailDefaults) {
      setDefaultSettings(emailDefaults);
    }
  }, [emailDefaults]);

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

    // Parse datetime input and treat it as Eastern Time
    const [datePart, timePart] = scheduledDateTime.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour, minute] = timePart.split(':').map(Number);
    
    // Determine if we're in DST for the scheduled date
    const scheduledDate = new Date(year, month - 1, day);
    const isDST = isDaylightSavingTime(scheduledDate);
    const offset = isDST ? '-04:00' : '-05:00'; // EDT or EST
    
    // Create the date in Eastern Time by using the correct timezone offset
    const easternTimeString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00${offset}`;
    const utcDate = new Date(easternTimeString);
    
    console.log('Scheduling job:', {
      inputDateTime: scheduledDateTime,
      easternTimeString,
      utcDate: utcDate.toISOString(),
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

  // Auto-populate template when selected
  useEffect(() => {
    if (selectedTemplate && selectedTemplate !== 'new' && templates) {
      const template = templates[selectedTemplate as keyof typeof templates] as any;
      console.log('Template selected:', selectedTemplate);
      console.log('Template data:', template);
      if (template) {
        setEditingTemplateName(selectedTemplate);
        // Use the correct field names from the template data structure
        setEditingTitle(template.title || template.contentTitle || template.emailTitle || template.subject || '');
        setEditingPreheader(template.preheader || template.contentPreheader || template.emailPreheader || '');
        setEditingContent(template.content || template.contentBody || template.emailContent || template.body || '');
        if (editor) {
          editor.commands.setContent(template.content || template.contentBody || template.emailContent || template.body || '');
        }
      }
    } else if (selectedTemplate === 'new') {
      setEditingTemplateName('');
      setEditingTitle('');
      setEditingPreheader('');
      setEditingContent('');
      if (editor) {
        editor.commands.setContent('');
      }
    }
  }, [selectedTemplate, templates, editor]);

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

  // Update guest user preferences mutation
  const updateGuestPreferencesMutation = useMutation({
    mutationFn: () => fetch('/api/admin/update-guest-preferences', { method: 'POST' }).then(res => res.json()),
    onSuccess: (data) => {
      toast({
        title: "Update Complete",
        description: `Updated ${data.updatedCount} guest users with announcements preference`,
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: error.message || "Could not update guest user preferences",
      });
    },
  });



  // Update template mutation
  const updateTemplateMutation = useMutation({
    mutationFn: () => {
      const content = editor?.getHTML() || editingContent;
      return fetch(`/api/admin/email/templates/${editingTemplateName}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contentTitle: editingTitle,
          contentPreheader: editingPreheader,
          contentBody: content,
        }),
      }).then(res => res.json());
    },
    onSuccess: () => {
      toast({
        title: "Template Updated",
        description: "Email template has been saved successfully",
      });
      setSelectedTemplate('');
      setEditingTemplateName('');
      setEditingTitle('');
      setEditingPreheader('');
      setEditingContent('');
      if (editor) {
        editor.commands.setContent('');
      }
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

  // Delete template mutation
  const deleteTemplateMutation = useMutation({
    mutationFn: (templateKey: string) => {
      return fetch(`/api/admin/email/templates/${templateKey}`, {
        method: 'DELETE',
      }).then(res => {
        if (!res.ok) {
          throw new Error('Failed to delete template');
        }
        return res.json();
      });
    },
    onSuccess: () => {
      toast({
        title: "Template Deleted",
        description: "Email template has been deleted successfully",
      });
      setSelectedTemplate('');
      setEditingTemplateName('');
      setEditingTitle('');
      setEditingPreheader('');
      setEditingContent('');
      if (editor) {
        editor.commands.setContent('');
      }
      setShowDeleteTemplateModal(false);
      setTemplateToDelete('');
      refetchTemplates();
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/templates'] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Delete Failed",
        description: error.message || "Failed to delete template",
      });
    },
  });

  // Create template mutation
  const createTemplateMutation = useMutation({
    mutationFn: () => {
      const content = editor?.getHTML() || editingContent;
      return fetch('/api/admin/email/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateKey: editingTemplateName,
          contentTitle: editingTitle,
          contentPreheader: editingPreheader,
          contentBody: content,
        }),
      }).then(res => res.json());
    },
    onSuccess: () => {
      toast({
        title: "Template Created",
        description: "New email template has been created successfully",
      });
      setSelectedTemplate('');
      setEditingTemplateName('');
      setEditingTitle('');
      setEditingPreheader('');
      setEditingContent('');
      if (editor) {
        editor.commands.setContent('');
      }
      refetchTemplates();
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/templates'] });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Creation Failed",
        description: error.message || "Failed to create template",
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

  const handleUpdateGuestPreferences = () => {
    updateGuestPreferencesMutation.mutate();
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

    // Use the same simplified timezone approach as scheduling
    const [datePart, timePart] = editJobDateTime.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour, minute] = timePart.split(':').map(Number);
    
    // Determine if we're in DST for the scheduled date
    const scheduledDate = new Date(year, month - 1, day);
    const isDST = isDaylightSavingTime(scheduledDate);
    const offset = isDST ? '-04:00' : '-05:00'; // EDT or EST
    
    // Create the date in Eastern Time by using the correct timezone offset
    const easternTimeString = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00${offset}`;
    const utcDate = new Date(easternTimeString);
    
    console.log('Edit job save timezone conversion:', {
      inputDateTime: editJobDateTime,
      easternTimeString,
      utcDate: utcDate.toISOString(),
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
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="testing">Email Testing</TabsTrigger>
            <TabsTrigger value="templates">Template Editor</TabsTrigger>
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

              {/* Default Email Template Configuration */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Default Email Template Configuration
                  </CardTitle>
                  <CardDescription>
                    Configure which email templates to use by default for different situations
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-6">
                    {defaultsLoading ? (
                      <div className="text-sm text-gray-500">Loading default settings...</div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {/* New User Signup Email */}
                          <div className="space-y-2">
                            <Label htmlFor="newUserSignup">New User Account Creation</Label>
                            <Select 
                              value={defaultSettings.newUserSignup} 
                              onValueChange={(value) => setDefaultSettings(prev => ({ ...prev, newUserSignup: value }))}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Select template" />
                              </SelectTrigger>
                              <SelectContent>
                                {templates && Object.keys(templates).map((key) => (
                                  <SelectItem key={key} value={key}>
                                    {getTemplateDisplayName(key)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <p className="text-xs text-gray-500">
                              Sent when users create accounts through signup or collection modal
                            </p>
                          </div>

                          {/* First Item Collection Email */}
                          <div className="space-y-2">
                            <Label htmlFor="firstItemCollection">First Item Collection</Label>
                            <Select 
                              value={defaultSettings.firstItemCollection} 
                              onValueChange={(value) => setDefaultSettings(prev => ({ ...prev, firstItemCollection: value }))}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Select template" />
                              </SelectTrigger>
                              <SelectContent>
                                {templates && Object.keys(templates).map((key) => (
                                  <SelectItem key={key} value={key}>
                                    {getTemplateDisplayName(key)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <p className="text-xs text-gray-500">
                              Sent when existing users collect their first item from any collection
                            </p>
                          </div>

                          {/* Collection Completion Email */}
                          <div className="space-y-2">
                            <Label htmlFor="collectionCompletion">Collection Completion</Label>
                            <Select 
                              value={defaultSettings.collectionCompletion} 
                              onValueChange={(value) => setDefaultSettings(prev => ({ ...prev, collectionCompletion: value }))}
                            >
                              <SelectTrigger>
                                <SelectValue placeholder="Select template" />
                              </SelectTrigger>
                              <SelectContent>
                                {templates && Object.keys(templates).map((key) => (
                                  <SelectItem key={key} value={key}>
                                    {getTemplateDisplayName(key)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <p className="text-xs text-gray-500">
                              Sent when users complete all items in a collection
                            </p>
                          </div>
                        </div>

                        <div className="flex justify-end">
                          <Button 
                            onClick={() => updateDefaultsMutation.mutate(defaultSettings)}
                            disabled={updateDefaultsMutation.isPending}
                            className="w-full sm:w-auto"
                          >
                            {updateDefaultsMutation.isPending ? "Saving..." : "Save Default Settings"}
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Guest User Email Preferences Update */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Settings className="h-5 w-5" />
                    Update Guest User Email Preferences
                  </CardTitle>
                  <CardDescription>
                    Add "announcements" email preference to existing guest users who don't have it
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <p className="text-sm text-gray-600">
                      This tool will find all guest users (status "new") who don't have the "announcements" 
                      email preference and add it with a default value of true.
                    </p>
                    <Button 
                      onClick={handleUpdateGuestPreferences}
                      disabled={updateGuestPreferencesMutation.isPending}
                      className="w-full sm:w-auto"
                    >
                      {updateGuestPreferencesMutation.isPending ? "Updating..." : "Update Guest User Preferences"}
                    </Button>
                  </div>
                </CardContent>
              </Card>


            </div>
          </TabsContent>

          <TabsContent value="templates" className="space-y-6 mt-6">
            {/* Template Selection and Creation */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Edit3 className="h-5 w-5" />
                  Email Template Editor
                </CardTitle>
                <CardDescription>
                  Create new email templates or edit existing ones with the WYSIWYG editor
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="templateSelect">Select Template to Edit</Label>
                      <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                        <SelectTrigger>
                          <SelectValue placeholder="Choose a template to edit or create new" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="new">Create New Template</SelectItem>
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


                  </div>

                  {selectedTemplate === 'new' && (
                    <div className="space-y-2">
                      <Label htmlFor="newTemplateName">New Template Name</Label>
                      <Input
                        id="newTemplateName"
                        placeholder="Enter template key (e.g., welcome_email)"
                        value={editingTemplateName}
                        onChange={(e) => setEditingTemplateName(e.target.value)}
                      />
                      <p className="text-xs text-gray-500">
                        Use lowercase letters, numbers, and underscores only
                      </p>
                    </div>
                  )}

                  {(selectedTemplate === 'new' || editingTemplateName) && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="emailTitle">Email Subject Line</Label>
                        <Input
                          id="emailTitle"
                          placeholder="Enter email subject"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="emailPreheader">Email Preheader Text</Label>
                        <Input
                          id="emailPreheader"
                          placeholder="Preview text that appears after subject line"
                          value={editingPreheader}
                          onChange={(e) => setEditingPreheader(e.target.value)}
                        />
                      </div>

                      {/* Tabbed Editor with Visual, HTML, and Preview modes */}
                      <div className="space-y-2">
                        <Label>Email Content</Label>
                        <div className="border border-gray-300 rounded-lg">
                          {/* Editor Mode Tabs */}
                          <div className="border-b border-gray-200 bg-gray-50">
                            <div className="flex">
                              <button
                                type="button"
                                onClick={() => setEditorMode('visual')}
                                className={`px-4 py-2 text-sm font-medium border-r border-gray-200 ${
                                  editorMode === 'visual' 
                                    ? 'bg-white text-blue-600 border-b-2 border-blue-600' 
                                    : 'text-gray-600 hover:text-gray-800'
                                }`}
                              >
                                Visual & Preview
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditorMode('html')}
                                className={`px-4 py-2 text-sm font-medium ${
                                  editorMode === 'html' 
                                    ? 'bg-white text-blue-600 border-b-2 border-blue-600' 
                                    : 'text-gray-600 hover:text-gray-800'
                                }`}
                              >
                                HTML
                              </button>
                            </div>
                          </div>

                          {/* Visual Editor with Side-by-Side Preview */}
                          {editorMode === 'visual' && (
                            <>
                              {/* Editor Toolbar */}
                              <div className="border-b border-gray-200 p-2 space-y-2">
                                {/* First row - Text formatting and styles */}
                                <div className="flex flex-wrap gap-1 items-center">
                                  {/* Header Style Dropdown */}
                                  <select
                                    value={
                                      editor?.isActive('heading', { level: 1 }) ? 'h1' :
                                      editor?.isActive('heading', { level: 2 }) ? 'h2' :
                                      editor?.isActive('heading', { level: 3 }) ? 'h3' :
                                      'p'
                                    }
                                    onChange={(e) => {
                                      const value = e.target.value;
                                      if (value === 'p') {
                                        editor?.chain().focus().setParagraph().run();
                                      } else {
                                        const level = parseInt(value.replace('h', ''));
                                        editor?.chain().focus().toggleHeading({ level }).run();
                                      }
                                    }}
                                    className="px-2 py-1 text-sm border border-gray-300 rounded"
                                  >
                                    <option value="p">Paragraph</option>
                                    <option value="h1">Heading 1</option>
                                    <option value="h2">Heading 2</option>
                                    <option value="h3">Heading 3</option>
                                  </select>

                                  <div className="w-px h-6 bg-gray-300 mx-1" />

                                  {/* Text formatting buttons */}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => editor?.chain().focus().toggleBold().run()}
                                    className={editor?.isActive('bold') ? 'bg-gray-200' : ''}
                                  >
                                    <Bold className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => editor?.chain().focus().toggleItalic().run()}
                                    className={editor?.isActive('italic') ? 'bg-gray-200' : ''}
                                  >
                                    <Italic className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => editor?.chain().focus().toggleUnderline().run()}
                                    className={editor?.isActive('underline') ? 'bg-gray-200' : ''}
                                  >
                                    <UnderlineIcon className="h-4 w-4" />
                                  </Button>

                                  <div className="w-px h-6 bg-gray-300 mx-1" />

                                  {/* Text alignment */}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => editor?.chain().focus().setTextAlign('left').run()}
                                    className={editor?.isActive({ textAlign: 'left' }) ? 'bg-gray-200' : ''}
                                  >
                                    <AlignLeft className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => editor?.chain().focus().setTextAlign('center').run()}
                                    className={editor?.isActive({ textAlign: 'center' }) ? 'bg-gray-200' : ''}
                                  >
                                    <AlignCenter className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => editor?.chain().focus().setTextAlign('right').run()}
                                    className={editor?.isActive({ textAlign: 'right' }) ? 'bg-gray-200' : ''}
                                  >
                                    <AlignRight className="h-4 w-4" />
                                  </Button>

                                  <div className="w-px h-6 bg-gray-300 mx-1" />

                                  {/* Lists */}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => editor?.chain().focus().toggleBulletList().run()}
                                    className={editor?.isActive('bulletList') ? 'bg-gray-200' : ''}
                                  >
                                    <List className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                                    className={editor?.isActive('orderedList') ? 'bg-gray-200' : ''}
                                  >
                                    <ListOrdered className="h-4 w-4" />
                                  </Button>

                                  <div className="w-px h-6 bg-gray-300 mx-1" />

                                  {/* Link */}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      const url = window.prompt('Enter URL:');
                                      if (url) {
                                        editor?.chain().focus().setLink({ href: url }).run();
                                      }
                                    }}
                                    className={editor?.isActive('link') ? 'bg-gray-200' : ''}
                                  >
                                    <LinkIcon className="h-4 w-4" />
                                  </Button>
                                </div>

                                {/* Second row - Color picker with brand colors */}
                                <div className="flex flex-wrap gap-2 items-center">
                                  <span className="text-sm font-medium text-gray-700">Colors:</span>
                                  
                                  {/* Brand color swatches */}
                                  <div className="flex gap-1">
                                    {/* Navy Blue - Primary brand color */}
                                    <button
                                      type="button"
                                      onClick={() => editor?.chain().focus().setColor('#173075').run()}
                                      className="w-6 h-6 rounded border border-gray-300 hover:scale-110 transition-transform"
                                      style={{ backgroundColor: '#173075' }}
                                      title="Navy Blue (Brand)"
                                    />
                                    
                                    {/* Light Blue */}
                                    <button
                                      type="button"
                                      onClick={() => editor?.chain().focus().setColor('#3B82F6').run()}
                                      className="w-6 h-6 rounded border border-gray-300 hover:scale-110 transition-transform"
                                      style={{ backgroundColor: '#3B82F6' }}
                                      title="Light Blue"
                                    />
                                    
                                    {/* Orange/Gold accent */}
                                    <button
                                      type="button"
                                      onClick={() => editor?.chain().focus().setColor('#F59E0B').run()}
                                      className="w-6 h-6 rounded border border-gray-300 hover:scale-110 transition-transform"
                                      style={{ backgroundColor: '#F59E0B' }}
                                      title="Orange"
                                    />
                                    
                                    {/* Green */}
                                    <button
                                      type="button"
                                      onClick={() => editor?.chain().focus().setColor('#10B981').run()}
                                      className="w-6 h-6 rounded border border-gray-300 hover:scale-110 transition-transform"
                                      style={{ backgroundColor: '#10B981' }}
                                      title="Green"
                                    />
                                    
                                    {/* Red */}
                                    <button
                                      type="button"
                                      onClick={() => editor?.chain().focus().setColor('#EF4444').run()}
                                      className="w-6 h-6 rounded border border-gray-300 hover:scale-110 transition-transform"
                                      style={{ backgroundColor: '#EF4444' }}
                                      title="Red"
                                    />
                                    
                                    {/* Dark Gray */}
                                    <button
                                      type="button"
                                      onClick={() => editor?.chain().focus().setColor('#374151').run()}
                                      className="w-6 h-6 rounded border border-gray-300 hover:scale-110 transition-transform"
                                      style={{ backgroundColor: '#374151' }}
                                      title="Dark Gray"
                                    />
                                    
                                    {/* Black */}
                                    <button
                                      type="button"
                                      onClick={() => editor?.chain().focus().setColor('#000000').run()}
                                      className="w-6 h-6 rounded border border-gray-300 hover:scale-110 transition-transform"
                                      style={{ backgroundColor: '#000000' }}
                                      title="Black"
                                    />
                                  </div>

                                  <div className="w-px h-6 bg-gray-300 mx-1" />

                                  {/* Custom color picker */}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      const color = window.prompt('Enter color (hex or name):');
                                      if (color) {
                                        editor?.chain().focus().setColor(color).run();
                                      }
                                    }}
                                    title="Custom Color"
                                  >
                                    <Palette className="h-4 w-4" />
                                  </Button>

                                  {/* Remove color */}
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => editor?.chain().focus().unsetColor().run()}
                                    className="text-xs"
                                    title="Remove Color"
                                  >
                                    Reset
                                  </Button>
                                </div>
                              </div>
                              
                              {/* Side-by-Side Editor and Preview */}
                              <div className="grid grid-cols-1 lg:grid-cols-2 min-h-[400px]">
                                {/* Visual Editor Content */}
                                <div className="p-4 border-r border-gray-200">
                                  <div className="text-sm font-medium text-gray-700 mb-2">Editor</div>
                                  <EditorContent 
                                    editor={editor} 
                                    className="prose prose-sm max-w-none focus:outline-none min-h-[350px]"
                                  />
                                </div>
                                
                                {/* Live Preview */}
                                <div className="p-4 bg-gray-50">
                                  <div className="text-sm font-medium text-gray-700 mb-2">Preview</div>
                                  <div className="bg-white p-4 rounded-lg shadow-sm min-h-[350px]">
                                    <div className="border-b pb-3 mb-3">
                                      <div className="text-sm text-gray-600 mb-1">Subject: {editingTitle || 'No subject'}</div>
                                      <div className="text-xs text-gray-500">Preheader: {editingPreheader || 'No preheader'}</div>
                                    </div>
                                    <div 
                                      className="prose prose-sm max-w-none"
                                      dangerouslySetInnerHTML={{ __html: editingContent || '<p>No content to preview</p>' }}
                                    />
                                  </div>
                                </div>
                              </div>
                            </>
                          )}

                          {/* HTML Editor Mode */}
                          {editorMode === 'html' && (
                            <div className="min-h-[300px] p-4">
                              <Textarea
                                value={editingContent}
                                onChange={(e) => {
                                  setEditingContent(e.target.value);
                                  if (editor) {
                                    editor.commands.setContent(e.target.value);
                                  }
                                }}
                                className="min-h-[280px] font-mono text-sm"
                                placeholder="Enter HTML content here..."
                              />
                            </div>
                          )}


                        </div>
                        <p className="text-xs text-gray-500">
                          Use Visual & Preview mode for side-by-side WYSIWYG editing with live preview, or HTML mode for direct code editing.
                        </p>
                      </div>

                      <div className="flex gap-2 pt-4">
                        <Button 
                          onClick={() => {
                            if (selectedTemplate === 'new') {
                              createTemplateMutation.mutate();
                            } else {
                              updateTemplateMutation.mutate();
                            }
                          }}
                          disabled={updateTemplateMutation.isPending || createTemplateMutation.isPending || !editingTemplateName || !editingTitle}
                          className="flex items-center gap-2"
                        >
                          <Save className="h-4 w-4" />
                          {selectedTemplate === 'new' ? 
                            (createTemplateMutation.isPending ? "Creating..." : "Create Template") :
                            (updateTemplateMutation.isPending ? "Saving..." : "Save Changes")
                          }
                        </Button>
                        {selectedTemplate && selectedTemplate !== 'new' && (
                          <Button 
                            variant="destructive"
                            onClick={() => {
                              setTemplateToDelete(selectedTemplate);
                              setShowDeleteTemplateModal(true);
                            }}
                            disabled={deleteTemplateMutation.isPending}
                            className="flex items-center gap-2"
                          >
                            <Trash2 className="h-4 w-4" />
                            {deleteTemplateMutation.isPending ? "Deleting..." : "Delete Template"}
                          </Button>
                        )}
                        <Button 
                          variant="outline"
                          onClick={() => {
                            setSelectedTemplate('');
                            setEditingTemplateName('');
                            setEditingTitle('');
                            setEditingPreheader('');
                            setEditingContent('');
                            if (editor) {
                              editor.commands.setContent('');
                            }
                          }}
                        >
                          Clear
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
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
                          This will send the selected template to all users (active and guest users) who have announcements enabled in their email preferences.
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

        {/* Delete Template Confirmation Modal */}
        <Dialog open={showDeleteTemplateModal} onOpenChange={setShowDeleteTemplateModal}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Email Template</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete the template "{getTemplateDisplayName(templateToDelete)}"? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button 
                variant="outline" 
                onClick={() => {
                  setShowDeleteTemplateModal(false);
                  setTemplateToDelete('');
                }}
              >
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                onClick={() => {
                  if (templateToDelete) {
                    deleteTemplateMutation.mutate(templateToDelete);
                  }
                }}
                disabled={deleteTemplateMutation.isPending}
              >
                {deleteTemplateMutation.isPending ? "Deleting..." : "Delete Template"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}