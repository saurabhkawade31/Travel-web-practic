import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { validateEmail, validatePassword } from '../lib/validation';
import { Plane, Mail, Lock, Eye, EyeOff, ArrowRight, ShieldCheck, Car, UserCog } from 'lucide-react';
import { motion } from 'motion/react';
import GenuineIndiaMap from '../components/GenuineIndiaMap';
import { toast } from 'sonner';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const setError = (msg: string) => { if (msg) toast.error(msg); };
  const setSuccess = (msg: string) => { if (msg) toast.success(msg); };
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.state?.message) {
      setSuccess(location.state.message);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const emailError = validateEmail(email, true);
    if (emailError) {
      setError(emailError);
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setLoading(true);

    try {
      const user = await api.login({ email, password });

      if (user.role !== 'customer') {
        throw new Error('Please use the appropriate portal for your role.');
      }

      login(user);
      localStorage.setItem('customerActiveTab', 'dashboard');
      navigate(`/dashboard/customer`);
    } catch (err: any) {
      let errorMessage = 'Failed to login';
      try {
        const parsedError = JSON.parse(err.message);
        errorMessage = parsedError.error || errorMessage;
      } catch {
        errorMessage = err.message || errorMessage;
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-[100dvh] relative flex flex-col justify-center py-8 sm:py-12 px-4 sm:px-6 lg:px-8 overflow-y-auto bg-[#E8F2FF]"
    >
      {/* Map Backdrop with soft sky-blue travel atmosphere */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="w-full h-full opacity-85">
          <GenuineIndiaMap />
        </div>
        <div className="absolute inset-0 bg-gradient-to-br from-sky-100/55 via-blue-50/35 to-indigo-100/55" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="relative z-20 w-full max-w-[430px] mx-auto"
      >
        <div className="rounded-[30px] p-6 sm:p-9 w-full bg-gradient-to-b from-white/95 via-white/90 to-[#DCEBFF]/90 backdrop-blur-2xl border border-white shadow-[0_25px_65px_-15px_rgba(37,99,235,0.28)] relative overflow-hidden">
          {/* Subtle top glow */}
          <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-40 rounded-full bg-blue-400/20 blur-3xl" />

          {/* Travel Plane Logo Badge */}
          <div className="relative z-10 flex flex-col items-center mb-5">
            <Link
              to="/"
              title="YuvRaj Tour & Travelers"
              className="group relative w-16 h-16 rounded-full bg-white shadow-md shadow-blue-500/15 border-2 border-blue-500/80 flex items-center justify-center hover:scale-105 transition-transform"
            >
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-inner">
                <Plane className="h-6 w-6 -rotate-12 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
            </Link>
            <span className="mt-2.5 text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600/80">
              YuvRaj Tour &amp; Travelers
            </span>
          </div>

          <h2 className="relative z-10 text-center text-3xl font-extrabold text-slate-900 tracking-tight">
            Welcome Back
          </h2>
          <p className="relative z-10 mt-1.5 text-center text-sm text-slate-600">
            Don&apos;t have an account?{' '}
            <Link
              to="/register"
              className="font-semibold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
            >
              Register here
            </Link>
          </p>

          <form className="relative z-10 mt-7 space-y-4" onSubmit={handleSubmit}>
            {/* Email Field */}
            <div>
              <label
                htmlFor="email"
                className="flex items-center gap-2 text-xs font-bold text-slate-700 ml-1 mb-1.5"
              >
                <Mail className="h-4 w-4 text-blue-600" />
                <span>Email address</span>
              </label>
              <div className="relative">
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full px-4 py-3 bg-white/95 border border-blue-100 rounded-2xl shadow-sm placeholder-slate-400 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500 text-sm font-medium transition-all"
                  placeholder="you@example.com"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between ml-1 mb-1.5">
                <label
                  htmlFor="password"
                  className="flex items-center gap-2 text-xs font-bold text-slate-700"
                >
                  <Lock className="h-4 w-4 text-blue-600" />
                  <span>Password</span>
                </label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 hover:underline transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full px-4 py-3 pr-11 bg-white/95 border border-blue-100 rounded-2xl shadow-sm placeholder-slate-400 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/35 focus:border-blue-500 text-sm font-medium transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Primary Sign In CTA */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-2xl shadow-lg shadow-blue-600/30 text-base font-semibold text-white bg-gradient-to-r from-blue-600 via-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-60 transform active:scale-[0.99] transition-all cursor-pointer"
              >
                <ShieldCheck className="h-5 w-5" />
                <span>{loading ? 'Signing in...' : 'Sign in'}</span>
                {!loading && <ArrowRight className="h-5 w-5" />}
              </button>
            </div>

            {/* Divider */}
            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-blue-200/80" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="px-3 bg-white/80 rounded-full text-slate-500 font-semibold tracking-wider">
                  Other Portals
                </span>
              </div>
            </div>

            {/* Working Portal Switcher Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/driver"
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-white/95 hover:bg-white border border-blue-100 text-slate-700 hover:text-blue-700 text-xs font-semibold shadow-sm transition-all"
              >
                <Car className="h-4 w-4 text-blue-600" />
                <span>Driver Portal</span>
              </Link>
              <Link
                to="/staff"
                className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-2xl bg-white/95 hover:bg-white border border-blue-100 text-slate-700 hover:text-blue-700 text-xs font-semibold shadow-sm transition-all"
              >
                <UserCog className="h-4 w-4 text-indigo-600" />
                <span>Staff Portal</span>
              </Link>
            </div>

            <div className="text-center pt-1">
              <Link
                to="/"
                className="text-xs font-medium text-slate-500 hover:text-blue-600 transition-colors"
              >
                &larr; Back to Home
              </Link>
            </div>
          </form>
        </div>
      </motion.div>
    </motion.div>
  );
}
