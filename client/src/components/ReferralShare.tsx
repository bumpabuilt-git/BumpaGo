import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Copy, Share2, Gift } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface ReferralShareProps {
  userId: number;
}

export function ReferralShare({ userId }: ReferralShareProps) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const { data: referralCode, isLoading } = useQuery({
    queryKey: ['/api/referrals/code', userId],
    queryFn: async () => {
      const response = await fetch(`/api/referrals/code/${userId}`);
      const data = await response.json();
      return data.referralCode;
    },
    enabled: !!userId
  });

  const { data: referralStats } = useQuery({
    queryKey: ['/api/referrals/stats', userId],
    queryFn: async () => {
      const response = await fetch(`/api/referrals/stats/${userId}`);
      const data = await response.json();
      return data;
    },
    enabled: !!userId
  });

  // Use production URL when deployed, development URL when developing
  const getBaseUrl = () => {
    // Check if we're in production by looking at the hostname
    if (window.location.hostname.includes('bumpago.com') || 
        window.location.hostname.includes('replit.app')) {
      return 'https://bumpago.com';
    }
    // Use current origin for development
    return window.location.origin;
  };

  const referralUrl = referralCode 
    ? `${getBaseUrl()}/?ref=${referralCode}`
    : '';

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      toast({
        title: "Copied!",
        description: "Referral link copied to clipboard",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast({
        title: "Copy failed",
        description: "Please copy the link manually",
        variant: "destructive",
      });
    }
  };

  const shareReferral = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join BumpaGo Scavenger Hunt!',
          text: 'Join me on an exciting scavenger hunt adventure! Collect miniatures while exploring local businesses.',
          url: referralUrl,
        });
      } catch (err) {
        // User cancelled sharing or sharing failed
      }
    } else {
      copyToClipboard();
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Gift className="h-5 w-5" />
            Refer Friends
          </CardTitle>
          <CardDescription>
            Loading your referral link...
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gift className="h-5 w-5" />
          Refer Friends
        </CardTitle>
        <CardDescription>
          Earn bonus raffle entries when friends join and collect their first item!
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input
            value={referralUrl}
            readOnly
            className="font-mono text-sm"
            placeholder="Generating your referral link..."
          />
          <Button
            variant="outline"
            size="icon"
            onClick={copyToClipboard}
            disabled={!referralUrl}
          >
            <Copy className={`h-4 w-4 ${copied ? 'text-green-600' : ''}`} />
          </Button>
        </div>
        
        <div className="flex gap-2">
          <Button
            onClick={shareReferral}
            disabled={!referralUrl}
            className="flex-1"
          >
            <Share2 className="h-4 w-4 mr-2" />
            Share Link
          </Button>
        </div>

        <div className="text-sm text-muted-foreground space-y-1">
          <p><strong>How it works:</strong></p>
          <ul className="list-disc list-inside space-y-0.5 ml-2">
            <li>Share your link with friends</li>
            <li>When they collect their first item, you get a bonus raffle entry</li>
            <li>Referrals expire after 30 days</li>
          </ul>
        </div>

        {referralStats && (
          <div className="pt-4 border-t space-y-2">
            <div className="text-sm text-muted-foreground font-medium">Your Referrals</div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Pending (need to collect 1st item)</span>
              <span className="text-sm font-medium">{referralStats.pending}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm">Bonus Raffle Entries</span>
              <span className="text-sm font-medium text-green-600">{referralStats.completed}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}