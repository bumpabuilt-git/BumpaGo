import { collections, adminDb } from './firestore';
import { sendTemplateEmail } from './emailService';
import { storage } from '../storage';

export interface EmailJob {
  id: string;
  templateKey: string;
  templateName: string;
  status: 'scheduled' | 'running' | 'completed' | 'failed' | 'retrying';
  scheduledAt: Date;
  startedAt?: Date;
  completedAt?: Date;
  totalUsers: number;
  sentCount: number;
  failedCount: number;
  failedEmails: string[];
  retryOfJobId?: string;
  errorMessage?: string;
  testMode: boolean;
  createdAt: Date;
}

// WebSocket clients for real-time updates
let wsClients: Set<any> = new Set();

export function setWebSocketClients(clients: Set<any>) {
  wsClients = clients;
}

// Helper function to broadcast job progress updates
function broadcastJobProgress(jobId: string, sent: number, total: number, status: string) {
  const message = JSON.stringify({
    type: 'job-progress',
    jobId,
    sent,
    total,
    status
  });
  
  wsClients.forEach(client => {
    if (client.readyState === 1) { // WebSocket.OPEN
      client.send(message);
    }
  });
}

export async function createEmailJob(
  templateKey: string,
  templateName: string,
  scheduledAt: Date,
  retryOfJobId?: string
): Promise<string> {
  const job = {
    templateKey,
    templateName,
    status: 'scheduled',
    scheduledAt,
    totalUsers: 0,
    sentCount: 0,
    failedCount: 0,
    failedEmails: [],
    retryOfJobId: retryOfJobId || null,
    createdAt: new Date()
  };

  const docRef = await adminDb.collection('EmailJobs').add(job);
  console.log(`Created email job ${docRef.id} for template ${templateKey} scheduled at ${scheduledAt}`);
  
  return docRef.id;
}

export async function getEmailJobs(): Promise<any[]> {
  const snapshot = await adminDb.collection('EmailJobs')
    .orderBy('scheduledAt', 'desc')
    .limit(50)
    .get();
  
  return snapshot.docs.map(doc => ({
    id: doc.id, // Include the document ID
    ...doc.data(),
    scheduledAt: doc.data().scheduledAt?.toDate(),
    startedAt: doc.data().startedAt?.toDate(),
    completedAt: doc.data().completedAt?.toDate(),
    createdAt: doc.data().createdAt?.toDate()
  }));
}

export async function updateEmailJob(jobId: string, updates: Partial<EmailJob>): Promise<void> {
  const updateData: any = { ...updates };
  
  // Convert Date objects to Firestore timestamps
  if (updateData.scheduledAt instanceof Date) {
    updateData.scheduledAt = updateData.scheduledAt;
  }
  if (updateData.startedAt instanceof Date) {
    updateData.startedAt = updateData.startedAt;
  }
  if (updateData.completedAt instanceof Date) {
    updateData.completedAt = updateData.completedAt;
  }

  await adminDb.collection('EmailJobs').doc(jobId).update(updateData);
}

export async function deleteEmailJob(jobId: string): Promise<void> {
  await adminDb.collection('EmailJobs').doc(jobId).delete();
}

