import { useState, useEffect, useCallback, useRef } from 'react';

interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
}

interface UseCountdownOptions {
  onExpired?: () => void;
}

export function useCountdown(targetDate: Date | null, options?: UseCountdownOptions) {
  const [timeLeft, setTimeLeft] = useState<CountdownState>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isExpired: false
  });

  const [hasTriggeredExpiry, setHasTriggeredExpiry] = useState(false);
  const onExpiredRef = useRef(options?.onExpired);

  // Update the ref when the callback changes
  useEffect(() => {
    onExpiredRef.current = options?.onExpired;
  }, [options?.onExpired]);

  const calculateTimeLeft = useCallback(() => {
    if (!targetDate) return;

    const now = new Date().getTime();
    const target = new Date(targetDate).getTime();
    const difference = target - now;

    if (difference <= 0) {
      setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
      
      // Trigger the expiry callback only once
      if (!hasTriggeredExpiry && onExpiredRef.current) {
        setHasTriggeredExpiry(true);
        onExpiredRef.current();
      }
      return;
    }

    const days = Math.floor(difference / (1000 * 60 * 60 * 24));
    const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((difference % (1000 * 60)) / 1000);

    setTimeLeft({ days, hours, minutes, seconds, isExpired: false });
  }, [targetDate, hasTriggeredExpiry]);

  useEffect(() => {
    if (!targetDate) return;

    // Reset the expiry trigger when target date changes
    setHasTriggeredExpiry(false);

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);

    return () => clearInterval(timer);
  }, [targetDate, calculateTimeLeft]);

  return timeLeft;
}