import React from 'react';
import type { OrderMapDto, AssignmentMapDto, CandidatePreviewResponse, CandidatePreviewDto, CourierMapDto } from '../types/assignment';
import CandidateTable from './CandidateTable';
import RouteStopTable from './RouteStopTable';

interface AssignmentPanelProps {
  couriers: CourierMapDto[];
  selectedOrder?: OrderMapDto;
  activeAssignment?: AssignmentMapDto;
  previewResponse?: CandidatePreviewResponse | null;
  hoveredPreview?: CandidatePreviewDto | null;
  loadingPreview: boolean;
  onPreviewHover: (candidate: CandidatePreviewDto | null) => void;
  onPreviewClick: () => void;
  onAssignClick: () => void;
}

const AssignmentPanel: React.FC<AssignmentPanelProps> = ({
  couriers,
  selectedOrder,
  activeAssignment,
  previewResponse,
  hoveredPreview,
  loadingPreview,
  onPreviewHover,
  onPreviewClick,
  onAssignClick
}) => {
  if (!selectedOrder) {
    return (
      <div className="panel" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        Select an order on the map to view details.
      </div>
    );
  }

  const stopsToShow = hoveredPreview?.previewStops 
    || (previewResponse?.candidates.find(c => c.courierId === previewResponse.winnerCourierId)?.previewStops) 
    || [];

  return (
    <div className="panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
      <h3 className="panel-title">Order Details</h3>
      <div style={{ marginBottom: '15px', fontSize: '0.9rem' }}>
        <div><strong>ID:</strong> {selectedOrder.orderId}</div>
        <div>
          <strong>Status:</strong> <span className="badge info">{selectedOrder.status}</span>
        </div>
        <div><strong>Type:</strong> {selectedOrder.serviceType}</div>
        <div><strong>Size:</strong> {selectedOrder.parcelSize || '-'}</div>
      </div>

      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <button 
          className="btn" 
          onClick={onPreviewClick}
          disabled={loadingPreview}
        >
          {loadingPreview ? 'Evaluating...' : 'Preview Assignment'}
        </button>
        <button 
          className="btn" 
          onClick={onAssignClick}
          disabled={loadingPreview}
          style={{ background: 'var(--success)' }}
        >
          Run Auto-Assign
        </button>
      </div>

      {activeAssignment && (
        <div style={{ marginBottom: '20px', padding: '10px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '6px' }}>
          <h4 style={{ marginBottom: '5px', color: 'var(--success)' }}>Current Assignment</h4>
          <div style={{ fontSize: '0.85rem' }}>
            <div><strong>Courier:</strong> {activeAssignment.courierId.substring(0, 8)}</div>
            <div><strong>Status:</strong> {activeAssignment.status}</div>
            <div><strong>Policy:</strong> {activeAssignment.policy}</div>
          </div>
        </div>
      )}

      {previewResponse && (
        <>
          <h3 className="panel-title" style={{ marginTop: '10px' }}>Candidate Scoring</h3>
          <CandidateTable 
            candidates={previewResponse.candidates} 
            couriers={couriers}
            winnerCourierId={previewResponse.winnerCourierId}
            onPreviewHover={onPreviewHover}
          />
          
          <h3 className="panel-title" style={{ marginTop: '20px' }}>Route Stops Preview</h3>
          {stopsToShow.length > 0 ? (
            <RouteStopTable stops={stopsToShow} />
          ) : (
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Hover over an eligible candidate to see stops.</div>
          )}
        </>
      )}
    </div>
  );
};

export default AssignmentPanel;
