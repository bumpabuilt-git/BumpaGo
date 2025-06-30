/**
 * Timezone utility functions for converting between Eastern Time and UTC
 */

/**
 * Determines if a given date is during Daylight Saving Time in Eastern Time
 * DST in Eastern Time runs from second Sunday in March to first Sunday in November
 */
function isDaylightSavingTime(date: Date): boolean {
  const year = date.getFullYear();
  
  // Second Sunday in March
  const march = new Date(year, 2, 1); // March 1st
  const secondSundayMarch = new Date(year, 2, 8 + (7 - march.getDay()) % 7);
  
  // First Sunday in November  
  const november = new Date(year, 10, 1); // November 1st
  const firstSundayNovember = new Date(year, 10, 1 + (7 - november.getDay()) % 7);
  
  return date >= secondSundayMarch && date < firstSundayNovember;
}

/**
 * Gets the UTC offset for Eastern Time at a given date
 * Returns -4 for EDT (Daylight Saving Time) or -5 for EST (Standard Time)
 */
function getEasternTimeOffset(date: Date): number {
  return isDaylightSavingTime(date) ? -4 : -5;
}

/**
 * Converts a date string (YYYY-MM-DD) to 12:00 AM Eastern Time in UTC
 * @param dateString - Date string in YYYY-MM-DD format
 * @returns ISO string in UTC representing 12:00 AM ET on that date
 */
export function convertToStartOfDayET(dateString: string): string {
  if (!dateString) return '';
  
  // Create date object at midnight in Eastern Time
  const easternDate = new Date(`${dateString}T00:00:00`);
  
  // Get the appropriate offset for this date
  const offsetHours = getEasternTimeOffset(easternDate);
  
  // Convert to UTC by subtracting the offset (offset is negative, so we add the absolute value)
  const utcDate = new Date(easternDate.getTime() - (offsetHours * 60 * 60 * 1000));
  
  return utcDate.toISOString();
}

/**
 * Converts a date string (YYYY-MM-DD) to 11:59:59 PM Eastern Time in UTC
 * @param dateString - Date string in YYYY-MM-DD format  
 * @returns ISO string in UTC representing 11:59:59 PM ET on that date
 */
export function convertToEndOfDayET(dateString: string): string {
  if (!dateString) return '';
  
  // Create date object at 11:59:59 PM in Eastern Time
  const easternDate = new Date(`${dateString}T23:59:59`);
  
  // Get the appropriate offset for this date
  const offsetHours = getEasternTimeOffset(easternDate);
  
  // Convert to UTC by subtracting the offset (offset is negative, so we add the absolute value)
  const utcDate = new Date(easternDate.getTime() - (offsetHours * 60 * 60 * 1000));
  
  return utcDate.toISOString();
}

/**
 * Converts a UTC date to Eastern Time string for display
 * @param utcDate - Date object in UTC
 * @returns Date formatted in Eastern Time
 */
export function formatInEasternTime(utcDate: Date): string {
  return utcDate.toLocaleString('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short'
  });
}

/**
 * Logs timezone conversion for debugging
 */
export function logTimezoneConversion(originalDate: string, convertedDate: string, type: 'start' | 'end'): void {
  const easternTime = type === 'start' ? '12:00:00 AM ET' : '11:59:59 PM ET';
  console.log(`Timezone conversion: ${originalDate} -> ${easternTime} -> ${convertedDate} UTC`);
}