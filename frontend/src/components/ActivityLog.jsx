import React from 'react';

export default function ActivityLog({ logs }) {
  if (!logs || logs.length === 0) {
    return <p className="timeline-empty">No auction activity recorded yet.</p>;
  }

  return (
    <div className="timeline">
      {logs.map((log) => {
        const timeStr = new Date(log.created_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        });

        return (
          <div key={log.id} className={`timeline-item ${log.action_type}`}>
            <div className="time-stamp">{timeStr}</div>
            <div className="timeline-body">
              <div className="timeline-top">
                <strong className="timeline-action">
                  {log.action_type.replace('_', ' ')}
                </strong>
                {log.bid_amount && (
                  <span className="badge badge-l1 badge-price-sm">
                    ₹{log.bid_amount.toLocaleString()}
                  </span>
                )}
              </div>
              <div className="timeline-reason">{log.reason}</div>
              {log.old_close_time && log.new_close_time && (
                <div className="timeline-shift">
                  Close extended: {new Date(log.old_close_time).toLocaleTimeString()} → {new Date(log.new_close_time).toLocaleTimeString()}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
