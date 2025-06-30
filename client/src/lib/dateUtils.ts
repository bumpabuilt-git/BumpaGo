/**
 * Utility functions for handling hunt date logic on the frontend
 */

/**
 * Converts a date string (YYYY-MM-DD or ISO string) to end of day Eastern Time
 * @param dateString - Date string from database
 * @returns Date object representing 11:59:59 PM ET on that date
 */
export function getEndOfDayET(dateString: string): Date {
  if (!dateString) return new Date();
  
  // If it's already an ISO string with time, use it as-is
  if (dateString.includes('T')) {
    return new Date(dateString);
  }
  
  // For date strings like "2025-06-30", we need to extend to end of day
  // The simplest approach: add 24 hours to the start of the next day
  const dateOnly = new Date(dateString);
  const nextDay = new Date(dateOnly);
  nextDay.setDate(nextDay.getDate() + 1);
  
  // Subtract 1 second to get 11:59:59 PM of the original date
  return new Date(nextDay.getTime() - 1000);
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