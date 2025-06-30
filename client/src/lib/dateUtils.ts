/**
 * Centralized timezone utilities for BumpaGo
 * All date operations should use Eastern Time for consistency
 */

/**
 * Get current time in Eastern Time
 */
export function getNowET(): Date {
  return new Date();
}

/**
 * Create a Date object in Eastern Time from a date string
 * @param dateString - Date string in YYYY-MM-DD format or ISO format
 * @returns Date object representing the date in Eastern Time
 */
export function createEasternDate(dateString: string): Date {
  if (!dateString) return new Date();
  
  // Handle ISO strings with time (2025-06-30T00:00:00.000Z)
  if (dateString.includes('T')) {
    return new Date(dateString);
  }
  
  // Handle date-only strings (2025-06-30)
  // Parse as local date at midnight to avoid timezone issues
  const [year, month, day] = dateString.split('-');
  return new Date(parseInt(year), parseInt(month) - 1, parseInt(day), 0, 0, 0, 0);
}

/**
 * Check if a date is in the future (Eastern Time)
 * For hunt end dates, treats the date as ending at 11:59 PM ET
 * @param date - Date string or Date object
 * @returns true if the date is in the future
 */
export function isDateInFuture(date: string | Date | null | undefined): boolean {
  if (!date) return false;
  
  const nowET = getNowET();
  
  let targetDate: Date;
  if (typeof date === 'string') {
    targetDate = createEasternDate(date);
  } else {
    targetDate = date;
  }
  
  // For end dates, extend to end of day (11:59 PM ET)
  const endOfDayET = new Date(targetDate);
  endOfDayET.setHours(23, 59, 59, 999);
  
  return nowET <= endOfDayET;
}

/**
 * Get end of day for a date in Eastern Time (11:59 PM ET)
 * @param date - Date string or Date object
 * @returns Date object set to end of day ET, or null if invalid
 */
export function getEndOfDayET(date: string | Date | null | undefined): Date | null {
  if (!date) return null;
  
  let dateString: string;
  if (typeof date === 'string') {
    // If it's an ISO string with time, extract just the date part
    if (date.includes('T')) {
      dateString = date.split('T')[0];
    } else {
      dateString = date;
    }
  } else {
    dateString = date.toISOString().split('T')[0]; // Get YYYY-MM-DD format
  }
  
  // Validate the date string format
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    console.error('Invalid date format:', dateString);
    return null;
  }
  
  // Parse the date components
  const [year, month, day] = dateString.split('-');
  
  // Validate the parsed components
  if (!year || !month || !day) {
    console.error('Unable to parse date components:', { year, month, day });
    return null;
  }
  
  // Determine if the date falls during Daylight Saving Time (EDT)
  const monthNum = parseInt(month);
  
  // Simple DST check: March through October are likely DST months
  const isDST = monthNum >= 3 && monthNum <= 11;
  
  try {
    if (isDST) {
      // Daylight Saving Time (EDT) - use -04:00
      return new Date(`${dateString}T23:59:59-04:00`);
    } else {
      // Standard Time (EST) - use -05:00
      return new Date(`${dateString}T23:59:59-05:00`);
    }
  } catch (error) {
    console.error('Error creating end of day date:', error);
    return null;
  }
}

/**
 * Check if a hunt is currently active (Eastern Time)
 * @param hunt - Hunt object with startDate and endDate
 * @returns boolean indicating if hunt is active
 */
export function isHuntActive(hunt: any): boolean {
  if (!hunt) return false;
  
  const nowET = getNowET();
  
  // Check start date
  if (hunt.startDate) {
    const startDateET = createEasternDate(hunt.startDate);
    if (nowET < startDateET) return false;
  }
  
  // Check end date
  if (hunt.endDate) {
    const endDateET = getEndOfDayET(hunt.endDate);
    if (endDateET && nowET > endDateET) return false;
  }
  
  return hunt.isActive || false;
}

/**
 * Get days remaining until hunt ends (Eastern Time)
 * @param endDate - End date string or Date object
 * @returns Number of days remaining (or 0 if ended)
 */
export function getDaysRemaining(endDate: string | Date | null | undefined): number {
  const endDateET = getEndOfDayET(endDate);
  if (!endDateET) return Infinity;
  
  const nowET = getNowET();
  if (nowET > endDateET) return 0;
  
  const msRemaining = endDateET.getTime() - nowET.getTime();
  return Math.ceil(msRemaining / (1000 * 60 * 60 * 24));
}

/**
 * Format date for display in Eastern Time
 * @param date - Date string or Date object
 * @param options - Formatting options
 * @returns Formatted date string or empty string if invalid
 */
export function formatDateET(date: string | Date | null | undefined, options?: Intl.DateTimeFormatOptions): string {
  if (!date) return '';
  
  let easternDate: Date;
  if (typeof date === 'string') {
    easternDate = createEasternDate(date);
  } else {
    easternDate = date;
  }
  
  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...options
  };
  
  return easternDate.toLocaleDateString('en-US', defaultOptions);
}