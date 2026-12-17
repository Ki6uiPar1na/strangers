import { useState } from 'react';
import { Ban, Ban as Unban, MessageSquare, Search, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Spinner } from '../common/Spinner';
import { api } from '../../services/api';

export function AdminSessions({ sessions, total, page, totalPages, onPageChange, onBan, onUnban, token, loading }) {
  const [search, setSearch] = useState('');
  const [msgView, setMsgView] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [msgsLoading, setMsgsLoading] = useState(false);

  const openMessages = async (sessionId, nickname) => {
    setMsgView({ sessionId, nickname });
    setMsgsLoading(true);
    try {
      const data = await api.admin.getSessionMessages(token, sessionId);
      setMsgs(data.messages || []);
    } catch {
      setMsgs([]);
    } finally {
      setMsgsLoading(false);
    }
  };

  const filtered = sessions.filter((s) =>
    s.nickname?.toLowerCase().includes(search.toLowerCase()) ||
    String(s.roll || '').includes(search) ||
    s.deviceInfo?.toLowerCase().includes(search.toLowerCase()) ||
    s.sessionId?.toLowerCase().includes(search.toLowerCase()) ||
    s.ipAddress?.includes(search)
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dark-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sessions..."
            className="w-full bg-dark-800 border border-white/5 rounded-lg pl-9 pr-3 py-2 text-sm text-white placeholder-dark-400 focus:outline-none focus:border-neon-blue/50"
          />
        </div>
        <span className="text-xs text-dark-400">{total} total</span>
      </div>

      <div className="glass rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/5">
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs">Nickname</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs">Roll / Reg</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs hidden sm:table-cell">Session ID</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs hidden md:table-cell">IP</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs hidden lg:table-cell">Messages</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs hidden lg:table-cell">Created</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs">Status</th>
                <th className="text-right px-4 py-3 text-dark-400 font-medium text-xs">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8"><Spinner className="mx-auto" /></td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-dark-400 text-sm">No sessions found</td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3 font-medium">{s.nickname}</td>
                    <td className="px-4 py-3 text-xs font-mono text-neon-blue">{s.roll ? `${s.roll} / ${s.reg || '?'}` : <span className="text-dark-500">unverified</span>}<div className="text-[10px] text-dark-400 font-sans">{s.deviceInfo}</div></td>
                    <td className="px-4 py-3 text-dark-400 text-xs hidden sm:table-cell font-mono">{s.sessionId?.slice(0, 20)}...</td>
                    <td className="px-4 py-3 text-dark-400 text-xs hidden md:table-cell font-mono">{s.ipAddress}</td>
                    <td className="px-4 py-3 text-dark-400 text-xs hidden lg:table-cell">{s._count?.sentMessages || 0}</td>
                    <td className="px-4 py-3 text-dark-400 text-xs hidden lg:table-cell">
                      {new Date(s.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={s.banned ? 'danger' : 'success'}>{s.banned ? 'Banned' : 'Active'}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right flex items-center justify-end gap-1">
                      {s._count?.sentMessages > 0 && (
                        <button
                          onClick={() => openMessages(s.id, s.nickname)}
                          className="text-neon-blue hover:text-neon-blue/80 text-xs"
                          title="View messages"
                        >
                          <MessageSquare size={14} />
                        </button>
                      )}
                      {s.banned ? (
                        <button
                          onClick={() => onUnban(s.id)}
                          className="text-green-400 hover:text-green-300 text-xs"
                          title="Unban"
                        >
                          <Unban size={14} />
                        </button>
                      ) : (
                        <button
                          onClick={() => onBan(s.id, s.ipAddress)}
                          className="text-red-400 hover:text-red-300 text-xs"
                          title="Ban"
                        >
                          <Ban size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-dark-400">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              <ChevronLeft size={16} />
            </Button>
            <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      )}

      {msgView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setMsgView(null)}>
          <div className="glass rounded-xl w-full max-w-lg max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
              <h3 className="text-sm font-medium">Messages by <span className="text-neon-blue">{msgView.nickname}</span></h3>
              <button onClick={() => setMsgView(null)} className="text-dark-400 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {msgsLoading ? (
                <Spinner className="py-8" />
              ) : msgs.length === 0 ? (
                <p className="text-center text-dark-400 text-sm py-8">No messages found</p>
              ) : (
                msgs.map((m) => (
                  <div key={m.id} className="bg-dark-800/50 rounded-lg px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] text-dark-500 font-mono">{new Date(m.sentAt).toLocaleString()}</span>
                    </div>
                    <p className="text-sm text-dark-200 mt-0.5">{m.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
