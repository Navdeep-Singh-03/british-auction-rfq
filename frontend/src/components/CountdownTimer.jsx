import React, { useState, useEffect } from 'react';

export default function CountdownTimer({ closeTime, forcedCloseTime, status, triggerWindowMinutes }) {
  const [timeLeft, setTimeLeft] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);

  useEffect(() => {
    function calculateCountdown() {
      const now = new Date().getTime();
      const closeTarget = new Date(closeTime).getTime();
      const forcedTarget = new Date(forcedCloseTime).getTime();

      if (now >= forcedTarget || status === 'FORCE_CLOSED') {
        setTimeLeft('FORCE CLOSED');
        setIsUrgent(false);
        return;
      }

      const diff = closeTarget - now;
      if (diff <= 0 || status === 'CLOSED') {
        setTimeLeft('CLOSED');
        setIsUrgent(false);
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      const formatted = `${hours > 0 ? hours + 'h ' : ''}${minutes}m ${seconds}s`;
      setTimeLeft(formatted);

      const triggerThreshold = (triggerWindowMinutes || 10) * 60 * 1000;
      setIsUrgent(diff <= triggerThreshold);
    }

    calculateCountdown();
    const interval = setInterval(calculateCountdown, 1000);
    return () => clearInterval(interval);
  }, [closeTime, forcedCloseTime, status, triggerWindowMinutes]);

  const formattedClose = new Date(closeTime).toLocaleString();
  const formattedForced = new Date(forcedCloseTime).toLocaleString();

  return (
    <div className="countdown-banner">
      <div>
        <div className="countdown-label">CURRENT BID CLOSING COUNTDOWN</div>
        <div className={`countdown-digits ${isUrgent ? 'urgent' : ''}`}>
          {timeLeft}
        </div>
        {isUrgent && (
          <div className="countdown-warning">
            ⚡ Trigger Window Active! New qualifying bids will automatically extend this auction.
          </div>
        )}
      </div>

      <div className="countdown-meta">
        <div>
          <span className="countdown-meta-label">Scheduled Close: </span>
          <strong>{formattedClose}</strong>
        </div>
        <div className="countdown-meta-row">
          <span className="countdown-meta-label">Forced Hard Cap: </span>
          <strong className="countdown-forced-date">{formattedForced}</strong>
        </div>
      </div>
    </div>
  );
}
