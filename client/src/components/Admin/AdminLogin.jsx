import { useState } from 'react';
import { Shield, Eye, EyeOff } from 'lucide-react';
import { Button } from '../common/Button';
import { api } from '../../services/api';

export function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.admin.login(email, password);
      onLogin(res.token);
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex items-center justify-center px-4 bg-dark-900">
      <div className="w-full max-w-sm space-y-8 animate-fade-in">
        <div className="text-center space-y-2">
          <div className="w-16 h-16 glass rounded-2xl flex items-center justify-center mx-auto">
            <Shield className="w-8 h-8 text-neon-blue" />
          </div>
          <h1 className="text-2xl font-bold text-gradient">Admin Dashboard</h1>
          <p className="text-dark-400 text-sm">Sign in to manage the platform</p>
        </div>

        <form onSubmit={handleSubmit} className="glass rounded-2xl p-6 space-y-4">
          {error && (
            <div className="px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="text-xs text-dark-300">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@anonchat.app"
              required
              className="w-full bg-dark-800 border border-white/5 rounded-lg px-3 py-2.5 text-sm text-white placeholder-dark-400 focus:outline-none focus:border-neon-blue/50"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs text-dark-300">Password</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                required
                className="w-full bg-dark-800 border border-white/5 rounded-lg px-3 py-2.5 pr-10 text-sm text-white placeholder-dark-400 focus:outline-none focus:border-neon-blue/50"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-400 hover:text-white"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <Button type="submit" loading={loading} className="w-full">
            Sign In
          </Button>
        </form>
      </div>
    </div>
  );
}
