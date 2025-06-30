/**
 * Utility functions for handling hunt date logic on the frontend
 */

/**
 * Compares current time to a date treating the date as ending at 11:59 PM Eastern Time
 * @param date - Date string (YYYY-MM-DD format) or Date object
 * @returns true if the current time is before the end of the given date in Eastern Time
 */
export function isDateInFuture(date: string | Date): boolean {
  if (!date) return false;
  
  // Convert to string if it's a Date object
  let dateString: string;
  if (date instanceof Date) {
    dateString = date.toISOString().split('T')[0]; // Convert to YYYY-MM-DD format
  } else {
    dateString = date;
  }
  
  // If it's already an ISO string with time, use it as-is
  if (dateString.includes('T')) {
    return new Date() < new Date(dateString);
  }
  
  // Get current Eastern Time
  const now = new Date();
  const easternNow = new Date(now.toLocaleString('en-US', { timeZone: 'America/New_York' }));
  
  // Create end of day Eastern Time for the target date
  const targetDate = new Date(dateString);
  const easternEndOfDay = new Date(targetDate.toLocaleString('en-US', { timeZone: 'America/New_York' }));
  easternEndOfDay.setHours(23, 59, 59, 999);
  
  console.log('Date comparison debug:', {
    originalInput: date,
    dateString,
    now: now.toISOString(),
    easternNow: easternNow.toISOString(),
    easternEndOfDay: easternEndOfDay.toISOString(),
    result: easternNow <= easternEndOfDay
  });
  
  return easternNow <= easternEndOfDay;
}

/**
 * Simple function to get end of day date for display purposes
 * @param dateString - Date string from database
 * @returns Date object for display
 */
export function getEndOfDayET(dateString: string): Date {
  if (!dateString) return new Date();
  
  // If it's already an ISO string with time, use it as-is
  if (dateString.includes('T')) {
    return new Date(dateString);
  }
  
  // Just return the date with 23:59:59 for display purposes
  return new Date(dateString + 'T23:59:59');
}

/**
 * Checks if a hunt is currently active based on its start and end dates
 * @param hunt - Hunt object with startDate and endDate
 * @returns boolean indicating if hunt is active
 */
export function isHuntActive(hunt: any): boolean {
  if (!hunt) return false;
  
  const now = new Date();
  
  // Check start date
  if (hunt.startDate) {
    const startDate = new Date(hunt.startDate);
    if (now < startDate) return false;
  }
  
  // Check end date - convert to end of day ET
  if (hunt.endDate) {
    const endDate = getEndOfDayET(hunt.endDate);
    if (now > endDate) return false;
  }
  
  return hunt.isActive || false;
}

/**
 * Gets days remaining until hunt ends
 * @param endDateString - End date string from database
 * @returns Number of days remaining (or 0 if ended)
 */
export function getDaysRemaining(endDateString: string): number {
  if (!endDateString) return Infinity;
  
  const now = new Date();
  const endDate = getEndOfDayET(endDateString);
  
  if (now > endDate) return 0;
  
  const msRemaining = endDate.getTime() - now.getTime();
  return Math.ceil(msRemaining / (1000 * 60 * 60 * 24));
}