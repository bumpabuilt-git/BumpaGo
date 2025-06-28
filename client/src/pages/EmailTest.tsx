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
import { Mail, Send, CheckCircle, ArrowLeft, Shield, Edit3, Save, Eye, Bold, Italic, Underline as UnderlineIcon, AlignLeft, AlignCenter, AlignRight, List, ListOrdered, Link as LinkIcon, Plus, Palette, Type, Megaphone, Settings, Clock, Play, Pause, Trash2, Calendar, Users, AlertCircle, CheckCircle2, MousePointer, Tag, ChevronDown } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import Layout from '@/components/Layout';

interface EmailJob {
  id: string;
  templateKey: string;
  templateName: string;
  scheduledAt: Date;
  status: 'pending' | 'scheduled' | 'processing' | 'completed' | 'failed';
  totalRecipients: number;
  successCount: number;
  failedCount: number;
  failedEmails: string[];
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  retryJobId?: string;
  isRetryJob?: boolean;
  originalJobId?: string;
  recipientType?: string;
  selectedUserId?: string;
  recipientInfo?: string;
}

function EmailTest() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  // Editor state
  const [editorMode, setEditorMode] = useState<'visual' | 'html'>('html');
  const [editingContent, setEditingContent] = useState('');
  const [editingSubject, setEditingSubject] = useState('');
  const [editingPreheader, setEditingPreheader] = useState('');
  const [editingTemplateName, setEditingTemplateName] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [templateToDelete, setTemplateToDelete] = useState('');
  const [activeJobs, setActiveJobs] = useState<{ [key: string]: EmailJob }>({});
  
  // Email job scheduling state
  const [scheduleTemplate, setScheduleTemplate] = useState('');
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [recipientType, setRecipientType] = useState<'all' | 'single'>('all');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [userSearchQuery, setUserSearchQuery] = useState('');
  
  // Email job editing state
  const [editingJobId, setEditingJobId] = useState('');
  const [jobToDelete, setJobToDelete] = useState('');
  
  // Refs
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const visualEditorRef = useRef<HTMLDivElement>(null);

  // Insert text at cursor position
  const insertTextAtCursor = (text: string) => {
    if (editorMode === 'html' && editorRef.current) {
      const textarea = editorRef.current;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const currentValue = editingContent;
      
      const newValue = currentValue.substring(0, start) + text + currentValue.substring(end);
      setEditingContent(newValue);
      
      // Restore cursor position
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + text.length, start + text.length);
      }, 0);
    } else if (editorMode === 'visual' && visualEditorRef.current) {
      document.execCommand('insertHTML', false, text);
      setEditingContent(visualEditorRef.current.innerHTML);
    }
  };

  // Add button functionality
  const addButton = () => {
    const buttonText = prompt('Enter button text:');
    if (!buttonText) return;
    
    const buttonUrl = prompt('Enter button URL:');
    if (!buttonUrl) return;
    
    const buttonHtml = `<div style="text-align: center; margin: 32px 0;"><a href="${buttonUrl}" style="display: inline-block; background-color: #173075; color: white; padding: 15px 30px; text-decoration: none; border-radius: 15px; font-weight: bold; font-size: 16px; font-family: 'Barlow', sans-serif; min-width: 200px; text-align: center;">${buttonText}</a></div>`;
    
    insertTextAtCursor(buttonHtml);
  };

  // Add tag functionality
  const addTag = () => {
    const tags = ['{{user_name}}', '{{user_email}}', '{{hunt_name}}', '{{completion_date}}', '{{reward_code}}'];
    const selectedTag = prompt(`Select a tag to insert:\n${tags.map((tag, i) => `${i + 1}. ${tag}`).join('\n')}\n\nEnter the number (1-${tags.length}):`);
    
    if (selectedTag && selectedTag.match(/^[1-5]$/)) {
      const tagIndex = parseInt(selectedTag) - 1;
      const tagHtml = `<span style="background-color: #e3f2fd; color: #1976d2; padding: 2px 6px; border-radius: 4px; font-family: monospace; font-size: 0.9em;">${tags[tagIndex]}</span>`;
      insertTextAtCursor(tagHtml);
    }
  };

  // Format text as heading or paragraph
  const formatText = (tag: string) => {
    if (editorMode === 'visual' && visualEditorRef.current) {
      visualEditorRef.current.focus();
      document.execCommand('formatBlock', false, tag);
    }
  };

  // Apply text color
  const applyTextColor = (color: string) => {
    if (editorMode === 'visual' && visualEditorRef.current) {
      visualEditorRef.current.focus();
      document.execCommand('foreColor', false, color);
    }
  };

  // Create hyperlink
  const createLink = () => {
    if (editorMode === 'visual' && visualEditorRef.current) {
      const url = prompt('Enter URL:');
      if (url) {
        visualEditorRef.current.focus();
        document.execCommand('createLink', false, url);
      }
    }
  };

  // Site colors based on Bumpa brand
  const siteColors = [
    { name: 'Navy Blue', value: '#173075' },
    { name: 'Light Blue', value: '#b2dcf6' },
    { name: 'Dark Gray', value: '#333333' },
    { name: 'Medium Gray', value: '#666666' },
    { name: 'Light Gray', value: '#999999' },
    { name: 'Black', value: '#000000' },
    { name: 'White', value: '#ffffff' },
    { name: 'Red', value: '#dc2626' },
    { name: 'Green', value: '#16a34a' },
    { name: 'Orange', value: '#ea580c' }
  ];

  const handleVisualEditorChange = () => {
    if (visualEditorRef.current) {
      setEditingContent(visualEditorRef.current.innerHTML);
    }
  };

  // Sync content when switching between modes
  useEffect(() => {
    if (editorMode === 'visual' && visualEditorRef.current) {
      visualEditorRef.current.innerHTML = editingContent || '<p>Start typing your email content here...</p>';
      // Make sure the editor is focusable and editable
      visualEditorRef.current.setAttribute('contenteditable', 'true');
      visualEditorRef.current.focus();
    }
  }, [editorMode]);

  // Update visual editor when content changes in HTML mode
  useEffect(() => {
    if (editorMode === 'visual' && visualEditorRef.current && visualEditorRef.current.innerHTML !== editingContent) {
      visualEditorRef.current.innerHTML = editingContent || '<p>Start typing your email content here...</p>';
    }
  }, [editingContent]);

  // Fetch templates
  const { data: templates = {}, isLoading: templatesLoading } = useQuery({
    queryKey: ['/api/admin/email/templates'],
  });

  // Fetch email jobs
  const { data: emailJobs = [] } = useQuery({
    queryKey: ['/api/admin/email/jobs'],
    refetchInterval: 2000, // Refresh every 2 seconds
  });

  // Fetch users for recipient selection
  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ['/api/admin/users'],
    enabled: recipientType === 'single',
  });

  // Convert templates object to array for display
  const templatesArray = Object.entries(templates as Record<string, any> || {}).map(([key, template]) => ({
    key,
    displayName: template?.displayName || key,
    title: template?.title || '',
    content: template?.content || '',
    preheader: template?.preheader || '',
    subject: template?.title || ''
  }));

  const emailJobsArray = Array.isArray(emailJobs) ? emailJobs : [];
  const usersArray = Array.isArray(users) ? users : [];
  
  // Filter users based on search query
  const filteredUsers = usersArray.filter((user: any) => 
    user.email?.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
    user.displayName?.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
    user.name?.toLowerCase().includes(userSearchQuery.toLowerCase())
  );

  // Update active jobs when email jobs change
  useEffect(() => {
    const newActiveJobs: { [key: string]: EmailJob } = {};
    emailJobsArray.forEach((job: EmailJob) => {
      if (job.status === 'processing' || job.status === 'pending') {
        newActiveJobs[job.id] = job;
      }
    });
    setActiveJobs(newActiveJobs);
  }, [emailJobsArray]);

  // Save template mutation
  const saveTemplateMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch('/api/admin/email/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to save template');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Template saved successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/templates'] });
    },
    onError: (error: any) => {
      toast({ title: 'Error saving template', description: error.message, variant: 'destructive' });
    },
  });

  // Update template mutation
  const updateTemplateMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch(`/api/admin/email/templates/${data.templateKey}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to update template');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Template updated successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/templates'] });
    },
    onError: (error: any) => {
      toast({ title: 'Error updating template', description: error.message, variant: 'destructive' });
    },
  });

  // Delete template mutation
  const deleteTemplateMutation = useMutation({
    mutationFn: async (templateKey: string) => {
      const response = await fetch(`/api/admin/email/templates/${templateKey}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete template');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Template deleted successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/templates'] });
      // Reset form state after deletion
      setTemplateToDelete('');
      setSelectedTemplate('');
      setEditingTemplateName('');
      setEditingSubject('');
      setEditingPreheader('');
      setEditingContent('');
    },
    onError: (error: any) => {
      toast({ title: 'Error deleting template', description: error.message, variant: 'destructive' });
    },
  });

  // Schedule email job mutation
  const scheduleEmailMutation = useMutation({
    mutationFn: async (data: { templateKey: string; templateName: string; scheduledAt: string; recipientType: string; selectedUserId: string }) => {
      const response = await fetch('/api/admin/email-jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to schedule email job');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Email job scheduled successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/jobs'] });
      // Reset form
      setScheduleTemplate('');
      setScheduleDate('');
      setScheduleTime('');
      setRecipientType('all');
      setSelectedUserId('');
      setUserSearchQuery('');
    },
    onError: (error: any) => {
      toast({ title: 'Error scheduling email job', description: error.message, variant: 'destructive' });
    },
  });

  // Update email job mutation
  const updateEmailJobMutation = useMutation({
    mutationFn: async (data: { id: string; templateKey: string; templateName: string; scheduledAt: string; recipientType: string; selectedUserId: string }) => {
      console.log("Frontend updateEmailJobMutation called with:", data);
      
      const requestBody = {
        templateKey: data.templateKey,
        templateName: data.templateName,
        scheduledAt: data.scheduledAt,
        recipientType: data.recipientType,
        selectedUserId: data.selectedUserId
      };
      
      console.log("Frontend sending PUT request:", {
        url: `/api/admin/email-jobs/${data.id}`,
        body: requestBody
      });
      
      const response = await fetch(`/api/admin/email-jobs/${data.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });
      
      console.log("Frontend received response:", {
        status: response.status,
        statusText: response.statusText,
        ok: response.ok
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => null);
        console.error("Frontend error response data:", errorData);
        throw new Error(errorData?.message || 'Failed to update email job');
      }
      
      const result = await response.json();
      console.log("Frontend successful response:", result);
      return result;
    },
    onSuccess: () => {
      toast({ title: 'Email job updated successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/jobs'] });
      // Reset editing state
      setEditingJobId('');
      setScheduleTemplate('');
      setScheduleDate('');
      setScheduleTime('');
    },
    onError: (error: any) => {
      toast({ title: 'Error updating email job', description: error.message, variant: 'destructive' });
    },
  });

  // Delete email job mutation
  const deleteEmailJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const response = await fetch(`/api/admin/email-jobs/${jobId}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete email job');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Email job deleted successfully!' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/email/jobs'] });
      setJobToDelete('');
    },
    onError: (error: any) => {
      toast({ title: 'Error deleting email job', description: error.message, variant: 'destructive' });
    },
  });

  // Handle email job scheduling
  const handleScheduleEmail = () => {
    if (!scheduleTemplate) {
      toast({ title: 'Please select a template', variant: 'destructive' });
      return;
    }

    if (!scheduleDate || !scheduleTime) {
      toast({ title: 'Please select a date and time', variant: 'destructive' });
      return;
    }

    if (recipientType === 'single' && !selectedUserId) {
      toast({ title: 'Please select a user', variant: 'destructive' });
      return;
    }

    // Combine date and time in Eastern Time
    const selectedTemplate = templatesArray.find(t => t.key === scheduleTemplate);
    if (!selectedTemplate) {
      toast({ title: 'Selected template not found', variant: 'destructive' });
      return;
    }

    // Convert Eastern Time to UTC using the most reliable approach
    const [year, month, day] = scheduleDate.split('-').map(Number);
    const [hours, minutes] = scheduleTime.split(':').map(Number);
    
    // Create the date as if it were local time, then force it to be interpreted as Eastern Time
    // This is the most reliable cross-browser method for timezone conversion
    const localDate = new Date(year, month - 1, day, hours, minutes, 0, 0);
    
    // Get what this date would be in Eastern Time
    const easternFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    
    // Format the local date as if it were in Eastern Time to see the offset
    const easternParts = easternFormatter.formatToParts(localDate);
    const easternYear = parseInt(easternParts.find(p => p.type === 'year')?.value || '0');
    const easternMonth = parseInt(easternParts.find(p => p.type === 'month')?.value || '0');
    const easternDay = parseInt(easternParts.find(p => p.type === 'day')?.value || '0');
    const easternHour = parseInt(easternParts.find(p => p.type === 'hour')?.value || '0');
    const easternMinute = parseInt(easternParts.find(p => p.type === 'minute')?.value || '0');
    
    // Calculate the difference between what we want and what the browser thinks it is
    const wantedLocal = new Date(year, month - 1, day, hours, minutes, 0, 0);
    const actualEastern = new Date(easternYear, easternMonth - 1, easternDay, easternHour, easternMinute, 0, 0);
    
    const offsetMs = wantedLocal.getTime() - actualEastern.getTime();
    const correctedUtc = new Date(localDate.getTime() + offsetMs);
    
    // Verification
    const verification = correctedUtc.toLocaleString('en-US', {
      timeZone: 'America/New_York',
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
    
    console.log("TIMEZONE CONVERSION:", {
      userInput: `${scheduleDate} ${scheduleTime}`,
      localDate: localDate.toISOString(),
      easternDisplay: `${easternMonth}/${easternDay}/${easternYear}, ${easternHour}:${easternMinute.toString().padStart(2, '0')}`,
      offsetMs,
      finalUTC: correctedUtc.toISOString(),
      verification
    });
    
    const easternDate = correctedUtc;
    
    if (editingJobId) {
      // Update existing job
      updateEmailJobMutation.mutate({
        id: editingJobId,
        templateKey: scheduleTemplate,
        templateName: selectedTemplate.displayName,
        scheduledAt: easternDate.toISOString(),
        recipientType: recipientType,
        selectedUserId: selectedUserId
      });
    } else {
      // Create new job
      scheduleEmailMutation.mutate({
        templateKey: scheduleTemplate,
        templateName: selectedTemplate.displayName,
        scheduledAt: easternDate.toISOString(),
        recipientType: recipientType,
        selectedUserId: selectedUserId
      });
    }
  };

  // Handle editing a scheduled job
  const handleEditJob = (job: EmailJob) => {
    const scheduledAt = new Date(job.scheduledAt);
    
    // Convert to Eastern Time and format properly
    const easternDateTime = scheduledAt.toLocaleString('en-US', { 
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false  // Use 24-hour format to avoid AM/PM issues
    });
    
    // Parse the formatted string: "MM/DD/YYYY, HH:MM"
    const [datePart, timePart] = easternDateTime.split(', ');
    const [month, day, year] = datePart.split('/');
    const formattedDate = `${year}-${month}-${day}`;
    
    setEditingJobId(job.id);
    setScheduleTemplate(job.templateKey);
    setScheduleDate(formattedDate);
    setScheduleTime(timePart); // Already in HH:MM format
    
    // Pre-fill recipient settings
    const jobRecipientType = job.recipientType === 'single' ? 'single' : 'all';
    setRecipientType(jobRecipientType);
    setSelectedUserId(job.selectedUserId || '');
    setUserSearchQuery('');
  };

  // Handle canceling edit
  const handleCancelEdit = () => {
    setEditingJobId('');
    setScheduleTemplate('');
    setScheduleDate('');
    setScheduleTime('');
    setRecipientType('all');
    setSelectedUserId('');
    setUserSearchQuery('');
  };

  // Format job time in Eastern Time
  const formatJobTime = (date: Date) => {
    return date.toLocaleString('en-US', {
      timeZone: 'America/New_York',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }) + ' ET';
  };

  const handleSaveTemplate = () => {
    if (!editingSubject.trim()) {
      toast({ title: 'Please enter a subject line', variant: 'destructive' });
      return;
    }

    if (!editingContent.trim()) {
      toast({ title: 'Please enter email content', variant: 'destructive' });
      return;
    }

    if (!editingTemplateName.trim()) {
      toast({ title: 'Please enter a template name', variant: 'destructive' });
      return;
    }

    // For new templates, generate key from name. For existing templates, keep the original key
    const templateKey = selectedTemplate === 'new' 
      ? editingTemplateName.toLowerCase().replace(/\s+/g, '-')
      : selectedTemplate;

    // Determine if this is a new template or updating an existing one
    const isNewTemplate = selectedTemplate === 'new';
    const mutationData = {
      templateKey: templateKey,
      contentTitle: editingSubject,
      contentPreheader: editingPreheader,
      contentBody: editingContent,
    };

    if (isNewTemplate) {
      // Create new template
      saveTemplateMutation.mutate(mutationData);
    } else {
      // Update existing template - we need to use PUT method
      updateTemplateMutation.mutate({
        templateKey: selectedTemplate, // Pass the selected template key
        templateName: editingTemplateName,
        contentTitle: editingSubject,
        contentPreheader: editingPreheader,
        contentBody: editingContent,
      });
    }
  };

  const loadTemplate = (templateKey: string) => {
    const template = templatesArray.find((t: any) => t.key === templateKey);
    if (template) {
      setEditingSubject(template.subject || '');
      setEditingPreheader(template.preheader || '');
      setEditingContent(template.content || '');
      setEditingTemplateName(template.displayName || '');
    }
  };

  useEffect(() => {
    if (selectedTemplate && selectedTemplate !== 'new' && templatesArray.length > 0) {
      loadTemplate(selectedTemplate);
    } else if (selectedTemplate === 'new') {
      setEditingSubject('');
      setEditingPreheader('');
      setEditingContent('');
      setEditingTemplateName('');
    }
  }, [selectedTemplate]);

  // Timezone utilities
  const isDaylightSavingTime = (date: Date) => {
    const year = date.getFullYear();
    const dstStart = new Date(year, 2, 14 - new Date(year, 2, 1).getDay());
    const dstEnd = new Date(year, 10, 7 - new Date(year, 10, 1).getDay());
    return date >= dstStart && date < dstEnd;
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation('/admin')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Admin
          </Button>
          <div>
            <h1 className="text-3xl font-bold">Email Testing & Templates</h1>
            <p className="text-gray-600">Create, test, and manage email templates</p>
          </div>
        </div>

        <Tabs defaultValue="compose" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="compose" className="flex items-center gap-2">
              <Edit3 className="h-4 w-4" />
              Compose
            </TabsTrigger>
            <TabsTrigger value="jobs" className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Email Jobs
            </TabsTrigger>
          </TabsList>

          {/* Compose Tab */}
          <TabsContent value="compose">
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              {/* Main Composition Area */}
              <div className="xl:col-span-2 space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Edit3 className="h-5 w-5" />
                      Email Composition
                    </CardTitle>
                    <CardDescription>
                      Create and edit email templates with visual editor
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Template Selection */}
                    <div>
                      <Label htmlFor="template-select">Load Template</Label>
                      <div className="flex gap-2">
                        <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                          <SelectTrigger className="flex-1">
                            <SelectValue placeholder="Select a template or create new" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="new">Create New Template</SelectItem>
                            {templatesArray.map((template: any) => (
                              <SelectItem key={template.key} value={template.key}>
                                {template.displayName}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {selectedTemplate && selectedTemplate !== 'new' && selectedTemplate !== '' && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setTemplateToDelete(selectedTemplate)}
                            className="px-3"
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Template Name - show for both new and existing templates */}
                    {selectedTemplate && selectedTemplate !== '' && (
                      <div>
                        <Label htmlFor="template-name">Template Name</Label>
                        <input
                          id="template-name"
                          type="text"
                          value={editingTemplateName}
                          onChange={(e) => setEditingTemplateName(e.target.value)}
                          placeholder="Enter template name (e.g., 'Welcome Email')"
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        />
                        <p className="text-sm text-gray-500 mt-1">
                          Key will be: {editingTemplateName ? editingTemplateName.toLowerCase().replace(/\s+/g, '-') : 'template-key'}
                        </p>
                      </div>
                    )}

                    {/* Subject Line */}
                    <div>
                      <Label htmlFor="email-subject">Subject Line</Label>
                      <input
                        id="email-subject"
                        type="text"
                        value={editingSubject}
                        onChange={(e) => setEditingSubject(e.target.value)}
                        placeholder="Enter email subject"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </div>

                    {/* Preheader */}
                    <div>
                      <Label htmlFor="email-preheader">Preheader Text</Label>
                      <input
                        id="email-preheader"
                        type="text"
                        value={editingPreheader}
                        onChange={(e) => setEditingPreheader(e.target.value)}
                        placeholder="Preview text that appears after subject"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                      />
                    </div>

                    {/* Editor Toolbar */}
                    <div className="border-t pt-4">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-gray-700">Editor Tools:</span>
                          
                          {/* Add Button Tool */}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={addButton}
                            title="Add Button"
                          >
                            <MousePointer className="h-4 w-4" />
                          </Button>

                          {/* Add Tag Tool */}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={addTag}
                            title="Add Database Tag"
                          >
                            <Tag className="h-4 w-4" />
                          </Button>
                        </div>

                        {/* Editor Mode Toggle */}
                        <div className="flex items-center gap-1 bg-gray-100 rounded-md p-1">
                          <Button
                            type="button"
                            variant={editorMode === 'visual' ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => setEditorMode('visual')}
                            className="h-8 px-3 text-xs"
                          >
                            <Eye className="h-3 w-3 mr-1" />
                            Visual
                          </Button>
                          <Button
                            type="button"
                            variant={editorMode === 'html' ? 'default' : 'ghost'}
                            size="sm"
                            onClick={() => setEditorMode('html')}
                            className="h-8 px-3 text-xs"
                          >
                            <Type className="h-3 w-3 mr-1" />
                            HTML
                          </Button>
                        </div>
                      </div>

                      {/* Visual Editor Formatting Tools */}
                      {editorMode === 'visual' && (
                        <div className="flex flex-wrap items-center gap-1 mb-3 p-2 bg-gray-50 rounded-md">
                          {/* Text Format Dropdown */}
                          <Select onValueChange={formatText}>
                            <SelectTrigger className="w-24 h-8">
                              <SelectValue placeholder="Format" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="p">Paragraph</SelectItem>
                              <SelectItem value="h1">Heading 1</SelectItem>
                              <SelectItem value="h2">Heading 2</SelectItem>
                              <SelectItem value="h3">Heading 3</SelectItem>
                            </SelectContent>
                          </Select>

                          <div className="w-px h-6 bg-gray-300 mx-1" />

                          {/* Basic Formatting */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (visualEditorRef.current) {
                                visualEditorRef.current.focus();
                                document.execCommand('bold');
                              }
                            }}
                            className="h-8 w-8 p-0"
                            title="Bold"
                          >
                            <Bold className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (visualEditorRef.current) {
                                visualEditorRef.current.focus();
                                document.execCommand('italic');
                              }
                            }}
                            className="h-8 w-8 p-0"
                            title="Italic"
                          >
                            <Italic className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (visualEditorRef.current) {
                                visualEditorRef.current.focus();
                                document.execCommand('underline');
                              }
                            }}
                            className="h-8 w-8 p-0"
                            title="Underline"
                          >
                            <UnderlineIcon className="h-4 w-4" />
                          </Button>

                          <div className="w-px h-6 bg-gray-300 mx-1" />

                          {/* Text Color Dropdown */}
                          <Select onValueChange={applyTextColor}>
                            <SelectTrigger className="w-24 h-8">
                              <div className="flex items-center gap-1">
                                <Palette className="h-3 w-3" />
                                <span className="text-xs">Color</span>
                              </div>
                            </SelectTrigger>
                            <SelectContent>
                              {siteColors.map((color) => (
                                <SelectItem key={color.value} value={color.value}>
                                  <div className="flex items-center gap-2">
                                    <div
                                      className="w-3 h-3 rounded border"
                                      style={{ backgroundColor: color.value }}
                                    />
                                    <span className="text-xs">{color.name}</span>
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>

                          <div className="w-px h-6 bg-gray-300 mx-1" />

                          {/* Hyperlink */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={createLink}
                            className="h-8 w-8 p-0"
                            title="Add Link"
                          >
                            <LinkIcon className="h-4 w-4" />
                          </Button>

                          <div className="w-px h-6 bg-gray-300 mx-1" />

                          {/* Alignment */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (visualEditorRef.current) {
                                visualEditorRef.current.focus();
                                document.execCommand('justifyLeft');
                              }
                            }}
                            className="h-8 w-8 p-0"
                            title="Align Left"
                          >
                            <AlignLeft className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (visualEditorRef.current) {
                                visualEditorRef.current.focus();
                                document.execCommand('justifyCenter');
                              }
                            }}
                            className="h-8 w-8 p-0"
                            title="Align Center"
                          >
                            <AlignCenter className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (visualEditorRef.current) {
                                visualEditorRef.current.focus();
                                document.execCommand('justifyRight');
                              }
                            }}
                            className="h-8 w-8 p-0"
                            title="Align Right"
                          >
                            <AlignRight className="h-4 w-4" />
                          </Button>

                          <div className="w-px h-6 bg-gray-300 mx-1" />

                          {/* Lists */}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (visualEditorRef.current) {
                                visualEditorRef.current.focus();
                                document.execCommand('insertUnorderedList');
                              }
                            }}
                            className="h-8 w-8 p-0"
                            title="Bullet List"
                          >
                            <List className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (visualEditorRef.current) {
                                visualEditorRef.current.focus();
                                document.execCommand('insertOrderedList');
                              }
                            }}
                            className="h-8 w-8 p-0"
                            title="Numbered List"
                          >
                            <ListOrdered className="h-4 w-4" />
                          </Button>
                        </div>
                      )}

                      {/* Dual Mode Editor */}
                      <div className="border rounded-md min-h-[400px]">
                        {editorMode === 'html' ? (
                          <Textarea
                            ref={editorRef}
                            value={editingContent}
                            onChange={(e) => setEditingContent(e.target.value)}
                            placeholder="Enter your email content here. Use HTML tags for formatting. Click the tools above to insert buttons and database tags."
                            className="min-h-[400px] font-mono text-sm resize-none border-0 focus:ring-0"
                          />
                        ) : (
                          <div
                            ref={visualEditorRef}
                            contentEditable
                            onInput={handleVisualEditorChange}
                            onBlur={handleVisualEditorChange}
                            className="min-h-[400px] p-3 prose prose-sm max-w-none focus:outline-none"
                            style={{
                              fontFamily: 'system-ui, -apple-system, sans-serif',
                              lineHeight: '1.6',
                              color: '#333333'
                            }}
                            suppressContentEditableWarning={true}
                          />
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="flex gap-2 pt-4 border-t">
                        <Button 
                          onClick={handleSaveTemplate}
                          disabled={saveTemplateMutation.isPending}
                          className="flex items-center gap-2"
                        >
                          <Save className="h-4 w-4" />
                          {saveTemplateMutation.isPending ? 'Saving...' : 'Save Template'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Sidebar */}
              <div className="space-y-6">
                {/* Email Settings */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Settings className="h-5 w-5" />
                      Email Settings
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4 text-sm">
                      <div>
                        <strong>From:</strong> BumpaGo &lt;noreply@bumpago.com&gt;
                      </div>
                      <div>
                        <strong>SMTP:</strong> Configured via server
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Active Jobs */}
                {Object.keys(activeJobs).length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Clock className="h-5 w-5" />
                        Active Email Jobs
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {Object.values(activeJobs).map((job) => (
                          <div key={job.id} className="p-3 border rounded-lg">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-medium">{job.templateName}</span>
                              <Badge variant={job.status === 'processing' ? 'default' : 'secondary'}>
                                {job.status}
                              </Badge>
                            </div>
                            {job.status === 'processing' && (
                              <div className="space-y-1">
                                <div className="flex justify-between text-sm">
                                  <span>Progress</span>
                                  <span>{job.successCount}/{job.totalRecipients}</span>
                                </div>
                                <Progress value={(job.successCount / job.totalRecipients) * 100} />
                              </div>
                            )}
                            <div className="text-xs text-gray-500 mt-2">
                              Scheduled: {formatJobTime(new Date(job.scheduledAt))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>

          {/* Email Jobs Tab */}
          <TabsContent value="jobs">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Schedule Email Form */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Calendar className="h-5 w-5" />
                    {editingJobId ? 'Edit Email Campaign' : 'Schedule Email Campaign'}
                  </CardTitle>
                  <CardDescription>
                    {editingJobId ? 'Update the scheduled email campaign' : 'Schedule a template to be sent to all active users'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Template Selection */}
                  <div>
                    <Label htmlFor="schedule-template">Select Template</Label>
                    <Select value={scheduleTemplate} onValueChange={setScheduleTemplate}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a template to send" />
                      </SelectTrigger>
                      <SelectContent>
                        {templatesArray.map((template: any) => (
                          <SelectItem key={template.key} value={template.key}>
                            {template.displayName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Recipient Selection */}
                  <div>
                    <Label htmlFor="recipient-type">Select Recipients</Label>
                    <Select value={recipientType} onValueChange={(value: 'all' | 'single') => {
                      setRecipientType(value);
                      if (value === 'all') {
                        setSelectedUserId('');
                        setUserSearchQuery('');
                      }
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose who will receive the email" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4" />
                            All Users
                          </div>
                        </SelectItem>
                        <SelectItem value="single">
                          <div className="flex items-center gap-2">
                            <Mail className="h-4 w-4" />
                            Single User
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Single User Selection */}
                  {recipientType === 'single' && (
                    <div>
                      <Label htmlFor="user-search">Search User</Label>
                      <div className="space-y-2">
                        <Input
                          id="user-search"
                          type="text"
                          placeholder="Search by email or name..."
                          value={userSearchQuery}
                          onChange={(e) => setUserSearchQuery(e.target.value)}
                        />
                        {userSearchQuery && (
                          <div className="border rounded-lg max-h-40 overflow-y-auto">
                            {usersLoading ? (
                              <div className="p-3 text-center text-gray-500">Loading users...</div>
                            ) : filteredUsers.length === 0 ? (
                              <div className="p-3 text-center text-gray-500">No users found</div>
                            ) : (
                              filteredUsers.slice(0, 10).map((user: any) => (
                                <div
                                  key={user.id || user.email}
                                  className={`p-3 border-b last:border-b-0 cursor-pointer hover:bg-gray-50 ${
                                    selectedUserId === (user.id || user.email) ? 'bg-blue-50 border-blue-200' : ''
                                  }`}
                                  onClick={() => setSelectedUserId(user.id || user.email)}
                                >
                                  <div className="font-medium">{user.displayName || user.name || 'No Name'}</div>
                                  <div className="text-sm text-gray-500">{user.email}</div>
                                </div>
                              ))
                            )}
                          </div>
                        )}
                        {selectedUserId && (
                          <div className="p-2 bg-blue-50 border border-blue-200 rounded">
                            <div className="text-sm font-medium">Selected User:</div>
                            <div className="text-sm">
                              {(() => {
                                const user = usersArray.find((u: any) => (u.id || u.email) === selectedUserId);
                                return user ? `${user.displayName || user.name || 'No Name'} (${user.email})` : selectedUserId;
                              })()}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Date Selection */}
                  <div>
                    <Label htmlFor="schedule-date">Date (Eastern Time)</Label>
                    <Input
                      id="schedule-date"
                      type="date"
                      value={scheduleDate}
                      onChange={(e) => setScheduleDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                    />
                  </div>

                  {/* Time Selection */}
                  <div>
                    <Label htmlFor="schedule-time">Time (Eastern Time)</Label>
                    <Input
                      id="schedule-time"
                      type="time"
                      value={scheduleTime}
                      onChange={(e) => setScheduleTime(e.target.value)}
                    />
                  </div>

                  {/* Schedule/Update Button */}
                  <div className="flex gap-2">
                    <Button
                      onClick={handleScheduleEmail}
                      disabled={(scheduleEmailMutation.isPending || updateEmailJobMutation.isPending) || !scheduleTemplate || !scheduleDate || !scheduleTime}
                      className="flex-1 flex items-center gap-2"
                    >
                      <Play className="h-4 w-4" />
                      {(scheduleEmailMutation.isPending || updateEmailJobMutation.isPending) ? 
                        (editingJobId ? 'Updating...' : 'Scheduling...') : 
                        (editingJobId ? 'Update Email' : 'Schedule Email')
                      }
                    </Button>
                    {editingJobId && (
                      <Button
                        onClick={handleCancelEdit}
                        variant="outline"
                        className="flex items-center gap-2"
                      >
                        Cancel
                      </Button>
                    )}
                  </div>

                  {/* Preview Selected Template */}
                  {scheduleTemplate && (
                    <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                      <p className="text-sm font-medium">Preview:</p>
                      <p className="text-sm text-gray-600 mt-1">
                        Template: {templatesArray.find(t => t.key === scheduleTemplate)?.displayName}
                      </p>
                      {scheduleDate && scheduleTime && (
                        <p className="text-sm text-gray-600">
                          Will send: {new Date(`${scheduleDate}T${scheduleTime}`).toLocaleString('en-US', {
                            timeZone: 'America/New_York',
                            weekday: 'long',
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                            timeZoneName: 'short'
                          })}
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Email Job History */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Recent Email Jobs
                  </CardTitle>
                  <CardDescription>
                    View recent email job status and results
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {emailJobsArray.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      No email jobs found.
                    </div>
                  ) : (
                    <ScrollArea className="h-[600px]">
                      <div className="space-y-4">
                        {emailJobsArray.slice(0, 10).map((job: EmailJob) => (
                          <div key={job.id} className="border rounded-lg p-4">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex-1">
                                <h3 className="font-medium">{job.templateName}</h3>
                                <p className="text-sm text-gray-500">
                                  Scheduled: {formatJobTime(new Date(job.scheduledAt))}
                                </p>
                                {job.recipientInfo && (
                                  <p className="text-sm text-blue-600">
                                    Recipients: {job.recipientInfo}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge
                                  variant={
                                    job.status === 'completed' ? 'default' :
                                    job.status === 'failed' ? 'destructive' :
                                    job.status === 'processing' ? 'secondary' :
                                    'outline'
                                  }
                                >
                                  {job.status}
                                </Badge>
                                {(job.status === 'pending' || job.status === 'scheduled') && (
                                  <div className="flex gap-1">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => handleEditJob(job)}
                                      className="h-8 w-8 p-0"
                                      title="Edit job"
                                    >
                                      <Edit3 className="h-4 w-4" />
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => setJobToDelete(job.id)}
                                      className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                                      title="Delete job"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </Button>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-4 text-sm">
                              <div>
                                <span className="text-gray-500">Total:</span> {job.totalRecipients}
                              </div>
                              <div>
                                <span className="text-gray-500">Sent:</span> {job.successCount}
                              </div>
                              <div>
                                <span className="text-gray-500">Failed:</span> {job.failedCount}
                              </div>
                            </div>

                            {job.status === 'processing' && (
                              <div className="mt-3">
                                <div className="flex justify-between text-sm mb-1">
                                  <span>Progress</span>
                                  <span>{job.successCount}/{job.totalRecipients}</span>
                                </div>
                                <Progress value={(job.successCount / job.totalRecipients) * 100} />
                              </div>
                            )}

                            {job.failedCount > 0 && (
                              <div className="mt-3">
                                <details className="text-sm">
                                  <summary className="cursor-pointer text-red-600">
                                    View Failed Emails ({job.failedCount})
                                  </summary>
                                  <div className="mt-2 p-2 bg-red-50 rounded max-h-32 overflow-y-auto">
                                    {job.failedEmails.map((email, i) => (
                                      <div key={i} className="text-xs text-red-700">{email}</div>
                                    ))}
                                  </div>
                                </details>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        {/* Delete Template Confirmation */}
        <Dialog open={!!templateToDelete} onOpenChange={() => setTemplateToDelete('')}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Template</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete the template "{templateToDelete}"? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setTemplateToDelete('')}>
                Cancel
              </Button>
              <Button 
                variant="destructive" 
                onClick={() => deleteTemplateMutation.mutate(templateToDelete)}
                disabled={deleteTemplateMutation.isPending}
              >
                {deleteTemplateMutation.isPending ? 'Deleting...' : 'Delete'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Job Confirmation Dialog */}
        <Dialog open={!!jobToDelete} onOpenChange={() => setJobToDelete('')}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Email Job</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this scheduled email job? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setJobToDelete('')}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => deleteEmailJobMutation.mutate(jobToDelete)}
                disabled={deleteEmailJobMutation.isPending}
              >
                {deleteEmailJobMutation.isPending ? 'Deleting...' : 'Delete Job'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}

export default EmailTest;