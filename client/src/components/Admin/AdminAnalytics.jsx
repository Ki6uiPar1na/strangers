import { useState } from 'react';
import { Spinner } from '../common/Spinner';

export function AdminAnalytics({ analytics, loading }) {
  const [days, setDays] = useState(7);

  if (loading) {
    return <Spinner className="py-8" />;
  }

  if (!analytics) {
    return (
      <div className="text-center py-8 text-dark-400 text-sm">
        No analytics data available. Load the dashboard to see analytics.
      </div>
    );
  }

  const metrics = [
    { label: 'Messages', value: analytics.totalMessages, color: 'text-neon-blue' },
    { label: 'Matches', value: analytics.totalMatches, color: 'text-neon-purple' },
    { label: 'Reports', value: analytics.totalReports, color: 'text-yellow-400' },
    { label: 'New Users', value: analytics.totalSessions, color: 'text-green-400' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Analytics (Last {days} days)</h3>
        <select
          value={days}
          onChange={(e) => setDays(parseInt(e.target.value))}
          className="bg-dark-800 border border-white/5 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-neon-blue/50"
        >
          <option value={1}>1 day</option>
          <option value={7}>7 days</option>
          <option value={30}>30 days</option>
          <option value={90}>90 days</option>
        </select>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {metrics.map(({ label, value, color }) => (
          <div key={label} className="glass rounded-xl p-4 text-center">
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
            <p className="text-xs text-dark-400 mt-1">{label}</p>
          </div>
        ))}
      </div>

      {analytics.eventBreakdown && Object.keys(analytics.eventBreakdown).length > 0 && (
        <div className="glass rounded-xl p-4">
          <h4 className="text-sm font-medium mb-3">Event Breakdown</h4>
          <div className="space-y-2">
            {Object.entries(analytics.eventBreakdown).map(([event, count]) => (
              <div key={event} className="flex items-center justify-between">
                <span className="text-xs text-dark-300 capitalize">{event.replace(/_/g, ' ')}</span>
                <span className="text-xs font-medium">{count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
