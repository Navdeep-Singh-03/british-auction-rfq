import React, { useState, useEffect } from 'react';
import { fetchRFQDetails, activateDemoWindow } from '../services/api';
import CountdownTimer from './CountdownTimer';
import ActivityLog from './ActivityLog';
import BidSubmissionModal from './BidSubmissionModal';

const triggerRuleLabels = {
  BID_RECEIVED: 'a quote comes in',
  ANY_RANK_CHANGE: 'a supplier ranking changes',
  L1_RANK_CHANGE: 'the lowest bidder changes'
};

export default function AuctionDetail({ rfqId, onBack, role }) {
  const [rfq, setRfq] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isBidModalOpen, setIsBidModalOpen] = useState(false);

  async function loadData() {
    try {
      const data = await fetchRFQDetails(rfqId);
      setRfq(data);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to load RFQ details');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 3000);
    return () => clearInterval(interval);
  }, [rfqId]);

  async function handleFastForward() {
    try {
      const updated = await activateDemoWindow(rfq.id);
      setRfq(updated);
    } catch (err) {
      alert(err.message || 'Could not move the demo deadline');
    }
  }

  if (loading && !rfq) {
    return <div className="detail-loading">Loading auction details...</div>;
  }

  if (error && !rfq) {
    return (
      <div className="detail-error-wrap">
        <button className="btn-secondary" onClick={onBack}>← Back</button>
        <div className="detail-error-msg">{error}</div>
      </div>
    );
  }

  return (
    <div>
      <div className="detail-topbar">
        <button className="btn-secondary" onClick={onBack}>
          ← Back to Auctions
        </button>

        <div className="detail-actions">
          {rfq.reference_id === 'RFQ-DEL-BLR-404' && rfq.is_british_auction && rfq.status === 'ACTIVE' && (
            <button
              className="btn-secondary btn-demo"
              onClick={handleFastForward}
              title="Move the demo deadline into the extension window"
            >
              Start last-minute demo
            </button>
          )}
          {rfq.status === 'ACTIVE' && role === 'supplier' && (
            <button className="btn-primary" onClick={() => setIsBidModalOpen(true)}>
              + Submit Quote
            </button>
          )}
        </div>
      </div>

      <CountdownTimer
        closeTime={rfq.bid_close_time}
        forcedCloseTime={rfq.forced_bid_close_time}
        status={rfq.status}
        triggerWindowMinutes={rfq.trigger_window_minutes}
      />

      <div className="card">
        <div className="summary-header">
          <div>
            <div className="summary-meta">
              <span className={`badge badge-${rfq.status.toLowerCase().replace('_', '-')}`}>
                {rfq.status.replace('_', ' ')}
              </span>
              <span className="summary-ref">Ref ID: {rfq.reference_id}</span>
            </div>
            <h1 className="summary-title">{rfq.name}</h1>
            <p className="summary-pickup">
              Service / Pickup Date: <strong>{rfq.pickup_date}</strong>
            </p>
          </div>

          <div className="l1-box">
            <div className="l1-label">CURRENT LOWEST QUOTE (L1)</div>
            <div className="l1-amount">
              {rfq.current_lowest_bid
                ? `₹${rfq.current_lowest_bid.toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                : 'No bids'}
            </div>
            {rfq.current_l1_supplier && (
              <div className="l1-holder">
                Held by: <strong>{rfq.current_l1_supplier}</strong>
              </div>
            )}
          </div>
        </div>

        {rfq.is_british_auction && (
          <p className="extension-rule">
            If {triggerRuleLabels[rfq.extension_trigger]} in the last {rfq.trigger_window_minutes} min,
            the deadline moves by up to {rfq.extension_duration_minutes} min.
          </p>
        )}
      </div>

      <div className="detail-grid">
        <div className="card card-flush">
          <div className="card-header">
            <div>
              <h3>Supplier quotes</h3>
              <p>Best quote per supplier, sorted from L1 to highest</p>
            </div>
            <span className="card-count">
              {rfq.bids.length} {rfq.bids.length === 1 ? 'Supplier' : 'Suppliers'}
            </span>
          </div>

          <div className="table-container table-borderless">
            <table>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th>Supplier</th>
                  <th>Carrier</th>
                  <th>Total Quote</th>
                  <th>Breakdown (F / O / D)</th>
                  <th>Transit</th>
                  <th>Validity</th>
                </tr>
              </thead>
              <tbody>
                {rfq.bids.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="empty-cell">
                      No quotes submitted yet. Be the first supplier to bid!
                    </td>
                  </tr>
                ) : (
                  rfq.bids.map((b) => (
                    <tr key={b.id} className={b.rank === 'L1' ? 'row-l1' : ''}>
                      <td>
                        <span className={`badge ${b.rank === 'L1' ? 'badge-l1' : 'badge-closed'}`}>
                          {b.rank}
                        </span>
                      </td>
                      <td>
                        <strong className="supplier-name">{b.supplier_name}</strong>
                      </td>
                      <td>{b.carrier_name}</td>
                      <td>
                        <strong className={b.rank === 'L1' ? 'price-l1' : 'price-normal'}>
                          ₹{b.total_price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </strong>
                      </td>
                      <td className="price-breakdown">
                        ₹{b.freight_charges} + ₹{b.origin_charges} + ₹{b.destination_charges}
                      </td>
                      <td>{b.transit_time}</td>
                      <td>{b.validity_of_quote}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="log-card-header">
            <h3>Auction Activity & Extension Log</h3>
            <p>
              Live audit trail of bid submissions, rank shifts, and anti-sniping time extensions
            </p>
          </div>
          <ActivityLog logs={rfq.activity_logs} />
        </div>
      </div>

      <BidSubmissionModal
        rfq={rfq}
        isOpen={isBidModalOpen}
        onClose={() => setIsBidModalOpen(false)}
        onBidSuccess={loadData}
      />
    </div>
  );
}
