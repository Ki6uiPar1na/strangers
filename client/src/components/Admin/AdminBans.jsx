import { useState } from 'react';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';

export function AdminBans({ onBan, onUnban }) {
  const [showForm, setShowForm] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [ipAddress, setIpAddress] = useState('');
  const [reason, setReason] = useState('');
  const [type, setType] = useState('permanent');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason) return;
    setLoading(true);
    try {
      await onBan({ sessionId: sessionId || undefined, ipAddress: ipAddress || undefined, reason, type });
      setShowForm(false);
      setSessionId('');
      setIpAddress('');
      setReason('');
    } catch {
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Ban Management</h3>
        <Button size="sm" variant="danger" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : 'New Ban'}
        </Button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="glass rounded-xl p-4 space-y-3 animate-fade-in">
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-dark-400">Session ID (optional)</label>
              <input
                type="text"
                value={sessionId}
                onChange={(e) => setSessionId(e.target.value)}
                placeholder="Session ID"
                className="w-full bg-dark-800 border border-white/5 rounded-lg px-3 py-2 text-sm text-white placeholder-dark-400 focus:outline-none focus:border-neon-blue/50"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-dark-400">IP Address (optional)</label>
              <input
                type="text"
                value={ipAddress}
                onChange={(e) => setIpAddress(e.target.value)}
                placeholder="IP Address"
                className="w-full bg-dark-800 border border-white/5 rounded-lg px-3 py-2 text-sm text-white placeholder-dark-400 focus:outline-none focus:border-neon-blue/50"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-dark-400">Reason</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for ban"
              required
              className="w-full bg-dark-800 border border-white/5 rounded-lg px-3 py-2 text-sm text-white placeholder-dark-400 focus:outline-none focus:border-neon-blue/50"
            />
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-xs text-dark-300">
              <input
                type="radio"
                name="banType"
                value="permanent"
                checked={type === 'permanent'}
                onChange={() => setType('permanent')}
                className="accent-neon-blue"
              />
              Permanent
            </label>
            <label className="flex items-center gap-2 text-xs text-dark-300">
              <input
                type="radio"
                name="banType"
                value="temporary"
                checked={type === 'temporary'}
                onChange={() => setType('temporary')}
                className="accent-neon-blue"
              />
              Temporary
            </label>
          </div>
          <Button type="submit" variant="danger" loading={loading} size="sm">
            Apply Ban
          </Button>
        </form>
      )}

      <div className="glass rounded-xl p-6 text-center">
        <p className="text-dark-400 text-sm">
          Use the "Ban" button next to any user in the Sessions tab, or create a new ban above.
        </p>
      </div>
    </div>
  );
}
