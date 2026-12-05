import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import AuctionList from './components/AuctionList';
import AuctionDetail from './components/AuctionDetail';
import CreateRFQModal from './components/CreateRFQModal';
import { fetchRFQs } from './services/api';

export default function App() {
  const [rfqs, setRfqs] = useState([]);
  const [selectedRfqId, setSelectedRfqId] = useState(null);
  const [currentView, setCurrentView] = useState('list');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [error, setError] = useState('');

  async function loadRFQs() {
    try {
      const data = await fetchRFQs();
      setRfqs(data);
      setError('');
    } catch (err) {
      setError('Could not connect to FastAPI backend. Please ensure the server is running on port 8000.');
    }
  }

  useEffect(() => {
    loadRFQs();
    const interval = setInterval(loadRFQs, 5000);
    return () => clearInterval(interval);
  }, []);

  function handleBack() {
    setSelectedRfqId(null);
    loadRFQs();
  }

  return (
    <div className="app-container">
      <Navbar
        currentView={currentView}
        setCurrentView={(view) => {
          setCurrentView(view);
          setSelectedRfqId(null);
        }}
        openCreateModal={() => setIsCreateModalOpen(true)}
      />

      <main className="main-content">
        {error && (
          <div className="error-banner">
            <span>{error}</span>
            <button className="btn-secondary btn-retry" onClick={loadRFQs}>
              Retry
            </button>
          </div>
        )}

        {selectedRfqId ? (
          <AuctionDetail
            rfqId={selectedRfqId}
            onBack={handleBack}
            role={currentView}
          />
        ) : (
          <AuctionList
            rfqs={rfqs}
            onSelectRFQ={(id) => setSelectedRfqId(id)}
            role={currentView}
          />
        )}
      </main>

      <CreateRFQModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={loadRFQs}
      />
    </div>
  );
}
