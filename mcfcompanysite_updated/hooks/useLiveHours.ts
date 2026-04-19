'use client';

import { useState, useEffect } from 'react';

/**
 * Custom hook to determine if the current local time is within "Live Hours".
 * Live Hours: Monday - Saturday, 8:00 AM to 9:00 PM (Local Time).
 */
export function useLiveHours() {
    const [isLiveHours, setIsLiveHours] = useState<boolean>(true); // Default to true to prevent flash of after-hours content
    const [isInitialized, setIsInitialized] = useState<boolean>(false);

    useEffect(() => {
        const checkLiveHours = () => {
            const now = new Date();
            const day = now.getDay(); // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
            const hours = now.getHours(); // 0-23

            // Check if it's Sunday
            if (day === 0) {
                setIsLiveHours(false);
            }
            // Check if it's outside 8:00 AM (8) to 9:00 PM (21, exclusive because 21:00 is exactly 9pm. We'll say they are open until 8:59:59 PM, so hours < 21)
            else if (hours < 8 || hours >= 21) {
                setIsLiveHours(false);
            }
            // Otherwise, it's live hours!
            else {
                setIsLiveHours(true);
            }

            setIsInitialized(true);
        };

        checkLiveHours();

        // Optional: Set up an interval to check every minute, in case they leave the tab open
        const intervalId = setInterval(checkLiveHours, 60000);

        return () => clearInterval(intervalId);
    }, []);

    return { isLiveHours, isInitialized };
}
