import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { Store, Users, Trophy, Sparkles } from "lucide-react";
import { insertPartnershipInquirySchema, type InsertPartnershipInquiry } from "@shared/schema";
import Layout from "@/components/Layout";

export default function BusinessPartnership() {
  const [isSubmitted, setIsSubmitted] = useState(false);
  const { toast } = useToast();

  // Fetch platform statistics
  const { data: platformStats, isLoading: statsLoading } = useQuery({
    queryKey: ['/api/platform-stats'],
    queryFn: async () => {
      const response = await fetch('/api/platform-stats');
      if (!response.ok) {
        throw new Error('Failed to fetch platform stats');
      }
      return response.json();
    }
  });

  const form = useForm<InsertPartnershipInquiry>({
    resolver: zodResolver(insertPartnershipInquirySchema),
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      businessName: "",
      street: "",
      city: "",
      state: "",
      zip: "",
      website: "",
      facebookHandle: "",
      instagramHandle: "",
      partnershipReason: "",
      promotionStrategy: "",
    },
  });

  const submitPartnershipMutation = useMutation({
    mutationFn: async (data: InsertPartnershipInquiry) => {
      const response = await fetch("/api/partnership-inquiries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error("Failed to submit partnership inquiry");
      }

      return response.json();
    },
    onSuccess: () => {
      setIsSubmitted(true);
      toast({
        title: "Partnership inquiry submitted!",
        description: "We'll review your application and get back to you soon.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit partnership inquiry. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertPartnershipInquiry) => {
    submitPartnershipMutation.mutate(data);
  };

  if (isSubmitted) {
    return (
      <Layout>
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8 px-4">
          <div className="max-w-2xl mx-auto">
            <Card className="text-center">
              <CardContent className="pt-6">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trophy className="h-8 w-8 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">🎉 You're In! Well… Almost. 🎉</h2>
                <p className="text-gray-600 mb-6">
                  Thanks for reaching out — your message has officially been launched into the BumpaGo universe and is now being reviewed by our team of highly-trained mini collectors (okay fine, just some very excited humans).
                  <br /><br />
                  We can't wait to work with you and bring a stampede of joy-hunting adventurers to your doorstep. We'll be in touch faster than a kid spotting a shiny new Bumpa mini.
                  <br /><br />
                  Until then, clear a little space near the counter — your place is about to become a destination. 🗺️💥
                </p>
                <Button onClick={() => window.location.href = "/"} className="bg-blue-600 hover:bg-blue-700">
                  Return to BumpaGo
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8 px-4">
        <div className="max-w-4xl mx-auto">
          {/* Hero Section */}
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">
              Join the <span className="text-blue-600">BumpaGo</span> Adventure!
            </h1>
            <p className="text-xl text-gray-600 mb-6">
              Become a partner location and bring excitement to your customers while boosting your business
            </p>
            
            {/* Platform Statistics */}
            <Card className="max-w-4xl mx-auto mb-8">
              <CardContent className="pt-8">
                <div className="text-center text-lg text-gray-700 leading-relaxed">
                  <span className="text-3xl font-bold text-green-600">
                    {statsLoading ? "..." : platformStats?.totalCollections?.toLocaleString() || "0"}
                  </span>
                  <span className="mx-2">minis have been collected by</span>
                  <span className="text-3xl font-bold text-blue-600">
                    {statsLoading ? "..." : platformStats?.totalProfiles?.toLocaleString() || "0"}
                  </span>
                  <span className="mx-2">people from</span>
                  <span className="text-3xl font-bold text-purple-600">
                    {statsLoading ? "..." : platformStats?.uniqueZipCodes?.toLocaleString() || "0"}
                  </span>
                  <span className="mx-2">cities and towns so far!</span>
                </div>
              </CardContent>
            </Card>
          </div>

        {/* Benefits Section */}
        <div className="grid md:grid-cols-3 gap-6 mb-12">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Users className="h-6 w-6 text-blue-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Increased Foot Traffic</h3>
                  <p className="text-gray-600">
                    Attract new customers and families to your location through our engaging scavenger hunt platform
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Sparkles className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Enhanced Customer Experience</h3>
                  <p className="text-gray-600">
                    Create memorable moments for families while they discover and collect unique digital items at your business
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Store className="h-6 w-6 text-purple-600" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Community Recognition</h3>
                  <p className="text-gray-600">
                    Become a recognized partner in the BumpaGo community and showcase your business to local families
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Contact Form */}
        <Card>
          <CardHeader>
            <CardTitle>Partnership Application</CardTitle>
            <CardDescription>
              Tell us about your business and how you'd like to participate in the BumpaGo experience
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Your Name *</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter your full name" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number *</FormLabel>
                        <FormControl>
                          <Input placeholder="(555) 123-4567" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address *</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="your@email.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="businessName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter your business name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Business Address Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Business Address</h3>
                  
                  <FormField
                    control={form.control}
                    name="street"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Street Address *</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter street address" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid md:grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>City *</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter city" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="state"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>State *</FormLabel>
                          <FormControl>
                            <Input placeholder="CT" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="zip"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>ZIP Code *</FormLabel>
                          <FormControl>
                            <Input placeholder="06071" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <FormField
                  control={form.control}
                  name="partnershipReason"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Why do you want to partner with BumpaGo? *</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Tell us what interests you about becoming a BumpaGo partner location and how you think it would benefit your business..."
                          className="min-h-[100px]"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="promotionStrategy"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>What would you do to promote this to ensure you're the top business for your collection? *</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Describe your marketing ideas, promotion strategies, or unique approaches to engage customers and drive participation..."
                          className="min-h-[100px]"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Online Presence Section */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">Online Presence (Optional)</h3>
                  
                  <div className="grid md:grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="website"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Website</FormLabel>
                          <FormControl>
                            <Input type="url" placeholder="https://yourwebsite.com" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="facebookHandle"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Facebook Page</FormLabel>
                          <FormControl>
                            <Input placeholder="@yourbusiness" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="instagramHandle"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Instagram Handle</FormLabel>
                          <FormControl>
                            <Input placeholder="@yourbusiness" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <Button 
                  type="submit" 
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  disabled={submitPartnershipMutation.isPending}
                >
                  {submitPartnershipMutation.isPending ? "Submitting..." : "Submit Partnership Application"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>

        {/* Additional Info */}
        <div className="mt-8 text-center text-gray-600">
          <p className="text-sm">
            Questions? Email us at{" "}
            <a href="mailto:hello@bumpabuilt.com" className="text-blue-600 hover:underline">
              hello@bumpabuilt.com
            </a>
          </p>
        </div>
        </div>
      </div>
    </Layout>
  );
}