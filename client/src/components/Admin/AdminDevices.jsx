import { useState } from 'react';
import { Search, ChevronLeft, ChevronRight, Laptop } from 'lucide-react';
import { Spinner } from '../common/Spinner';

export function AdminDevices({ devices, total, page, totalPages, onPageChange, loading }) {
  const [search, setSearch] = useState('');

  const filtered = devices.filter((d) =>
    d.deviceId?.toLowerCase().includes(search.toLowerCase()) ||
    d.deviceInfo?.toLowerCase().includes(search.toLowerCase()) ||
    d.ipAddresses?.some(ip => ip.includes(search)) ||
    d.userAgents?.some(ua => ua?.toLowerCase().includes(search.toLowerCase()))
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
            placeholder="Search devices..."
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
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs">Device ID</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs">Phone / Browser</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs hidden sm:table-cell">Sessions</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs hidden md:table-cell">IPs</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs hidden lg:table-cell">User Agents</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs hidden lg:table-cell">First Seen</th>
                <th className="text-left px-4 py-3 text-dark-400 font-medium text-xs">Last Seen</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8"><Spinner className="mx-auto" /></td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-dark-400 text-sm">No devices found</td>
                </tr>
              ) : (
                filtered.map((device) => (
                  <tr key={device.id || device._id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Laptop size={14} className="text-neon-blue flex-shrink-0" />
                        <span className="font-mono text-xs truncate max-w-[120px] sm:max-w-[200px] block">
                          {device.deviceId}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-dark-200">{device.deviceInfo}</td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className="text-neon-blue font-medium">{device.sessionCount || device.sessionIds?.length || 0}</span>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className="text-xs text-dark-300">
                        {device.ipAddresses?.length || 0}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <span className="text-xs text-dark-300">
                        {device.userAgents?.length || 0}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell">
                      <span className="text-xs text-dark-300">
                        {device.firstSeen ? new Date(device.firstSeen).toLocaleDateString() : '-'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-dark-300">
                        {device.lastSeen ? new Date(device.lastSeen).toLocaleString() : '-'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="p-2 rounded-lg glass text-dark-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-sm text-dark-300">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            className="p-2 rounded-lg glass text-dark-300 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
