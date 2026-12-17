import { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard, Users, Flag, Ban as BanIcon,
  BarChart3, LogOut, Shield, Menu, X, Laptop, MessageSquare,
} from 'lucide-react';
import { api } from '../../services/api';
import { AdminLogin } from './AdminLogin';
import { AdminStats } from './AdminStats';
import { AdminSessions } from './AdminSessions';
import { AdminReports } from './AdminReports';
import { AdminBans } from './AdminBans';
import { AdminAnalytics } from './AdminAnalytics';
import { AdminDevices } from './AdminDevices';
import { AdminMessages } from './AdminMessages';
import { PageSpinner } from '../common/Spinner';

const tabs = [
  { id: 'stats', label: 'Overview', icon: LayoutDashboard },
  { id: 'sessions', label: 'Sessions', icon: Users },
  { id: 'devices', label: 'Devices', icon: Laptop },
  { id: 'messages', label: 'Messages', icon: MessageSquare },
  { id: 'reports', label: 'Reports', icon: Flag },
  { id: 'bans', label: 'Bans', icon: BanIcon },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export function AdminDashboard() {
  const [token, setToken] = useState(localStorage.getItem('anonchat_admin_token'));
  const [activeTab, setActiveTab] = useState('stats');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState(null);
  const [sessions, setSessions] = useState({ sessions: [], total: 0, page: 1, totalPages: 1 });
  const [devices, setDevices] = useState({ devices: [], total: 0, page: 1, totalPages: 1 });
  const [reports, setReports] = useState({ reports: [], total: 0, page: 1, totalPages: 1 });
  const [conversations, setConversations] = useState({ conversations: [], total: 0, page: 1, totalPages: 1 });
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState({ stats: false, sessions: false, devices: false, reports: false, conversations: false, analytics: false });

  const handleLogin = (newToken) => {
    localStorage.setItem('anonchat_admin_token', newToken);
    setToken(newToken);
  };

  const handleLogout = () => {
    localStorage.removeItem('anonchat_admin_token');
    setToken(null);
  };

  const [loadError, setLoadError] = useState(null);

  // An expired or invalid token sends you back to the login; any other failure is shown, not hidden.
  const onLoadFail = (err) => {
    if (err?.status === 401) {
      handleLogout();
      return;
    }
    setLoadError(err?.message || 'Could not load data');
  };

  const fetchStats = useCallback(async () => {
    if (!token) return;
    setLoading(prev => ({ ...prev, stats: true }));
    try {
      const data = await api.admin.getStats(token);
      setStats(data);
    } catch (err) {
      onLoadFail(err);
    } finally {
      setLoading(prev => ({ ...prev, stats: false }));
    }
  }, [token]);

  const fetchDevices = useCallback(async (page = 1) => {
    if (!token) return;
    setLoading(prev => ({ ...prev, devices: true }));
    try {
      const data = await api.admin.getDevices(token, page);
      setDevices(data);
    } catch (err) {
      onLoadFail(err);
    } finally {
      setLoading(prev => ({ ...prev, devices: false }));
    }
  }, [token]);

  const fetchSessions = useCallback(async (page = 1) => {
    if (!token) return;
    setLoading(prev => ({ ...prev, sessions: true }));
    try {
      const data = await api.admin.getSessions(token, page);
      setSessions(data);
    } catch (err) {
      onLoadFail(err);
    } finally {
      setLoading(prev => ({ ...prev, sessions: false }));
    }
  }, [token]);

  const fetchReports = useCallback(async (page = 1) => {
    if (!token) return;
    setLoading(prev => ({ ...prev, reports: true }));
    try {
      const data = await api.admin.getReports(token, page);
      setReports(data);
    } catch (err) {
      onLoadFail(err);
    } finally {
      setLoading(prev => ({ ...prev, reports: false }));
    }
  }, [token]);

  const fetchConversations = useCallback(async (page = 1) => {
    if (!token) return;
    setLoading(prev => ({ ...prev, conversations: true }));
    try {
      const data = await api.admin.getConversations(token, page);
      setConversations(data);
    } catch (err) {
      onLoadFail(err);
    } finally {
      setLoading(prev => ({ ...prev, conversations: false }));
    }
  }, [token]);

  const fetchAnalytics = useCallback(async () => {
    if (!token) return;
    setLoading(prev => ({ ...prev, analytics: true }));
    try {
      const data = await api.admin.getAnalytics(token);
      setAnalytics(data);
    } catch (err) {
      onLoadFail(err);
    } finally {
      setLoading(prev => ({ ...prev, analytics: false }));
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      fetchStats();
      fetchSessions();
      fetchDevices();
      fetchConversations();
      fetchReports();
      fetchAnalytics();
    }
  }, [token, fetchStats, fetchSessions, fetchDevices, fetchConversations, fetchReports, fetchAnalytics]);

  const handleBan = async (sessionId, ipAddress) => {
    try {
      await api.admin.createBan(token, {
        sessionId,
        ipAddress,
        reason: 'Banned by admin',
        type: 'permanent',
      });
      fetchSessions(sessions.page);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUnban = async (sessionId) => {
    try {
      await api.admin.unbanSession(token, sessionId);
      fetchSessions(sessions.page);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleResolveReport = async (id) => {
    try {
      await api.admin.resolveReport(token, id);
      fetchReports(reports.page);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleBanDevice = async (deviceId, reason) => {
    if (!window.confirm(`Ban device "${deviceId}"? This will block all sessions from this device.`)) return;
    try {
      await api.admin.createBan(token, {
        deviceId,
        reason: reason || 'Banned from report - harassing behavior',
        type: 'permanent',
      });
      alert('Device banned successfully');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleBanIp = async (ipAddress, reason) => {
    if (!window.confirm(`Ban IP "${ipAddress}"? This will block all sessions from this IP.`)) return;
    try {
      await api.admin.createBan(token, {
        ipAddress,
        reason: reason || 'Banned from report - harassing behavior',
        type: 'permanent',
      });
      alert('IP banned successfully');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleBanStudent = async (sessionId, roll, reason) => {
    if (!window.confirm(`Ban student with roll ${roll || '(unknown)'}? They will not be able to verify again.`)) return;
    try {
      await api.admin.createBan(token, {
        sessionId,
        reason: reason || 'Banned from report - harassing behavior',
        type: 'permanent',
      });
      alert('Student banned successfully');
    } catch (err) {
      alert(err.message);
    }
  };

  if (!token) return <AdminLogin onLogin={handleLogin} />;

  const TabIcon = tabs.find(t => t.id === activeTab)?.icon || LayoutDashboard;

  return (
    <div className="min-h-[100dvh] bg-dark-900 flex">
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 glass border-r border-white/5 transform transition-transform duration-200 lg:translate-x-0 lg:static lg:z-auto ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-4 border-b border-white/5">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-neon-blue" />
            <span className="font-bold text-gradient">Admin Panel</span>
          </div>
        </div>
        <nav className="p-3 space-y-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => { setActiveTab(id); setSidebarOpen(false); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                activeTab === id
                  ? 'bg-neon-blue/10 text-neon-blue border border-neon-blue/20'
                  : 'text-dark-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="absolute bottom-4 left-3 right-3">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-dark-300 hover:text-red-400 hover:bg-red-500/10 transition-all"
          >
            <LogOut size={18} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="glass border-b border-white/5 px-4 py-3 flex items-center gap-3 lg:hidden">
          <button onClick={() => setSidebarOpen(true)} className="text-dark-300 hover:text-white">
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <TabIcon className="w-4 h-4 text-neon-blue" />
            <span className="text-sm font-medium capitalize">{activeTab}</span>
          </div>
        </header>

        {sidebarOpen && (
          <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
        )}

        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
          <div className="hidden lg:flex items-center gap-3 mb-8">
            <TabIcon className="w-6 h-6 text-neon-blue" />
            <h1 className="text-xl font-bold capitalize">{activeTab}</h1>
          </div>

          {loadError && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-300 flex items-center justify-between gap-3">
              <span>Could not load some data: {loadError}</span>
              <button
                className="underline"
                onClick={() => { setLoadError(null); fetchStats(); fetchSessions(); fetchDevices(); fetchConversations(); fetchReports(); fetchAnalytics(); }}
              >
                Retry
              </button>
            </div>
          )}

          {activeTab === 'stats' && <AdminStats stats={stats} loading={loading.stats} />}
          {activeTab === 'sessions' && (
            <AdminSessions
              sessions={sessions.sessions}
              total={sessions.total}
              page={sessions.page}
              totalPages={sessions.totalPages}
              onPageChange={fetchSessions}
              onBan={handleBan}
              onUnban={handleUnban}
              token={token}
              loading={loading.sessions}
            />
          )}
          {activeTab === 'reports' && (
            <AdminReports
              reports={reports.reports}
              total={reports.total}
              page={reports.page}
              totalPages={reports.totalPages}
              onPageChange={fetchReports}
              onResolve={handleResolveReport}
              onBanDevice={handleBanDevice}
              onBanIp={handleBanIp}
              onBanStudent={handleBanStudent}
              loading={loading.reports}
            />
          )}
          {activeTab === 'bans' && (
            <AdminBans
              onBan={async (data) => {
                await api.admin.createBan(token, data);
                fetchStats();
              }}
              onUnban={async (id) => {
                await api.admin.removeBan(token, id);
                fetchStats();
              }}
            />
          )}
          {activeTab === 'messages' && (
            <AdminMessages
              conversations={conversations.conversations}
              total={conversations.total}
              page={conversations.page}
              totalPages={conversations.totalPages}
              onPageChange={fetchConversations}
              loading={loading.conversations}
            />
          )}
          {activeTab === 'devices' && (
            <AdminDevices
              devices={devices.devices}
              total={devices.total}
              page={devices.page}
              totalPages={devices.totalPages}
              onPageChange={fetchDevices}
              loading={loading.devices}
            />
          )}
          {activeTab === 'analytics' && <AdminAnalytics analytics={analytics} loading={loading.analytics} />}
        </main>
      </div>
    </div>
  );
}
