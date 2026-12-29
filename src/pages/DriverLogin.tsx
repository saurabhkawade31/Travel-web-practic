import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { validateEmail, validatePassword } from '../lib/validation';
import { Car, Eye, EyeOff } from 'lucide-react';
import { motion } from 'motion/react';
import GenuineIndiaMap from '../components/GenuineIndiaMap';
import { toast } from 'sonner';

export default function DriverLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const emailError = validateEmail(email, false);
    if (emailError) {
      toast.error(emailError);
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      toast.error(passwordError);
      return;
    }

    setLoading(true);
    try {
      const user = await api.login({ email, password });
      if (user.role !== 'driver') {
        throw new Error('Access denied. Driver account required.');
      }
      login(user);
      navigate('/dashboard/driver');
    } catch (err: any) {
      let errorMessage = 'Failed to login';
      try {
        const parsedError = JSON.parse(err.message);
        errorMessage = parsedError.error || errorMessage;
      } catch {
        errorMessage = err.message || errorMessage;
      }
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-[100dvh] relative flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8 overflow-y-auto bg-[#EFF6FF]"
    >
      <div className="fixed inset-0 z-0 opacity-70 pointer-events-none">
        <GenuineIndiaMap />
      </div>

      <div className="relative z-20 w-full max-w-md mx-auto">
        <div className="rounded-[28px] p-6 sm:p-10 shadow-2xl shadow-blue-950/15 w-full bg-white/90 backdrop-blur-2xl border border-white relative overflow-hidden">
          <div className="flex justify-center mb-5">
            <Link
              to="/"
              className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-lg shadow-blue-500/25 hover:scale-105 transition-transform"
            >
              <Car className="h-8 w-8" />
            </Link>
          </div>

          <h2 className="text-center text-3xl font-extrabold text-slate-900 tracking-tight">
            Driver Portal
          </h2>
          <p className="mt-1.5 text-center text-sm text-slate-500 font-medium">
            Sign in to view &amp; manage your assigned rides
          </p>

          <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="driver-email" className="block text-xs font-bold uppercase tracking-wider text-slate-600 ml-1">
                Driver Email
              </label>
              <input
                id="driver-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 block w-full px-4 py-3 bg-slate-50/80 border border-slate-200 rounded-xl placeholder-slate-400 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-sm font-medium transition-all"
                placeholder="driver@example.com"
              />
            </div>

            <div>
              <label htmlFor="driver-password" className="block text-xs font-bold uppercase tracking-wider text-slate-600 ml-1">
                Password
              </label>
              <div className="mt-1.5 relative">
                <input
                  id="driver-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full px-4 py-3 pr-10 bg-slate-50/80 border border-slate-200 rounded-xl placeholder-slate-400 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 text-sm font-medium transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400 ml-1">
                Tip: If admin did not set a custom password, use your registered phone number.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center items-center py-3.5 px-4 rounded-2xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-lg shadow-blue-500/25 disabled:opacity-60 transition-all active:scale-[0.99] cursor-pointer"
            >
              {loading ? 'Signing in...' : 'Sign in as Driver'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <Link to="/staff" className="hover:text-blue-600 font-medium">
              Staff Portal &rarr;
            </Link>
            <Link to="/" className="hover:text-blue-600 font-medium">
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
