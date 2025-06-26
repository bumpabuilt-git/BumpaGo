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
import { Mail, Send, CheckCircle, ArrowLeft, Shield, Edit3, Save, Eye, Bold, Italic, Underline as UnderlineIcon, AlignLeft, AlignCenter, AlignRight, List, ListOrdered, Link as LinkIcon, Plus, Palette, Type, Megaphone, Settings, Clock, Play, Pause, Trash2, Calendar, Users, AlertCircle, CheckCircle2, MousePointer, Tag } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
// Using simple HTML textarea with custom toolbar for better compatibility
import Layout from '@/components/Layout';

interface EmailJob {
  id: string;
  templateKey: string;
  templateName: string;
  scheduledAt: Date;
  status: 'pending' | 'processing' | 'completed' | 'failed';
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
}

export default function EmailTest() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const wsRef = useRef<WebSocket | null>(null);

  // Email composition states
  const [editingTemplate, setEditingTemplate] = useState('');
  const [editingTitle, setEditingTitle] = useState('');
  const [editingPreheader, setEditingPreheader] = useState('');
  const [editingContent, setEditingContent] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('new');
  const [recipientFilter, setRecipientFilter] = useState('all');
  const [scheduledDate, setScheduledDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [jobProgress, setJobProgress] = useState<{ [key: string]: number }>({});
  const [jobStatuses, setJobStatuses] = useState<{ [key: string]: string }>({});
  const [activeJobs, setActiveJobs] = useState<{ [key: string]: EmailJob }>({});
  const [templateToDelete, setTemplateToDelete] = useState('');
  const [editorMode, setEditorMode] = useState<'html' | 'visual'>('visual');

  // Editor state for textarea and visual editor
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const visualEditorRef = useRef<HTMLDivElement>(null);

  const insertTextAtCursor = (text: string) => {
    if (editorMode === 'html' && editorRef.current) {
      const start = editorRef.current.selectionStart;
      const end = editorRef.current.selectionEnd;
      const currentContent = editingContent;
      const newContent = currentContent.substring(0, start) + text + currentContent.substring(end);
      setEditingContent(newContent);
      
      // Set cursor position after inserted text
      setTimeout(() => {
        if (editorRef.current) {
          editorRef.current.selectionStart = editorRef.current.selectionEnd = start + text.length;
          editorRef.current.focus();
        }
      }, 0);
    } else if (editorMode === 'visual' && visualEditorRef.current) {
      // Insert at current cursor position in visual editor
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = text;
        const fragment = document.createDocumentFragment();
        while (tempDiv.firstChild) {
          fragment.appendChild(tempDiv.firstChild);
        }
        range.deleteContents();
        range.insertNode(fragment);
        
        // Update content state from visual editor
        setEditingContent(visualEditorRef.current.innerHTML);
      } else {
        // Fallback: append to end
        visualEditorRef.current.innerHTML += text;
        setEditingContent(visualEditorRef.current.innerHTML);
      }
    } else {
      // Fallback: append to end
      setEditingContent(editingContent + text);
    }
  };

  const handleVisualEditorChange = () => {
    if (visualEditorRef.current) {
      setEditingContent(visualEditorRef.current.innerHTML);
    }
  };

  // Sync content when switching between modes
  useEffect(() => {
    if (editorMode === 'visual' && visualEditorRef.current) {
      visualEditorRef.current.innerHTML = editingContent;
    }
  }, [editorMode, editingContent]);

  const addButton = () => {
    const buttonText = window.prompt('Enter button text:');
    if (!buttonText) return;
    
    const buttonUrl = window.prompt('Enter button URL:');
    if (!buttonUrl) return;
    
    const buttonHtml = `\n<div style="margin: 20px 0; text-align: center;"><a href="${buttonUrl}" target="_blank" style="display: inline-block; padding: 15px 30px; font-family: Barlow, Arial, sans-serif; font-size: 16px; font-weight: bold; color: #ffffff !important; text-decoration: none; border-radius: 15px; background-color: #173075; line-height: 1.4; min-width: 200px; text-align: center;">${buttonText}</a></div>\n`;
    
    insertTextAtCursor(buttonHtml);
    
    toast({
      title: "Button Added",
      description: "Button inserted at cursor position with proper styling.",
    });
  };

  const addTag = () => {
    const tagOptions = [
      { label: 'Profile First Name', value: '{{profile.firstName}}' },
      { label: 'Profile Last Name', value: '{{profile.lastName}}' },
      { label: 'Collection Name', value: '{{hunt.name}}' },
      { label: 'Item Name', value: '{{item.name}}' },
      { label: 'Location Name', value: '{{location.name}}' },
      { label: 'User Email', value: '{{user.email}}' },
    ];
    
    const selectedTag = window.prompt(
      'Select a tag:\n' + 
      tagOptions.map((opt, i) => `${i + 1}. ${opt.label}`).join('\n') +
      '\n\nEnter number (1-6):'
    );
    
    const tagIndex = parseInt(selectedTag || '0') - 1;
    if (tagIndex >= 0 && tagIndex < tagOptions.length) {
      const tagHtml = `<span style="background-color: #e3f2fd; padding: 2px 6px; border-radius: 4px; font-family: monospace; color: #1976d2;">${tagOptions[tagIndex].value}</span>`;
      insertTextAtCursor(tagHtml);
      
      toast({
        title: "Tag Added",
        description: `Added ${tagOptions[tagIndex].label} tag at cursor position.`,
      });
    }
  };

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
        setEditingTemplate(selectedTemplate);
        setEditingTitle(template.title || '');
        setEditingPreheader(template.preheader || '');
        setEditingContent(template.content || '');
      }
    } else if (selectedTemplate === 'new') {
      setEditingTemplate('');
      setEditingTitle('');
      setEditingPreheader('');
      setEditingContent('');
    }
  }, [selectedTemplate, templates]);

  const saveTemplateMutation = useMutation({
    mutationFn: async (templateData: any) => {
      const response = await fetch('/api/admin/email/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(templateData),
      });
      if (!response.ok) throw new Error('Failed to save template');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Template saved successfully" });
      refetchTemplates();
    },
    onError: (error: any) => {
      toast({ title: "Failed to save template", description: error.message, variant: "destructive" });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (templateKey: string) => {
      const response = await fetch(`/api/admin/email/templates/${templateKey}`, {
        method: 'DELETE',
      });
      if (!response.ok) throw new Error('Failed to delete template');
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Template deleted successfully" });
      refetchTemplates();
      setTemplateToDelete('');
      if (selectedTemplate === templateToDelete) {
        setSelectedTemplate('new');
      }
    },
    onError: (error: any) => {
      toast({ title: "Failed to delete template", description: error.message, variant: "destructive" });
    },
  });

  const sendEmailMutation = useMutation({
    mutationFn: async (emailData: any) => {
      const response = await fetch('/api/admin/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(emailData),
      });
      if (!response.ok) throw new Error('Failed to send email');
      return response.json();
    },
    onSuccess: (data) => {
      if (data.jobId) {
        toast({ 
          title: "Email job started", 
          description: `Job ID: ${data.jobId}. Monitor progress below.` 
        });
      } else {
        toast({ title: "Email sent successfully" });
      }
    },
    onError: (error: any) => {
      toast({ title: "Failed to send email", description: error.message, variant: "destructive" });
    },
  });

  const { data: emailJobs, refetch: refetchEmailJobs } = useQuery({
    queryKey: ['/api/admin/email/jobs'],
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  // Setup WebSocket connection for real-time job updates
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    wsRef.current = new WebSocket(wsUrl);
    
    wsRef.current.onopen = () => {
      console.log('WebSocket connected for email job updates');
    };
    
    wsRef.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'email-job-update') {
          const { jobId, progress, status, successCount, failedCount, totalRecipients } = data;
          
          setJobProgress(prev => ({ ...prev, [jobId]: progress || 0 }));
          setJobStatuses(prev => ({ ...prev, [jobId]: status }));
          
          // Update active jobs
          setActiveJobs(prev => ({
            ...prev,
            [jobId]: {
              ...prev[jobId],
              status,
              successCount: successCount || 0,
              failedCount: failedCount || 0,
              totalRecipients: totalRecipients || prev[jobId]?.totalRecipients || 0
            }
          }));

          // Refresh email jobs data when job completes
          if (status === 'completed' || status === 'failed') {
            refetchEmailJobs();
          }
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };
    
    wsRef.current.onclose = () => {
      console.log('WebSocket disconnected');
    };
    
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [refetchEmailJobs]);

  // Update active jobs when email jobs data changes
  useEffect(() => {
    if (emailJobs && Array.isArray(emailJobs)) {
      const newActiveJobs: { [key: string]: EmailJob } = {};
      emailJobs.forEach((job: EmailJob) => {
        newActiveJobs[job.id] = job;
        if (job.status === 'processing') {
          setJobStatuses(prev => ({ ...prev, [job.id]: job.status }));
        }
      });
      setActiveJobs(newActiveJobs);
    }
  }, [emailJobs]);

  const handleSaveTemplate = () => {
    if (!editingTemplate.trim()) {
      toast({ title: "Please enter a template name", variant: "destructive" });
      return;
    }

    saveTemplateMutation.mutate({
      templateKey: editingTemplate,
      title: editingTitle,
      preheader: editingPreheader,
      content: editingContent,
    });
  };

  const isDaylightSavingTime = (date: Date) => {
    const january = new Date(date.getFullYear(), 0, 1);
    const july = new Date(date.getFullYear(), 6, 1);
    const stdTimezoneOffset = Math.max(january.getTimezoneOffset(), july.getTimezoneOffset());
    return date.getTimezoneOffset() < stdTimezoneOffset;
  };

  const handleSendEmail = () => {
    if (!editingTitle.trim() || !editingContent.trim()) {
      toast({ title: "Please fill in title and content", variant: "destructive" });
      return;
    }

    let scheduledAt: Date | undefined;
    if (scheduledDate && scheduledTime) {
      const localDateTime = new Date(`${scheduledDate}T${scheduledTime}`);
      
      // Convert to Eastern Time
      const now = new Date();
      const isDST = isDaylightSavingTime(now);
      const easternOffset = isDST ? -4 : -5; // EDT is UTC-4, EST is UTC-5
      
      // Get the timezone offset of the local time
      const localOffset = localDateTime.getTimezoneOffset() / 60;
      
      // Calculate the difference and adjust
      const offsetDiff = localOffset - easternOffset;
      scheduledAt = new Date(localDateTime.getTime() + (offsetDiff * 60 * 60 * 1000));
      
      console.log('Local time:', localDateTime);
      console.log('Eastern time (scheduled):', scheduledAt);
      console.log('Is DST:', isDST);
      console.log('Eastern offset:', easternOffset);
    }

    sendEmailMutation.mutate({
      templateKey: editingTemplate || 'temp',
      title: editingTitle,
      preheader: editingPreheader,
      content: editingContent,
      recipientFilter,
      scheduledAt: scheduledAt?.toISOString(),
    });
  };

  const retryFailedEmails = async (jobId: string) => {
    try {
      const response = await fetch(`/api/admin/email/jobs/${jobId}/retry`, {
        method: 'POST',
      });
      if (!response.ok) throw new Error('Failed to retry failed emails');
      
      const result = await response.json();
      toast({ 
        title: "Retry job started", 
        description: `Retrying ${result.failedEmailCount} failed emails. Job ID: ${result.retryJobId}` 
      });
      
      // Refresh the jobs list
      refetchEmailJobs();
    } catch (error: any) {
      toast({ 
        title: "Failed to retry emails", 
        description: error.message, 
        variant: "destructive" 
      });
    }
  };

  const formatJobTime = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(new Date(date));
  };

  const getJobStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'default';
      case 'processing': return 'secondary';
      case 'failed': return 'destructive';
      case 'pending': return 'outline';
      default: return 'secondary';
    }
  };

  return (
    <Layout>
      <div className="container mx-auto py-8 px-4">
        <div className="flex items-center gap-4 mb-8">
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => navigate('/admin')}
            className="flex items-center gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Admin
          </Button>
          <div className="flex items-center gap-2">
            <Mail className="h-6 w-6 text-blue-600" />
            <h1 className="text-3xl font-bold">Email Template Editor</h1>
          </div>
        </div>

        <Tabs defaultValue="compose" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="compose" className="flex items-center gap-2">
              <Edit3 className="h-4 w-4" />
              Compose & Send
            </TabsTrigger>
            <TabsTrigger value="templates" className="flex items-center gap-2">
              <Save className="h-4 w-4" />
              Manage Templates
            </TabsTrigger>
            <TabsTrigger value="jobs" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              Email Jobs
            </TabsTrigger>
          </TabsList>

          {/* Compose & Send Tab */}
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
                      <Select value={selectedTemplate} onValueChange={setSelectedTemplate}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a template or create new" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="new">Create New Template</SelectItem>
                          {templates && typeof templates === 'object' ? Object.keys(templates).map((key) => (
                            <SelectItem key={key} value={key}>
                              {((templates as Record<string, any>)[key])?.title || key}
                            </SelectItem>
                          )) : null}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Template Name (for saving) */}
                    <div>
                      <Label htmlFor="template-name">Template Name (for saving)</Label>
                      <Input
                        id="template-name"
                        value={editingTemplate}
                        onChange={(e) => setEditingTemplate(e.target.value)}
                        placeholder="Enter template name to save"
                      />
                    </div>

                    {/* Email Subject */}
                    <div>
                      <Label htmlFor="email-title">Email Subject *</Label>
                      <Input
                        id="email-title"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        placeholder="Enter email subject line"
                        required
                      />
                    </div>

                    {/* Email Preheader */}
                    <div>
                      <Label htmlFor="email-preheader">Preheader Text</Label>
                      <Input
                        id="email-preheader"
                        value={editingPreheader}
                        onChange={(e) => setEditingPreheader(e.target.value)}
                        placeholder="Preview text that appears after subject"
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
                        <div className="flex items-center gap-1 mb-3 p-2 bg-gray-50 rounded-md">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => document.execCommand('bold')}
                            className="h-8 w-8 p-0"
                            title="Bold"
                          >
                            <Bold className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => document.execCommand('italic')}
                            className="h-8 w-8 p-0"
                            title="Italic"
                          >
                            <Italic className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => document.execCommand('underline')}
                            className="h-8 w-8 p-0"
                            title="Underline"
                          >
                            <UnderlineIcon className="h-4 w-4" />
                          </Button>
                          <div className="w-px h-6 bg-gray-300 mx-1" />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => document.execCommand('justifyLeft')}
                            className="h-8 w-8 p-0"
                            title="Align Left"
                          >
                            <AlignLeft className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => document.execCommand('justifyCenter')}
                            className="h-8 w-8 p-0"
                            title="Align Center"
                          >
                            <AlignCenter className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => document.execCommand('justifyRight')}
                            className="h-8 w-8 p-0"
                            title="Align Right"
                          >
                            <AlignRight className="h-4 w-4" />
                          </Button>
                          <div className="w-px h-6 bg-gray-300 mx-1" />
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => document.execCommand('insertUnorderedList')}
                            className="h-8 w-8 p-0"
                            title="Bullet List"
                          >
                            <List className="h-4 w-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => document.execCommand('insertOrderedList')}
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
                            dangerouslySetInnerHTML={{ __html: editingContent }}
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
                  <CardContent className="space-y-4">
                    {/* Recipients */}
                    <div>
                      <Label htmlFor="recipients">Recipients</Label>
                      <Select value={recipientFilter} onValueChange={setRecipientFilter}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Users</SelectItem>
                          <SelectItem value="validated">Email Validated Users</SelectItem>
                          <SelectItem value="unvalidated">Unvalidated Users</SelectItem>
                          <SelectItem value="recent">Recent Users (30 days)</SelectItem>
                          <SelectItem value="active">Active Users</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Schedule Settings */}
                    <div className="space-y-2">
                      <Label>Schedule Email (Optional)</Label>
                      <div className="space-y-2">
                        <Input
                          type="date"
                          value={scheduledDate}
                          onChange={(e) => setScheduledDate(e.target.value)}
                          min={new Date().toISOString().split('T')[0]}
                        />
                        <Input
                          type="time"
                          value={scheduledTime}
                          onChange={(e) => setScheduledTime(e.target.value)}
                        />
                      </div>
                      <p className="text-xs text-gray-500">
                        Times are in Eastern Time Zone
                      </p>
                    </div>

                    {/* Send Button */}
                    <Button 
                      onClick={handleSendEmail}
                      disabled={sendEmailMutation.isPending}
                      className="w-full flex items-center gap-2"
                    >
                      <Send className="h-4 w-4" />
                      {sendEmailMutation.isPending ? 'Sending...' : (scheduledDate ? 'Schedule Email' : 'Send Now')}
                    </Button>
                  </CardContent>
                </Card>

                {/* Live Preview */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Eye className="h-5 w-5" />
                      Live Preview
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="bg-gray-50 p-4 rounded-lg min-h-[200px]">
                      <div className="border-b pb-3 mb-3">
                        <div className="text-sm text-gray-600 mb-1">Subject: {editingTitle || 'No subject'}</div>
                        <div className="text-xs text-gray-500">Preheader: {editingPreheader || 'No preheader'}</div>
                      </div>
                      <div 
                        className="prose prose-sm max-w-none"
                        dangerouslySetInnerHTML={{ __html: editingContent || '<p>No content yet...</p>' }}
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Manage Templates Tab */}
          <TabsContent value="templates">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Save className="h-5 w-5" />
                  Saved Templates
                </CardTitle>
                <CardDescription>
                  Manage your saved email templates
                </CardDescription>
              </CardHeader>
              <CardContent>
                {templatesLoading ? (
                  <div className="text-center py-8">Loading templates...</div>
                ) : templates && Object.keys(templates).length > 0 ? (
                  <div className="space-y-4">
                    {Object.entries(templates).map(([key, template]: [string, any]) => (
                      <div key={key} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start">
                          <div className="flex-1">
                            <h3 className="font-medium">{template.title || key}</h3>
                            <p className="text-sm text-gray-600 mt-1">
                              {template.preheader || 'No preheader'}
                            </p>
                            <div 
                              className="text-xs text-gray-500 mt-2 line-clamp-2"
                              dangerouslySetInnerHTML={{ 
                                __html: template.content?.substring(0, 100) + '...' || 'No content' 
                              }}
                            />
                          </div>
                          <div className="flex gap-2 ml-4">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setSelectedTemplate(key)}
                            >
                              Load
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setTemplateToDelete(key)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    No templates saved yet. Create and save a template to see it here.
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Email Jobs Tab */}
          <TabsContent value="jobs">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Email Jobs
                </CardTitle>
                <CardDescription>
                  Monitor email sending progress and job history
                </CardDescription>
              </CardHeader>
              <CardContent>
                {emailJobs && Array.isArray(emailJobs) && emailJobs.length > 0 ? (
                  <div className="space-y-4">
                    {emailJobs.map((job: EmailJob) => (
                      <div key={job.id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="font-medium">{job.templateName}</h3>
                              <Badge variant={getJobStatusColor(job.status)}>
                                {job.status}
                              </Badge>
                              {job.isRetryJob && (
                                <Badge variant="outline">Retry Job</Badge>
                              )}
                            </div>
                            <div className="text-sm text-gray-600 mt-1">
                              Job ID: {job.id}
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              {job.status === 'pending' ? 'Scheduled' : 
                               job.status === 'processing' ? 'Started' :
                               job.status === 'completed' ? 'Completed' : 'Started'}: {formatJobTime(
                                job.status === 'pending' ? job.scheduledAt :
                                job.status === 'processing' && job.startedAt ? job.startedAt :
                                job.status === 'completed' && job.completedAt ? job.completedAt :
                                job.startedAt || job.scheduledAt
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Progress Bar */}
                        {job.status === 'processing' && (
                          <div className="mb-3">
                            <div className="flex justify-between text-sm mb-1">
                              <span>Progress</span>
                              <span>{jobProgress[job.id] || 0}%</span>
                            </div>
                            <Progress value={jobProgress[job.id] || 0} className="h-2" />
                          </div>
                        )}

                        {/* Job Statistics */}
                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div>
                            <div className="text-gray-600">Total Recipients</div>
                            <div className="font-medium">{job.totalRecipients}</div>
                          </div>
                          <div>
                            <div className="text-gray-600">Successful</div>
                            <div className="font-medium text-green-600">{job.successCount}</div>
                          </div>
                          <div>
                            <div className="text-gray-600">Failed</div>
                            <div className="font-medium text-red-600">{job.failedCount}</div>
                          </div>
                        </div>

                        {/* Retry Button for Failed Jobs */}
                        {job.status === 'completed' && job.failedCount > 0 && !job.retryJobId && (
                          <div className="mt-3 pt-3 border-t">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => retryFailedEmails(job.id)}
                              className="flex items-center gap-2"
                            >
                              <AlertCircle className="h-4 w-4" />
                              Retry Failed Emails ({job.failedCount})
                            </Button>
                          </div>
                        )}

                        {/* Show Retry Job Link */}
                        {job.retryJobId && (
                          <div className="mt-3 pt-3 border-t text-sm text-gray-600">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4" />
                              Retry job created: {job.retryJobId}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    No email jobs yet. Send an email to see job history here.
                  </div>
                )}
              </CardContent>
            </Card>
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
      </div>
    </Layout>
  );
}