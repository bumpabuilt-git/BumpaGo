import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, CheckCircle, XCircle, AlertCircle, Loader2, Mail, Send } from "lucide-react";
import ModeratorRoute from "@/components/ModeratorRoute";
import Layout from "@/components/Layout";
import { useToast } from "@/hooks/use-toast";

interface KlaviyoTestResult {
  success: boolean;
  message: string;
  data?: any;
}

interface User {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
}

export default function KlaviyoTest() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<KlaviyoTestResult | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [sendingEmail, setSendingEmail] = useState(false);

  // Fetch users for the dropdown
  const { data: users, isLoading: usersLoading } = useQuery<User[]>({
    queryKey: ['/api/admin/users'],
    queryFn: async () => {
      const response = await fetch('/api/admin/users');
      if (!response.ok) throw new Error('Failed to fetch users');
      return response.json();
    }
  });

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);

    try {
      const response = await fetch('/api/admin/klaviyo/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const result = await response.json();
      setTestResult(result);

      if (result.success) {
        toast({
          title: "Connection Successful",
          description: "Successfully connected to Klaviyo API",
        });
      } else {
        toast({
          title: "Connection Failed",
          description: result.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      const errorResult = {
        success: false,
        message: "Failed to test connection. Please check your network and try again.",
      };
      setTestResult(errorResult);
      toast({
        title: "Test Failed",
        description: errorResult.message,
        variant: "destructive",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!selectedUserId) {
      toast({
        title: "No User Selected",
        description: "Please select a user to send the test email to.",
        variant: "destructive",
      });
      return;
    }

    const selectedUser = users?.find(user => user.id.toString() === selectedUserId);
    if (!selectedUser) {
      toast({
        title: "User Not Found",
        description: "Selected user could not be found.",
        variant: "destructive",
      });
      return;
    }

    setSendingEmail(true);

    try {
      const response = await fetch('/api/admin/klaviyo/send-test-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userEmail: selectedUser.email,
          userName: selectedUser.firstName || selectedUser.lastName ? 
            `${selectedUser.firstName} ${selectedUser.lastName}`.trim() : 'BumpaGo User'
        }),
      });

      const result = await response.json();

      if (result.success) {
        toast({
          title: "Email Sent Successfully",
          description: `Test email sent to ${selectedUser.email}`,
        });
      } else {
        toast({
          title: "Email Send Failed",
          description: result.message,
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Send Failed",
        description: "Failed to send test email. Please check your connection and try again.",
        variant: "destructive",
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const getStatusIcon = () => {
    if (testing) {
      return <Loader2 className="h-5 w-5 animate-spin text-blue-500" />;
    }
    if (testResult?.success) {
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    }
    if (testResult && !testResult.success) {
      return <XCircle className="h-5 w-5 text-red-500" />;
    }
    return <AlertCircle className="h-5 w-5 text-gray-400" />;
  };

  const getStatusText = () => {
    if (testing) return "Testing connection...";
    if (testResult?.success) return "Connected successfully";
    if (testResult && !testResult.success) return "Connection failed";
    return "Not tested";
  };

  return (
    <ModeratorRoute>
      <Layout>
        <div className="p-6 max-w-4xl mx-auto">
          {/* Back to Admin Button */}
          <div className="mb-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/admin")}
              className="text-navy hover:bg-navy/10"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Admin
            </Button>
          </div>

          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center space-x-3">
              <Mail className="h-8 w-8 text-purple-600" />
              <div>
                <h1 className="text-3xl font-bold text-gray-900">Klaviyo Integration Test</h1>
                <p className="text-gray-600 mt-1">Test your connection to the Klaviyo email platform</p>
              </div>
            </div>

            {/* Connection Status Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  {getStatusIcon()}
                  <span>Connection Status</span>
                </CardTitle>
                <CardDescription>
                  Test the API connection to your Klaviyo account
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{getStatusText()}</p>
                    {testResult && (
                      <p className="text-sm text-gray-600 mt-1">{testResult.message}</p>
                    )}
                  </div>
                  <Button 
                    onClick={handleTestConnection} 
                    disabled={testing}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    {testing ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Testing...
                      </>
                    ) : (
                      "Test Connection"
                    )}
                  </Button>
                </div>

                {/* Results Display */}
                {testResult?.data && (
                  <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                    <h4 className="font-medium text-gray-900 mb-2">Account Information</h4>
                    <div className="space-y-2 text-sm">
                      {testResult.data.account_name && (
                        <p><span className="font-medium">Account:</span> {testResult.data.account_name}</p>
                      )}
                      {testResult.data.account_id && (
                        <p><span className="font-medium">Account ID:</span> {testResult.data.account_id}</p>
                      )}
                      {testResult.data.timezone && (
                        <p><span className="font-medium">Timezone:</span> {testResult.data.timezone}</p>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Send Test Email Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Send className="h-5 w-5 text-purple-600" />
                  <span>Send Test Email</span>
                </CardTitle>
                <CardDescription>
                  Send a test email through Klaviyo to any BumpaGo user
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-gray-900">Select User</label>
                  <Select
                    value={selectedUserId}
                    onValueChange={setSelectedUserId}
                    disabled={usersLoading || !users}
                  >
                    <SelectTrigger>
                      <SelectValue 
                        placeholder={usersLoading ? "Loading users..." : "Choose a user to send test email to"} 
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {users?.filter(user => user.id !== null && user.id !== undefined).map((user) => (
                        <SelectItem key={user.id} value={user.id.toString()}>
                          {user.firstName || user.lastName ? 
                            `${user.firstName} ${user.lastName}`.trim() : 'Unnamed User'} ({user.email})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div>
                    <p className="text-sm text-gray-600">
                      This will send a simple test email to verify your Klaviyo integration is working.
                    </p>
                  </div>
                  <Button 
                    onClick={handleSendTestEmail}
                    disabled={sendingEmail || !selectedUserId || !testResult?.success}
                    className="bg-purple-600 hover:bg-purple-700"
                  >
                    {sendingEmail ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-2" />
                        Send Test Email
                      </>
                    )}
                  </Button>
                </div>

                {!testResult?.success && (
                  <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                    <p className="text-sm text-yellow-800">
                      Please test your connection first before sending emails.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Setup Instructions Card */}
            <Card>
              <CardHeader>
                <CardTitle>Setup Instructions</CardTitle>
                <CardDescription>
                  How to configure Klaviyo integration
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="prose prose-sm max-w-none">
                  <h4>To connect your Klaviyo account:</h4>
                  <ol className="list-decimal list-inside space-y-2">
                    <li>Log into your Klaviyo account at klaviyo.com</li>
                    <li>Go to Account → Settings → API Keys</li>
                    <li>Generate a Private API Key with the required permissions</li>
                    <li>Copy the API key and provide it when prompted</li>
                    <li>Test the connection using the button above</li>
                  </ol>
                  <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                    <p className="text-sm text-yellow-800">
                      <strong>Note:</strong> Your API key will be stored securely in environment variables.
                      Never share your private API key or expose it in client-side code.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    </ModeratorRoute>
  );
}