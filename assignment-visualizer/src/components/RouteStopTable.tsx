import React from 'react';
import type { RouteStopMapDto } from '../types/assignment';

interface RouteStopTableProps {
  stops: RouteStopMapDto[];
}

const RouteStopTable: React.FC<RouteStopTableProps> = ({ stops }) => {
  if (!stops || stops.length === 0) {
    return <div style={{ padding: '15px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>No route stops available.</div>;
  }

  const sortedStops = [...stops].sort((a, b) => a.sequence - b.sequence);

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            <th>Seq</th>
            <th>Type</th>
            <th>Order</th>
            <th>Status</th>
            <th>Demand</th>
          </tr>
        </thead>
        <tbody>
          {sortedStops.map(stop => (
            <tr key={stop.stopId}>
              <td>{stop.sequence}</td>
              <td>
                <span className={`badge ${stop.type === 'PICKUP' ? 'info' : 'warning'}`}>
                  {stop.type}
                </span>
              </td>
              <td>{stop.orderId.substring(0, 8)}</td>
              <td>{stop.status}</td>
              <td>{stop.demandChange > 0 ? `+${stop.demandChange}` : stop.demandChange}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default RouteStopTable;
