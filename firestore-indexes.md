# Firestore Index Requirements

The email job queue system requires the following composite index for the EmailJobs collection:

## Required Index for EmailJobs Collection

**Collection**: EmailJobs
**Fields**:
- status (Ascending)
- scheduledAt (Ascending)

## How to Create the Index

1. Go to your Firebase console for bumpago-dev
2. Navigate to Firestore Database → Indexes
3. Click "Create Index"
4. Set collection ID: `EmailJobs`
5. Add fields:
   - Field: `status`, Order: Ascending
   - Field: `scheduledAt`, Order: Ascending
6. Click "Create"

Or use the direct link provided in the error message:
https://console.firebase.google.com/v1/r/project/bumpago-dev/firestore/indexes?create_composite=ClZwcm9qZWN0cy9idW1wYS1zY2F2ZW5nZXItaHVudC9kYXRhYmFzZXMvKGRlZmF1bHQpL2NvbGxlY3Rpb25Hcm91cHMvRW1haWxKb2JzL2luZGV4ZXMvXxABGgoKBnN0YXR1cxABGg8KC3NjaGVkdWxlZEF0EAEaDAoIX19uYW1lX18QAQ

This index allows the email job scheduler to efficiently query jobs by status and schedule time.