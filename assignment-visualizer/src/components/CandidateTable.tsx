import React from 'react';
import type { CandidatePreviewDto, CourierMapDto } from '../types/assignment';

interface CandidateTableProps {
  candidates: CandidatePreviewDto[];
  couriers: CourierMapDto[];
  winnerCourierId?: string;
  onPreviewHover: (candidate: CandidatePreviewDto | null) => void;
}

const CandidateTable: React.FC<CandidateTableProps> = ({ candidates, couriers, winnerCourierId, onPreviewHover }) => {
  if (!candidates || candidates.length === 0) {
    return <div style={{ padding: '15px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>No candidates evaluated.</div>;
  }

  const sortedCandidates = [...candidates].sort((a, b) => {
    if (a.eligible && !b.eligible) return -1;
    if (!a.eligible && b.eligible) return 1;
    if (a.score !== undefined && b.score !== undefined) return a.score - b.score;
    return 0;
  });

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Courier</th>
            <th>Type / Transport</th>
            <th>Score</th>
            <th>Dist (+Route)</th>
            <th>Status</th>
            <th>Reasons</th>
          </tr>
        </thead>
        <tbody>
          {sortedCandidates.map(c => {
            const isWinner = c.courierId === winnerCourierId;
            const courier = couriers.find(cou => cou.courierId === c.courierId);
            return (
              <tr 
                key={c.courierId} 
                className={`${isWinner ? 'winner' : ''} ${!c.eligible ? 'rejected' : ''}`}
                onMouseEnter={() => onPreviewHover(c)}
                onMouseLeave={() => onPreviewHover(null)}
              >
                <td>{c.courierId.substring(0, 8)} {isWinner && 'WIN'}</td>
                <td>
                  {c.courierType} {c.employeePriorityApplied && 'PRIORITY'}<br/>
                  <small style={{ color: 'var(--text-muted)' }}>{courier?.transportType || '-'}</small>
                </td>
                <td>{c.score?.toFixed(1) || '-'}</td>
                <td>
                  {c.distanceMeters ? Math.round(c.distanceMeters) : '-'}m 
                  {c.addedDistanceMeters ? ` (+${Math.round(c.addedDistanceMeters)}m)` : ''}
                </td>
                <td>
                  <span className={`badge ${c.eligible ? 'success' : 'danger'}`}>
                    {c.eligible ? 'Eligible' : 'Rejected'}
                  </span>
                </td>
                <td style={{ fontSize: '0.75rem' }}>{c.reasons.join(', ')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default CandidateTable;
