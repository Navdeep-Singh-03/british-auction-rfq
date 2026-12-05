import React from 'react';

export default function Navbar({ currentView, setCurrentView, openCreateModal }) {
  return (
    <nav className="navbar">
      <div className="brand-text">
        <h1>Freight RFQs</h1>
      </div>

      <div className="nav-tabs-center">
        <button
          className={`nav-btn ${currentView === 'list' ? 'active' : ''}`}
          onClick={() => setCurrentView('list')}
        >
          All Auctions
        </button>
        <button
          className={`nav-btn ${currentView === 'buyer' ? 'active' : ''}`}
          onClick={() => setCurrentView('buyer')}
        >
          Buyer View
        </button>
        <button
          className={`nav-btn ${currentView === 'supplier' ? 'active' : ''}`}
          onClick={() => setCurrentView('supplier')}
        >
          Supplier View
        </button>
      </div>

      <div className="nav-action-right">
        {currentView !== 'supplier' ? (
          <button className="btn-primary" onClick={openCreateModal}>
            + Create RFQ
          </button>
        ) : (
          <div className="nav-spacer" />
        )}
      </div>
    </nav>
  );
}
