/**
 * Centralized timezone utilities for BumpaGo
 * All date operations should use Eastern Time for consistency
 */

/**
 * Get current time in Eastern Time
 */
export function getNowET(): Date {
  return new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }));
}

/**
 * Convert any date input to Eastern Time Date object
 * @param date - Date string, Date object, or null/undefined
 * @returns Date object in Eastern Time or null if invalid
 */
export function toEasternTime(date: string | Date | null | undefined): Date | null {
  if (!date) return null;
  
  try {
    let utcDate: Date;
    
    if (date instanceof Date) {
      utcDate = date;
    } else if (typeof date === 'string') {
      // Handle ISO strings with time (2025-06-30T00:00:00.000Z)
      if (date.includes('T')) {
        utcDate = new Date(date);
      } else {
        // Handle date-only strings (2025-06-30)
        utcDate = new Date(date + 'T00:00:00.000Z');
      }
    } else {
      return null;
    }
    
    if (isNaN(utcDate.getTime())) return null;
    
    // Convert to Eastern Time
    return new Date(utcDate.toLocaleString('en-US', { timeZone: 'America/New_York' }));
  } catch (error) {
    console.error('Error converting date to Eastern Time:', error);
    return null;
  }
}

/**
 * Check if a date is in the future (Eastern Time)
 * For hunt end dates, treats the date as ending at 11:59 PM ET
 * @param date - Date string or Date object
 * @returns true if the date is in the future
 */
export function isDateInFuture(date: string | Date | null | undefined): boolean {
  const easternDate = toEasternTime(date);
  if (!easternDate) return false;
  
  const nowET = getNowET();
  
  // For end dates, extend to end of day (11:59 PM ET)
  const endOfDayET = new Date(easternDate);
  endOfDayET.setHours(23, 59, 59, 999);
  
  return nowET <= endOfDayET;
}

/**
 * Get end of day for a date in Eastern Time (11:59 PM ET)
 * @param date - Date string or Date object
 * @returns Date object set to end of day ET, or null if invalid
 */
export function getEndOfDayET(date: string | Date | null | undefined): Date | null {
  const easternDate = toEasternTime(date);
  if (!easternDate) return null;
  
  const endOfDay = new Date(easternDate);
  endOfDay.setHours(23, 59, 59, 999);
  return endOfDay;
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
    const startDateET = toEasternTime(hunt.startDate);
    if (startDateET && nowET < startDateET) return false;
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
  const easternDate = toEasternTime(date);
  if (!easternDate) return '';
  
  const defaultOptions: Intl.DateTimeFormatOptions = {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    ...options
  };
  
  return easternDate.toLocaleDateString('en-US', defaultOptions);
}