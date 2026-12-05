import React, { useState } from 'react';
import { submitBid } from '../services/api';

export default function BidSubmissionModal({ rfq, isOpen, onClose, onBidSuccess }) {
  const [supplierName, setSupplierName] = useState('');
  const [carrierName, setCarrierName] = useState('');
  const [freightCharges, setFreightCharges] = useState('');
  const [originCharges, setOriginCharges] = useState('');
  const [destinationCharges, setDestinationCharges] = useState('');
  const [transitTime, setTransitTime] = useState('');
  const [validityOfQuote, setValidityOfQuote] = useState('15 Days');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const numFreight = parseFloat(freightCharges) || 0;
  const numOrigin = parseFloat(originCharges) || 0;
  const numDest = parseFloat(destinationCharges) || 0;
  const totalPrice = numFreight + numOrigin + numDest;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!supplierName.trim() || !carrierName.trim()) {
      setError('Supplier Name and Carrier Name are required.');
      return;
    }
    if (numFreight <= 0) {
      setError('Freight charges must be greater than zero.');
      return;
    }
    if (!transitTime.trim()) {
      setError('Transit time is required.');
      return;
    }

    setLoading(true);
    try {
      await submitBid(rfq.id, {
        supplier_name: supplierName,
        carrier_name: carrierName,
        freight_charges: numFreight,
        origin_charges: numOrigin,
        destination_charges: numDest,
        transit_time: transitTime,
        validity_of_quote: validityOfQuote
      });

      setSupplierName('');
      setCarrierName('');
      setFreightCharges('');
      setOriginCharges('');
      setDestinationCharges('');
      setTransitTime('');
      onClose();
      onBidSuccess();
    } catch (err) {
      setError(err.message || 'Failed to submit bid');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="modal-header">
          <div>
            <h2>Submit Supplier Quote</h2>
            <p>RFQ: {rfq.reference_id} — {rfq.name}</p>
          </div>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        {error && <div className="form-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label>Supplier / Company Name *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. DHL Global, BlueDart"
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Carrier Name / Vehicle Type *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. Boeing 777-F, 32ft Container Truck"
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-box">
            <h4 className="form-box-title">Quote Price Breakdown (₹)</h4>
            <div className="form-row">
              <div className="form-group no-margin">
                <label>Freight Charges *</label>
                <input
                  type="number"
                  step="any"
                  className="form-control"
                  placeholder="₹"
                  value={freightCharges}
                  onChange={(e) => setFreightCharges(e.target.value)}
                  required
                />
              </div>
              <div className="form-group no-margin">
                <label>Origin Charges</label>
                <input
                  type="number"
                  step="any"
                  className="form-control"
                  placeholder="₹"
                  value={originCharges}
                  onChange={(e) => setOriginCharges(e.target.value)}
                />
              </div>
              <div className="form-group no-margin">
                <label>Destination Charges</label>
                <input
                  type="number"
                  step="any"
                  className="form-control"
                  placeholder="₹"
                  value={destinationCharges}
                  onChange={(e) => setDestinationCharges(e.target.value)}
                />
              </div>
            </div>

            <div className="quote-total-row">
              <span className="quote-total-label">Total Submitted Quote:</span>
              <span className="quote-total-value">
                ₹{totalPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Transit Time *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. 24 Hours, 3 Days"
                value={transitTime}
                onChange={(e) => setTransitTime(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label>Validity of Quote *</label>
              <input
                type="text"
                className="form-control"
                placeholder="e.g. 15 Days, 30 Days"
                value={validityOfQuote}
                onChange={(e) => setValidityOfQuote(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Submitting Quote...' : 'Submit Quote & Compete'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
