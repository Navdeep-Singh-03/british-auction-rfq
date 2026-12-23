import React, { useState } from 'react';

function formatDateTime(value) {
  return new Date(value).toLocaleString([], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export default function AuctionList({ rfqs, onSelectRFQ, role }) {
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const filteredRfqs = rfqs.filter((rfq) => {
    const matchesFilter =
      filter === 'ALL' ||
      (filter === 'ACTIVE' && rfq.status === 'ACTIVE') ||
      (filter === 'CLOSED' && (rfq.status === 'CLOSED' || rfq.status === 'FORCE_CLOSED'));

    const matchesSearch =
      rfq.name.toLowerCase().includes(search.toLowerCase()) ||
      rfq.reference_id.toLowerCase().includes(search.toLowerCase());

    return matchesFilter && matchesSearch;
  });

  const title =
    role === 'buyer'
      ? 'Buyer RFQs'
      : role === 'supplier'
      ? 'Supplier RFQs'
      : 'All RFQs';

  return (
    <div>
      <div className="page-header">
        <div>
          <h2 className="page-title">{title}</h2>
          <p className="demo-wake-note"><strong>Demo note:</strong> the free backend can take up to one minute to start on the first visit. If RFQs do not appear after a minute, refresh the page and try again.</p>
        </div>

        <div className="filter-bar">
          <input
            type="text"
            className="form-control search-input"
            placeholder="Search reference or title..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className="form-control filter-select"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="CLOSED">Closed Only</option>
          </select>
        </div>
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Reference ID & Title</th>
              <th>Status</th>
              <th>Current Lowest Bid (L1)</th>
              <th>Closes at</th>
              <th>Latest close</th>
              <th>Extension rule</th>
              <th>Total Quotes</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredRfqs.length === 0 ? (
              <tr>
                <td colSpan="8" className="empty-cell">
                  No RFQs found matching the selected filter.
                </td>
              </tr>
            ) : (
              filteredRfqs.map((rfq) => {
                const closeDate = formatDateTime(rfq.bid_close_time);
                const forcedDate = formatDateTime(rfq.forced_bid_close_time);
                const actionLabel =
                  role === 'supplier' && rfq.status === 'ACTIVE'
                    ? 'Place bid'
                    : 'View auction';

                return (
                  <tr key={rfq.id}>
                    <td>
                      <div className="rfq-ref">{rfq.reference_id}</div>
                      <div className="rfq-sub">{rfq.name}</div>
                    </td>
                    <td>
                      <span className={`badge badge-${rfq.status.toLowerCase().replace('_', '-')}`}>
                        {rfq.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td>
                      {rfq.current_lowest_bid ? (
                        <span className="badge badge-l1 badge-price-lg">
                          ₹{rfq.current_lowest_bid.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      ) : (
                        <span className="no-bids-text">No bids yet</span>
                      )}
                    </td>
                    <td>
                      <div className="close-date">{closeDate}</div>
                    </td>
                    <td>
                      <div className="forced-date">{forcedDate}</div>
                    </td>
                    <td>
                      <span className="badge badge-rule">
                        X={rfq.trigger_window_minutes}m, Y={rfq.extension_duration_minutes}m
                      </span>
                      <div className="rule-name">{rfq.extension_trigger}</div>
                    </td>
                    <td>
                      <strong>{rfq.total_bids}</strong> quotes
                    </td>
                    <td>
                      <button
                        className="btn-primary btn-sm"
                        onClick={() => onSelectRFQ(rfq.id)}
                      >
                        {actionLabel}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
