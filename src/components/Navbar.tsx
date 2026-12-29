import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  LogOut,
  User as UserIcon,
  Menu,
  X,
  Home,
  Calendar,
  Tag,
  Info,
  Phone,
  ChevronDown,
  Plane,
} from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { setTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [customerTab, setCustomerTab] = useState<string>(
    () => localStorage.getItem('customerActiveTab') || 'dashboard'
  );

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 12);
    };
    const syncTab = () => {
      setCustomerTab(localStorage.getItem('customerActiveTab') || 'dashboard');
    };

    window.addEventListener('scroll', handleScroll);
    window.addEventListener('storage', syncTab);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('storage', syncTab);
    };
  }, []);

  const handleLogout = () => {
    logout();
    setTheme('light');
    navigate('/');
    setIsMobileMenuOpen(false);
  };

  const openCustomerTab = (tab: 'dashboard' | 'bookings' | 'profile') => {
    localStorage.setItem('customerActiveTab', tab);
    setCustomerTab(tab);
    navigate('/dashboard/customer');
    window.dispatchEvent(new Event('storage'));
    setIsMobileMenuOpen(false);
  };

  const goToHomeSection = (sectionId?: string) => {
    setIsMobileMenuOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      if (sectionId) {
        setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }, 250);
      }
      return;
    }
    if (sectionId) {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const searchTab = new URLSearchParams(location.search).get('tab');
  const activeCustomerTab =
    searchTab || localStorage.getItem('customerActiveTab') || customerTab;

  const isCustomerDashboard = location.pathname === '/dashboard/customer';
  const isHomeActive =
    (isCustomerDashboard && activeCustomerTab === 'dashboard') ||
    location.pathname === '/';
  const isBookingsActive =
    isCustomerDashboard && activeCustomerTab === 'bookings';

  return (
    <nav
      className={`sticky top-0 z-50 transition-all duration-300 ${
        isScrolled
          ? 'bg-white/95 backdrop-blur-xl shadow-md shadow-blue-900/5 border-b border-blue-100/80'
          : 'bg-white/90 backdrop-blur-md border-b border-blue-100/60 shadow-sm'
      }`}
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3 flex-shrink-0 group">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 flex items-center justify-center text-white shadow-md shadow-blue-500/25 ring-2 ring-blue-100 group-hover:scale-105 transition-transform">
              <Plane className="h-5 w-5 -rotate-12" />
            </div>
            <div className="leading-tight">
              <span className="block text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                YuvRaj Tour &amp; Travelers
              </span>
              <span className="block text-[11px] font-medium text-blue-600/80 tracking-wide">
                Explore &bull; Travel &bull; Discover
              </span>
            </div>
          </Link>

          {/* Center Navigation Links (Desktop) */}
          <div className="hidden lg:flex items-center gap-1.5">
            {user?.role === 'customer' ? (
              <>
                <button
                  type="button"
                  onClick={() => openCustomerTab('dashboard')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                    isHomeActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                      : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  <Home className="h-4 w-4" />
                  <span>Home</span>
                </button>
                <button
                  type="button"
                  onClick={() => openCustomerTab('bookings')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                    isBookingsActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                      : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  <Calendar className="h-4 w-4" />
                  <span>My Bookings</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => goToHomeSection()}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  location.pathname === '/'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                    : 'text-slate-700 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                <Home className="h-4 w-4" />
                <span>Home</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => goToHomeSection('routes-section')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-all cursor-pointer"
            >
              <Tag className="h-4 w-4 text-slate-500" />
              <span>Offers</span>
            </button>
            <button
              type="button"
              onClick={() => goToHomeSection('about-footer')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-all cursor-pointer"
            >
              <Info className="h-4 w-4 text-slate-500" />
              <span>About Us</span>
            </button>
            <button
              type="button"
              onClick={() => goToHomeSection('contact-footer')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-all cursor-pointer"
            >
              <Phone className="h-4 w-4 text-slate-500" />
              <span>Contact</span>
            </button>
          </div>

          {/* Right User / Auth Actions (Desktop) */}
          <div className="hidden sm:flex items-center gap-3">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (user.role === 'customer') {
                      openCustomerTab('profile');
                    } else if (user.role === 'driver') {
                      localStorage.setItem('driverMainTab', 'Profile');
                      navigate('/dashboard/driver?tab=Profile');
                      window.dispatchEvent(new Event('storage'));
                    } else {
                      if (user.role === 'admin') {
                        localStorage.setItem('adminMainTab', 'Bookings');
                      }
                      navigate(`/dashboard/${user.role}`);
                    }
                  }}
                  className="flex items-center gap-2.5 px-3 py-1.5 rounded-2xl hover:bg-blue-50/80 transition-colors cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-sm">
                    <UserIcon className="h-4 w-4" />
                  </div>
                  <div className="text-left leading-tight">
                    <span className="block text-[11px] font-medium text-slate-500">
                      Welcome
                    </span>
                    <span className="flex items-center gap-1 text-sm font-bold text-slate-800 max-w-[140px] truncate">
                      <span className="truncate">{user.name || 'Customer'}</span>
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                    </span>
                  </div>
                </button>

                {user.role !== 'customer' && (
                  <button
                    type="button"
                    onClick={() => {
                      if (user.role === 'admin') {
                        localStorage.setItem('adminMainTab', 'Bookings');
                      }
                      navigate(`/dashboard/${user.role}`);
                    }}
                    className="px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors cursor-pointer"
                  >
                    Dashboard
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-md shadow-blue-500/25 transition-all active:scale-95 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2.5">
                <Link
                  to="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 shadow-md shadow-blue-500/25 transition-all"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex items-center sm:hidden">
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="inline-flex items-center justify-center p-2 rounded-xl text-slate-600 hover:text-blue-600 hover:bg-blue-50 focus:outline-none transition-colors"
            >
              <span className="sr-only">Open main menu</span>
              {isMobileMenuOpen ? (
                <X className="block h-6 w-6" aria-hidden="true" />
              ) : (
                <Menu className="block h-6 w-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isMobileMenuOpen && (
        <div className="sm:hidden border-t border-blue-100 bg-white/95 backdrop-blur-xl shadow-lg">
          <div className="px-4 pt-3 pb-4 space-y-1.5">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (user.role === 'customer') {
                      openCustomerTab('profile');
                    } else if (user.role === 'driver') {
                      setIsMobileMenuOpen(false);
                      localStorage.setItem('driverMainTab', 'Profile');
                      navigate('/dashboard/driver?tab=Profile');
                      window.dispatchEvent(new Event('storage'));
                    } else {
                      setIsMobileMenuOpen(false);
                      navigate(`/dashboard/${user.role}`);
                    }
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-xl flex items-center gap-3 text-slate-800 bg-blue-50/70 mb-2"
                >
                  <div className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center">
                    <UserIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-500 uppercase font-semibold">
                      Welcome
                    </span>
                    <span className="block text-sm font-bold">{user.name}</span>
                  </div>
                </button>

                {user.role === 'customer' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => openCustomerTab('dashboard')}
                      className="flex items-center gap-2.5 w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Home className="h-4 w-4" />
                      Home / Book a Ride
                    </button>
                    <button
                      type="button"
                      onClick={() => openCustomerTab('bookings')}
                      className="flex items-center gap-2.5 w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <Calendar className="h-4 w-4" />
                      My Bookings
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      if (user.role === 'admin') {
                        localStorage.setItem('adminMainTab', 'Bookings');
                      }
                      navigate(`/dashboard/${user.role}`);
                    }}
                    className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-700"
                  >
                    Dashboard
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => goToHomeSection('routes-section')}
                  className="flex items-center gap-2.5 w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-blue-50"
                >
                  <Tag className="h-4 w-4" />
                  Offers
                </button>
                <button
                  type="button"
                  onClick={() => goToHomeSection('contact-footer')}
                  className="flex items-center gap-2.5 w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-blue-50"
                >
                  <Phone className="h-4 w-4" />
                  Contact
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-2 flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600"
                >
                  <LogOut className="h-4 w-4" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-blue-50"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 text-center"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