export async function processEmailJob(jobId: string): Promise<void> {
  const jobDoc = await adminDb.collection('EmailJobs').doc(jobId).get();
  if (!jobDoc.exists) {
    console.error(`Email job ${jobId} not found`);
    return;
  }

  const job = {
    ...jobDoc.data(),
    scheduledAt: jobDoc.data()?.scheduledAt?.toDate(),
    startedAt: jobDoc.data()?.startedAt?.toDate(),
    completedAt: jobDoc.data()?.completedAt?.toDate(),
    createdAt: jobDoc.data()?.createdAt?.toDate()
  } as EmailJob;

  console.log(`[${jobId}] Processing email job for template ${job.templateKey}`);

  // Update job status to running
  await updateEmailJob(jobId, {
    status: 'running',
    startedAt: new Date()
  });

  try {
    // Get active users who have opted in to announcements
    const allUsers = await storage.getAllUsers();
    let activeUsers = allUsers.filter(user => {
      if (user.status !== 'active') return false;
      
      const emailPrefs = user.emailPreferences;
      if (!emailPrefs) return false;
      
      return (emailPrefs as any).announcements === true;
    });

    // For retry jobs, only include users who failed in the original job
    if (job.retryOfJobId && job.failedEmails.length > 0) {
      activeUsers = activeUsers.filter(user => job.failedEmails.includes(user.email));
      console.log(`[${jobId}] Retry job - targeting ${activeUsers.length} failed recipients`);
    }

    await updateEmailJob(jobId, {
      totalUsers: activeUsers.length
    });

    let sentCount = 0;
    let failedCount = 0;
    const failedEmails: string[] = [];
    const userEmails = new Set();

    // Broadcast initial progress
    broadcastJobProgress(jobId, 0, activeUsers.length, 'running');

    console.log(`[${jobId}] Starting email send to ${activeUsers.length} users`);

    for (const user of activeUsers) {
      // Prevent duplicate emails
      if (userEmails.has(user.email)) {
        console.log(`[${jobId}] Skipping duplicate email: ${user.email}`);
        continue;
      }
      userEmails.add(user.email);

      try {
        console.log(`[${jobId}] Sending to: ${user.email} (${user.firstName})`);
        const emailSent = await sendTemplateEmail(user.email, user.firstName, job.templateKey);
        
        if (emailSent) {
          sentCount++;
          console.log(`[${jobId}] ✅ Sent to ${user.email}`);
        } else {
          failedCount++;
          failedEmails.push(user.email);
          console.log(`[${jobId}] ❌ Failed to send to ${user.email}`);
        }
      } catch (emailError) {
        failedCount++;
        failedEmails.push(user.email);
        console.error(`[${jobId}] Error sending to ${user.email}:`, emailError);
      }

      // Update progress in database and broadcast
      await updateEmailJob(jobId, {
        sentCount,
        failedCount,
        failedEmails
      });
      
      broadcastJobProgress(jobId, sentCount + failedCount, activeUsers.length, 'running');
    }

    console.log(`[${jobId}] Completed - Sent: ${sentCount}, Failed: ${failedCount}`);

    // Mark job as completed or failed
    const finalStatus = failedCount > 0 && sentCount === 0 ? 'failed' : 'completed';
    await updateEmailJob(jobId, {
      status: finalStatus,
      completedAt: new Date(),
      sentCount,
      failedCount,
      failedEmails
    });

    broadcastJobProgress(jobId, sentCount + failedCount, activeUsers.length, finalStatus);

    // Schedule retry job if there were failures
    if (failedCount > 0 && sentCount > 0) {
      const retryDate = new Date();
      retryDate.setMinutes(retryDate.getMinutes() + 30); // Retry in 30 minutes
      
      const retryJobId = await createEmailJob(
        job.templateKey,
        `${job.templateName} (Retry)`,
        retryDate,
        jobId
      );
      
      console.log(`[${jobId}] Scheduled retry job ${retryJobId} for ${failedCount} failed emails`);
    }

  } catch (error: any) {
    console.error(`[${jobId}] Job processing error:`, error);
    
    await updateEmailJob(jobId, {
      status: 'failed',
      completedAt: new Date(),
      errorMessage: error.message || 'Unknown error'
    });

    broadcastJobProgress(jobId, 0, 0, 'failed');
  }
}

export async function checkScheduledJobs(): Promise<void> {
  const now = new Date();
  console.log(`[SCHEDULER] Checking for scheduled jobs at ${now.toISOString()}`);
  
  // Get jobs that are scheduled and due to run (with 5 second buffer for precise timing)
  const bufferTime = new Date(now.getTime() + 5000); // 5 seconds ahead
  const snapshot = await adminDb.collection('EmailJobs')
    .where('status', '==', 'scheduled')
    .where('scheduledAt', '<=', bufferTime)
    .get();

  console.log(`[SCHEDULER] Found ${snapshot.size} scheduled jobs due for processing`);

  for (const doc of snapshot.docs) {
    const jobId = doc.id;
    const jobData = doc.data();
    const scheduledTime = jobData.scheduledAt?.toDate();
    const delayMs = scheduledTime ? Math.max(0, scheduledTime.getTime() - now.getTime()) : 0;
    
    console.log(`[SCHEDULER] Job ${jobId} (template: ${jobData.templateKey}, scheduled: ${scheduledTime?.toISOString()}) - delay: ${delayMs}ms`);
    
    // If job is due now or overdue, process immediately
    if (delayMs <= 5000) { // Process if within 5 seconds
      try {
        await processEmailJob(jobId);
        console.log(`[SCHEDULER] Successfully processed job ${jobId}`);
      } catch (error) {
        console.error(`[SCHEDULER] Error processing job ${jobId}:`, error);
      }
    } else {
      // Schedule the job to run at the exact time
      setTimeout(async () => {
        try {
          await processEmailJob(jobId);
          console.log(`[SCHEDULER] Successfully processed delayed job ${jobId}`);
        } catch (error) {
          console.error(`[SCHEDULER] Error processing delayed job ${jobId}:`, error);
        }
      }, delayMs);
      console.log(`[SCHEDULER] Scheduled job ${jobId} to run in ${delayMs}ms`);
    }
  }
  
  console.log(`[SCHEDULER] Scheduler check completed`);
}

// Start the job scheduler (check every 30 minutes)
let schedulerInterval: NodeJS.Timeout | null = null;

export function startJobScheduler(): void {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
  }
  
  // Check immediately on start
  checkScheduledJobs().catch(console.error);
  
  // Check every 10 seconds for more precise timing
  schedulerInterval = setInterval(() => {
    checkScheduledJobs().catch(console.error);
  }, 10 * 1000); // 10 seconds in milliseconds
  
  console.log('Email job scheduler started - checking every 10 seconds for precise timing');
}

export function stopJobScheduler(): void {
  if (schedulerInterval) {
    clearInterval(schedulerInterval);
    schedulerInterval = null;
    console.log('Email job scheduler stopped');
  }
}