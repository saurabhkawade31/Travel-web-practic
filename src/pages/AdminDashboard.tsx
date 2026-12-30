import { logger } from '../lib/logger';
import React, { useState, useEffect } from 'react';
import ProfileSection from '../components/ProfileSection';
import { api, socket } from '../lib/api';
import { validateEmail, validateName, validatePhone, validateVehicleNumber, parseRideDate, safeFormatDate } from '../lib/validation';
import { openWhatsAppBookingNotification } from '../lib/whatsapp';
import { getDefaultPricingRules, inferSeatingCapacity, VehiclePricingRules } from '../lib/vehicleRates';
import { format } from 'date-fns';
import {
  Download,
  TrendingUp,
  RefreshCw,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Car,
  List,
  DollarSign,
  User,
  Home,
  Calendar,
  Bell,
  Menu,
  X,
  LogOut,
  Plane,
  CheckCircle,
  Clock,
  XCircle,
  Hourglass,
  MapPin,
  Eye,
  Phone,
  Mail,
  Search,
  MessageCircle,
  SlidersHorizontal,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'motion/react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState<any[]>([]);
  const [revenueData, setRevenueData] = useState<any[]>([]);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedBookingId, setExpandedBookingId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [viewBooking, setViewBooking] = useState<any | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [searchParams, setSearchParams] = useSearchParams();
  const mainTabParam = searchParams.get('tab') as 'Bookings' | 'Fleet' | 'Revenue' | 'Profile' | null;
  const mainTab = mainTabParam || 'Bookings';

  const setMainTab = (tab: 'Bookings' | 'Fleet' | 'Revenue' | 'Profile') => {
    setSearchParams({ tab });
    localStorage.setItem('adminMainTab', tab);
  };
  
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem('adminActiveTab') || 'All';
  });
  
  const [selectedRevenueYear, setSelectedRevenueYear] = useState<number>(() => {
    const saved = localStorage.getItem('adminRevenueYear');
    return saved ? parseInt(saved) : new Date().getFullYear();
  });
  const [selectedRevenueMonth, setSelectedRevenueMonth] = useState<number | 'All'>(() => {
    const saved = localStorage.getItem('adminRevenueMonth');
    return saved === 'All' ? 'All' : (saved ? parseInt(saved) : 'All');
  });

  // Assignment Modal State
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<{driverId: string, vehicleId: string}[]>([{driverId: '', vehicleId: ''}]);
  const [assigning, setAssigning] = useState(false);
  const setAssignError = (msg: string) => { if (msg) toast.error(msg); };
  const [addingDriver, setAddingDriver] = useState(false);
  const [addingVehicle, setAddingVehicle] = useState(false);
  const [deletingDriverId, setDeletingDriverId] = useState<string | null>(null);
  const [deletingVehicleId, setDeletingVehicleId] = useState<string | null>(null);
  const [confirmDeleteDriverId, setConfirmDeleteDriverId] = useState<string | null>(null);
  const [confirmDeleteVehicleId, setConfirmDeleteVehicleId] = useState<string | null>(null);
  const [rateModalVehicle, setRateModalVehicle] = useState<any | null>(null);
  const [rateForm, setRateForm] = useState<VehiclePricingRules>(getDefaultPricingRules());
  const [rateCapacityForm, setRateCapacityForm] = useState<number>(4);
  const [applyRatesToAllModel, setApplyRatesToAllModel] = useState(true);
  const [savingRates, setSavingRates] = useState(false);
  const [showAllVehiclesInAssign, setShowAllVehiclesInAssign] = useState(false);

  const openVehicleRateModal = (vehicle: any) => {
    setRateModalVehicle(vehicle);
    setRateForm(vehicle.pricingRules || getDefaultPricingRules(vehicle.name));
    setRateCapacityForm(inferSeatingCapacity(vehicle.name, vehicle.seatingCapacity));
    setApplyRatesToAllModel(true);
  };

  useEffect(() => {
    const handleStorageChange = () => {
      const tab = localStorage.getItem('adminMainTab') as 'Bookings' | 'Fleet' | 'Revenue' | 'Profile';
      if (tab && !mainTabParam) setMainTab(tab);
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [mainTabParam, setSearchParams]);

  useEffect(() => {
    localStorage.setItem('adminActiveTab', activeTab);
  }, [activeTab]);

  useEffect(() => {
    localStorage.setItem('adminRevenueYear', selectedRevenueYear.toString());
  }, [selectedRevenueYear]);

  useEffect(() => {
    localStorage.setItem('adminRevenueMonth', selectedRevenueMonth.toString());
  }, [selectedRevenueMonth]);

  useEffect(() => {
    fetchBookings();
    fetchRevenue();
    fetchFleetData();

    socket.on('booking:updated', (updatedBooking) => {
      setBookings(prev => prev.map(b => b.id === updatedBooking.id ? {...b, ...updatedBooking} : b));
      fetchFleetData(); // Refresh fleet data to update availability
    });

    socket.on('booking:created', (newBooking) => {
      setBookings(prev => [...prev, newBooking]);
    });

    socket.on('revenue:updated', () => {
      fetchRevenue(true);
    });

    return () => {
      socket.off('booking:updated');
      socket.off('booking:created');
      socket.off('revenue:updated');
    };
  }, []);

  const fetchFleetData = async (forceRefresh: boolean = false) => {
    try {
      const [vData, dData] = await Promise.all([
        api.getVehicles(forceRefresh),
        api.getDrivers(forceRefresh)
      ]);
      setVehicles(vData);
      setDrivers(dData);
    } catch (error) {
      logger.error('Failed to fetch fleet data:', error);
    }
  };

  const fetchBookings = async (forceRefresh: boolean = false) => {
    try {
      const data = await api.getBookings(undefined, true, forceRefresh);
      setBookings(data);
    } catch (error) {
      logger.error('Failed to fetch bookings:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRevenue = async (forceRefresh: boolean = false) => {
    try {
      const data = await api.getRevenueLogs(forceRefresh);
      // Format data for chart
      const formattedData = data.map((item: any) => {
        const monthIndex = new Date(`${item.month} 1, 2000`).getMonth();
        return {
          name: `${item.month} ${item.year}`,
          amount: item.amount,
          year: parseInt(item.year) || new Date().getFullYear(),
          monthIndex: isNaN(monthIndex) ? -1 : monthIndex
        };
      });
      setRevenueData(formattedData);
    } catch (error) {
      logger.error('Failed to fetch revenue:', error);
    }
  };

  const handleGlobalRefresh = async () => {
    setLoading(true);
    await Promise.all([
      fetchBookings(true),
      fetchRevenue(true),
      fetchFleetData(true)
    ]);
    setLoading(false);
  };

  const handleDownloadReport = () => {
    api.downloadMonthlyReport();
  };

  const handleUpdateStatus = async (id: string, field: 'rideStatus' | 'paymentStatus' | 'refundStatus' | 'refundAmount', value: string) => {
    console.log(`handleUpdateStatus called with id: ${id}, field: ${field}, value: ${value}`);
    
    const booking = bookings.find(b => b.id === id);
    let payload: any = { [field]: value, isAdmin: true };

    if (field === 'rideStatus' && value === 'Cancelled' && booking) {
      const rideDate = parseRideDate(booking.rideDate);
      const now = new Date();
      const diffInHours = (rideDate.getTime() - now.getTime()) / (1000 * 60 * 60);
      const fareAmount = parseFloat(booking.fareAmount || '0');
      const days = typeof booking.numberOfDays === 'number' ? booking.numberOfDays : (parseInt(booking.numberOfDays as string) || 1);
      const isMultiDay = days > 1;

      let refundAmount = 0;
      if (diffInHours >= 24 && diffInHours <= 72) {
        const percent = isMultiDay ? 25 : 50;
        refundAmount = (fareAmount * percent) / 100;
      } else if (diffInHours > 72) {
        const percent = isMultiDay ? 50 : 85;
        refundAmount = (fareAmount * percent) / 100;
      }

      if (refundAmount > 0) {
        payload.refundStatus = 'No Refund';
        payload.refundAmount = refundAmount;
        
        // Automatically update to Pending after 10 seconds
        setTimeout(async () => {
          // Optimistic UI for the Pending update
          setBookings(prev => prev.map(b => b.id === id ? { ...b, refundStatus: 'Pending' } : b));
          try {
            await api.updateBooking(id, { refundStatus: 'Pending', isAdmin: true });
          } catch (err) {
            logger.error("Failed to automatically update refund status to Pending:", err);
            // Revert optimistic update
            fetchBookings();
          }
        }, 10000);
      } else {
        payload.refundStatus = 'No Refund';
        payload.refundAmount = 0;
      }
    }

    // Optimistic update
    setBookings(prev => prev.map(b => b.id === id ? { ...b, ...payload } : b));
    
    try {
      await api.updateBooking(id, payload);
      console.log(`Successfully called api.updateBooking for ${field}`);
      if (field === 'rideStatus' && value === 'Confirmed' && booking?.userPhone) {
        toast.success('Booking confirmed! Send confirmation to customer on WhatsApp?', {
          action: {
            label: 'Send WhatsApp',
            onClick: () => openWhatsAppBookingNotification({ ...booking, ...payload }),
          },
        });
      }
    } catch (error) {
      logger.error('Failed to update booking:', error);
      toast.error('Failed to update booking status');
      // Revert optimistic update by fetching bookings again
      fetchBookings();
    }
  };

  const openAssignModal = (booking: any) => {
    setSelectedBookingId(booking.id);
    
    const requestedCars = booking.tripType === 'Wedding' && booking.weddingDetails 
      ? parseInt(booking.weddingDetails.vehiclesRequired) || 1 
      : (booking.tripType === 'Tour' || booking.tripType === 'Car Renting' ? Number(booking.numberOfCars) || 1 : 1);

    let initialAssignments = [];
    if (booking.assignments && booking.assignments.length > 0) {
      initialAssignments = booking.assignments.map((a: any) => ({
        driverId: drivers.find(d => d.email === a.driverEmail)?.id || '',
        vehicleId: a.vehicleId || ''
      }));
    } else if (booking.assignedDriverEmail || booking.assignedVehicleId) {
      initialAssignments = [{
        driverId: drivers.find(d => d.email === booking.assignedDriverEmail)?.id || '',
        vehicleId: booking.assignedVehicleId || ''
      }];
    }

    while (initialAssignments.length < requestedCars) {
      initialAssignments.push({ driverId: '', vehicleId: '' });
    }
    if (initialAssignments.length > requestedCars) {
      initialAssignments = initialAssignments.slice(0, requestedCars);
    }

    setAssignments(initialAssignments);
    setShowAllVehiclesInAssign(false);
    setIsAssignModalOpen(true);
  };

  const handleAssignDriver = async () => {
    if (!selectedBookingId) return;
    
    const booking = bookings.find(b => b.id === selectedBookingId);
    const isCarRenting = booking?.tripType === 'Car Renting';
    
    // Validate that all assignments have at least a driver or a vehicle
    const isValid = assignments.every(a => a.driverId || a.vehicleId);
    if (!isValid) {
      setAssignError('Please select at least a driver or a vehicle for all required assignments.');
      return;
    }
    
    setAssigning(true);
    
    try {
      await api.assignDriver(selectedBookingId, assignments[0].driverId, assignments[0].vehicleId, assignments);
      setIsAssignModalOpen(false);
      // Data will be updated via socket
    } catch (error: any) {
      setAssignError(error.message || 'Failed to assign driver');
    } finally {
      setAssigning(false);
    }
  };

  // Calculate stats
  const totalRides = bookings.length;
  const completedRides = bookings.filter(b => b.rideStatus === 'Completed').length;
  const pendingRides = bookings.filter(b => b.rideStatus === 'Pending').length;
  const confirmedRides = bookings.filter(b => b.rideStatus === 'Confirmed').length;
  const ongoingRides = bookings.filter(b => b.rideStatus === 'Ongoing').length;
  const cancelledRides = bookings.filter(b => b.rideStatus === 'Cancelled').length;
  const totalRevenue = bookings.filter(b => b.paymentStatus === 'Paid').reduce((sum, b) => {
    const fare = parseFloat(b.fareAmount || '0');
    const refund = b.refundStatus === 'Processed' ? parseFloat(b.refundAmount?.toString() || '0') : 0;
    return sum + fare - refund;
  }, 0);

  const getStatusColor = (status: string, refundStatus?: string) => {
    if (status === 'Cancelled' && refundStatus === 'Processed') {
      return 'bg-purple-100 text-purple-800';
    }
    switch (status) {
      case 'Pending': return 'bg-yellow-100 text-yellow-800';
      case 'Confirmed': return 'bg-indigo-100 text-indigo-800';
      case 'Assigned': return 'bg-purple-100 text-purple-800';
      case 'Ongoing': return 'bg-blue-100 text-blue-800';
      case 'Completed': return 'bg-green-100 text-green-800';
      case 'Cancelled': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPaymentColor = (status: string) => {
    return status === 'Paid' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800';
  };

  const statusFilteredBookings = activeTab === 'All'
    ? bookings
    : bookings.filter(b => b.rideStatus === activeTab);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredBookings = normalizedQuery
    ? statusFilteredBookings.filter((b) => {
        const destStr = Array.isArray(b.destinations) ? b.destinations.join(' ') : (b.destinations || '');
        const haystack = [
          b.id,
          b.userName,
          b.userPhone,
          b.fromLocation,
          b.toLocation,
          destStr,
          b.suggestedVehicle,
          b.tripType,
          b.rideStatus,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      })
    : statusFilteredBookings;

  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(filteredBookings.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBookings = filteredBookings.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleTabSelect = (tab: string) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const sidebarItems = [
    { id: 'Dashboard', label: 'Dashboard', icon: Home, active: mainTab === 'Bookings' && activeTab === 'All' },
    { id: 'Bookings', label: 'Bookings', icon: Calendar, active: mainTab === 'Bookings' && activeTab !== 'All' },
    { id: 'Fleet', label: 'Fleet Management', icon: Car, active: mainTab === 'Fleet' },
    { id: 'Revenue', label: 'Revenue', icon: TrendingUp, active: mainTab === 'Revenue' },
    { id: 'Profile', label: 'Profile', icon: User, active: mainTab === 'Profile' },
  ];

  const statCards = [
    { label: 'Total', value: totalRides, filter: 'All', icon: Car, iconBg: 'bg-blue-100 text-blue-600', valueColor: 'text-blue-900', waveColor: 'text-blue-500/15' },
    { label: 'Completed', value: completedRides, filter: 'Completed', icon: CheckCircle, iconBg: 'bg-emerald-100 text-emerald-600', valueColor: 'text-emerald-700', waveColor: 'text-emerald-500/15' },
    { label: 'Ongoing', value: ongoingRides, filter: 'Ongoing', icon: Clock, iconBg: 'bg-amber-100 text-amber-600', valueColor: 'text-amber-700', waveColor: 'text-amber-500/15' },
    { label: 'Cancelled', value: cancelledRides, filter: 'Cancelled', icon: XCircle, iconBg: 'bg-red-100 text-red-600', valueColor: 'text-red-700', waveColor: 'text-red-500/15' },
    { label: 'Pending', value: pendingRides, filter: 'Pending', icon: Hourglass, iconBg: 'bg-indigo-100 text-indigo-600', valueColor: 'text-indigo-700', waveColor: 'text-indigo-500/15' },
    { label: 'Confirmed', value: confirmedRides, filter: 'Confirmed', icon: CheckCircle, iconBg: 'bg-teal-100 text-teal-600', valueColor: 'text-teal-700', waveColor: 'text-teal-500/15' },
  ];

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="min-h-screen flex bg-[#EFF6FF] text-slate-900 relative overflow-x-hidden"
      >
        {/* Left Navy/Blue Sidebar (Desktop) */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-gradient-to-b from-[#0C2157] via-[#133380] to-[#0A1A44] text-white relative z-30 shadow-2xl shadow-blue-950/30">
          <div className="px-6 pt-7 pb-6 flex items-center gap-3 border-b border-white/10">
            <div className="w-11 h-11 rounded-full bg-white/15 border border-white/25 flex items-center justify-center shadow-inner">
              <Plane className="w-5 h-5 text-sky-300 -rotate-12" />
            </div>
            <div className="leading-tight">
              <span className="block text-xl font-extrabold tracking-tight text-white">YuvRaj</span>
              <span className="block text-[11px] text-blue-200/80 font-medium">Tour &amp; Travelers</span>
            </div>
          </div>

          <nav className="flex-1 px-4 py-6 space-y-1.5">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'Dashboard') {
                      setMainTab('Bookings');
                      handleTabSelect('All');
                    } else if (item.id === 'Bookings') {
                      setMainTab('Bookings');
                    } else {
                      setMainTab(item.id as 'Fleet' | 'Revenue' | 'Profile');
                    }
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all cursor-pointer ${
                    item.active
                      ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg shadow-blue-950/40'
                      : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-white/10 space-y-4">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold text-blue-100/80 hover:bg-red-500/20 hover:text-white transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
            <div className="px-3 pt-2 pb-1 text-center opacity-80">
              <p className="text-xs italic font-semibold text-sky-200">Travel More...</p>
              <p className="text-[11px] italic text-blue-200/80">Explore More...</p>
            </div>
          </div>
        </aside>

        {/* Mobile Slide-over Sidebar Drawer */}
        <AnimatePresence>
          {isSidebarOpen && (
            <div className="lg:hidden fixed inset-0 z-50 flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsSidebarOpen(false)}
                className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm"
              />
              <motion.aside
                initial={{ x: -260 }}
                animate={{ x: 0 }}
                exit={{ x: -260 }}
                transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                className="relative z-10 w-64 flex flex-col bg-gradient-to-b from-[#0C2157] via-[#133380] to-[#0A1A44] text-white h-full shadow-2xl"
              >
                <div className="px-5 pt-6 pb-5 flex items-center justify-between border-b border-white/10">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center">
                      <Plane className="w-5 h-5 text-sky-300 -rotate-12" />
                    </div>
                    <div className="leading-tight">
                      <span className="block text-lg font-extrabold">YuvRaj</span>
                      <span className="block text-[10px] text-blue-200/80">Tour &amp; Travelers</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSidebarOpen(false)}
                    className="p-1.5 rounded-lg hover:bg-white/10 text-blue-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <nav className="flex-1 px-4 py-5 space-y-1.5">
                  {sidebarItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setIsSidebarOpen(false);
                          if (item.id === 'Dashboard') {
                            setMainTab('Bookings');
                            handleTabSelect('All');
                          } else if (item.id === 'Bookings') {
                            setMainTab('Bookings');
                          } else {
                            setMainTab(item.id as 'Fleet' | 'Revenue' | 'Profile');
                          }
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                          item.active
                            ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg'
                            : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                <div className="p-4 border-t border-white/10">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold text-blue-100 hover:bg-red-500/20"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                  </button>
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 relative">
          {/* Top White Bar */}
          <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-blue-100/80 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-3 flex-1 max-w-md">
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                    if (mainTab !== 'Bookings') setMainTab('Bookings');
                  }}
                  placeholder="Search Trips, Places, Customers..."
                  className="w-full bg-slate-100/80 border border-slate-200/70 rounded-full py-2 pl-10 pr-4 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/25 focus:border-blue-400 transition-all"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => {
                  setMainTab('Bookings');
                  handleTabSelect('Pending');
                }}
                title={`${pendingRides} Pending Ride(s)`}
                className="relative p-2 rounded-xl text-slate-600 hover:bg-blue-50 hover:text-blue-600 transition-colors cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {pendingRides > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                    {pendingRides}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMainTab('Profile')}
                className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl hover:bg-blue-50/80 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center text-xs font-bold shadow-sm">
                  {(user?.name || 'SA').split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                </div>
                <span className="hidden sm:inline text-sm font-bold text-slate-800">
                  {user?.name || 'System Admin'}
                </span>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </header>

          <div className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-24 relative z-10 max-w-[1380px] w-full mx-auto">
            {/* Greeting + Action Buttons */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Welcome, {user?.name || 'System Admin'}
                </h1>
                <p className="text-sm text-slate-500 mt-0.5 font-medium">
                  Here&apos;s what&apos;s happening with your service today.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 w-full md:w-auto">
                <button
                  onClick={handleGlobalRefresh}
                  className="flex-1 md:flex-none inline-flex items-center justify-center px-4 py-2.5 border border-slate-200 rounded-xl shadow-sm text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 focus:outline-none transition-all whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin text-blue-600' : 'text-slate-400'}`} aria-hidden="true" />
                  Refresh Data
                </button>
                <button
                  onClick={handleDownloadReport}
                  className="flex-1 md:flex-none inline-flex items-center justify-center px-5 py-2.5 rounded-xl shadow-md shadow-blue-600/25 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:outline-none transition-all whitespace-nowrap cursor-pointer"
                >
                  <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                  Download Monthly Report
                </button>
              </div>
            </div>

            {mainTab === 'Bookings' && (
              <>
                {/* 6 Colorful Stat Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
                  {statCards.map((card) => {
                    const Icon = card.icon;
                    const isCardActive = activeTab === card.filter;
                    return (
                      <button
                        key={card.label}
                        type="button"
                        onClick={() => handleTabSelect(card.filter)}
                        className={`relative overflow-hidden text-left bg-white rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer shadow-sm hover:shadow-md ${
                          isCardActive ? 'border-blue-400 ring-2 ring-blue-500/20' : 'border-slate-100'
                        }`}
                      >
                        <div className={`w-9 h-9 rounded-full ${card.iconBg} flex items-center justify-center mb-3`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <p className="text-xs font-semibold text-slate-500">{card.label}</p>
                        <p className={`text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5 ${card.valueColor}`}>
                          {card.value}
                        </p>
                        <svg
                          viewBox="0 0 200 40"
                          preserveAspectRatio="none"
                          className={`absolute inset-x-0 bottom-0 w-full h-5 pointer-events-none ${card.waveColor}`}
                        >
                          <path fill="currentColor" d="M0,25 C50,5 120,38 200,14 L200,40 L0,40 Z" />
                        </svg>
                      </button>
                    );
                  })}
                </div>

                {/* All Bookings Card */}
                <div className="bg-white/95 backdrop-blur-xl shadow-xl shadow-blue-950/5 border border-white rounded-3xl overflow-hidden">
                  <div className="px-5 py-4 sm:px-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <h3 className="text-lg font-extrabold text-slate-900">All Bookings</h3>
                    </div>
                    <span className="text-xs font-semibold text-slate-400">
                      {filteredBookings.length} booking{filteredBookings.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {/* Pill Filter Tabs */}
                  <div className="px-4 sm:px-6 py-3 border-b border-slate-100 bg-slate-50/50 flex gap-2 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]" aria-label="Tabs">
                    {['All', 'Pending', 'Confirmed', 'Assigned', 'Ongoing', 'Completed', 'Cancelled'].map((tab) => {
                      const count = tab === 'All' ? bookings.length : bookings.filter(b => b.rideStatus === tab).length;
                      const isSelected = activeTab === tab;
                      return (
                        <button
                          key={tab}
                          onClick={() => handleTabSelect(tab)}
                          className={`whitespace-nowrap px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                            isSelected
                              ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-sm'
                              : 'bg-white text-slate-600 border border-slate-200/70 hover:bg-slate-50'
                          }`}
                        >
                          <span>{tab} Rides</span>
                          <span className={`py-0.5 px-2 rounded-full text-[11px] font-bold ${
                            isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                          }`}>
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="bg-slate-50/40 md:bg-white">
              {loading ? (
                <div className="p-6 space-y-4">
                  {[1, 2, 3].map(i => (
                    <div key={i} className="animate-pulse flex items-center justify-between p-4 bg-gray-50 rounded-xl">
                      <div className="space-y-3 w-1/3">
                        <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                      </div>
                      <div className="h-8 bg-gray-200 rounded w-24"></div>
                    </div>
                  ))}
                </div>
              ) : filteredBookings.length === 0 ? (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  className="p-12 text-center"
                >
                  <motion.div 
                    animate={{ y: [0, -10, 0] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className="w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4"
                  >
                    <Car className="w-10 h-10 text-indigo-400" />
                  </motion.div>
                  <h3 className="text-lg font-medium text-gray-900 mb-1">No bookings found</h3>
                  <p className="text-gray-500 text-sm">There are currently no {activeTab !== 'All' ? activeTab.toLowerCase() : ''} bookings to show.</p>
                </motion.div>
              ) : (
                <>
                  {/* Mobile View (Cards) */}
                  <div className="block lg:hidden divide-y divide-gray-200">
                    {paginatedBookings.map((booking) => (
                      <div key={booking.id} className="bg-white p-4 space-y-3">
                        <div 
                          className="flex justify-between items-start cursor-pointer" 
                          onClick={() => setExpandedBookingId(expandedBookingId === booking.id ? null : booking.id)}
                        >
                          <div>
                            <div className="text-sm font-semibold text-slate-900">{booking.userName}</div>
                            <div className="text-xs text-slate-500 mt-1">
                              {booking.tripType === 'Car Renting'
                                ? `Car Rental: ${booking.numberOfDays} days, ${booking.numberOfCars} cars`
                                : booking.tripType === 'Tour' 
                                ? `${booking.fromLocation} \u2192 ${booking.destinations}`
                                : `${booking.fromLocation} \u2192 ${booking.toLocation}`}
                            </div>
                          </div>
                          <div className="flex flex-col items-end">
                            <div className="text-xs text-slate-500 text-right">
                              {safeFormatDate(booking.rideDate, 'MMM d, yyyy')}
                              <br />
                              {safeFormatDate(booking.rideDate, 'h:mm a')}
                            </div>
                            <ChevronDown className={`w-5 h-5 text-slate-400 mt-1 transition-transform ${expandedBookingId === booking.id ? 'transform rotate-180' : ''}`} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${getStatusColor(booking.rideStatus, booking.refundStatus)}`}>
                            {booking.rideStatus}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setViewBooking(booking)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white text-blue-700 border border-blue-200 shadow-sm hover:bg-blue-50 transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </button>
                            {booking.userPhone && (
                              <button
                                type="button"
                                onClick={() => openWhatsAppBookingNotification(booking)}
                                title={`Send WhatsApp update to ${booking.userPhone}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 shadow-sm transition-colors cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Send
                              </button>
                            )}
                            {!['Completed', 'Cancelled'].includes(booking.rideStatus) && (
                              <button
                                type="button"
                                onClick={() => openAssignModal(booking)}
                                className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-sm transition-colors cursor-pointer"
                              >
                                {booking.assignments?.length || booking.assignedDriverEmail || booking.assignedVehicleId ? 'Reassign' : 'Assign'}
                              </button>
                            )}
                          </div>
                        </div>
                        
                        {expandedBookingId === booking.id && (
                          <div className="pt-3 border-t border-gray-100 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div>
                                <label className="block text-xs font-medium text-gray-500 uppercase mb-1">Status</label>
                                <select
                                  value={booking.rideStatus}
                                  onChange={(e) => handleUpdateStatus(booking.id, 'rideStatus', e.target.value)}
                                  className={`block w-full pl-3 pr-10 py-2 text-sm border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 rounded-md ${getStatusColor(booking.rideStatus, booking.refundStatus)}`}
                                  disabled={!['Pending', 'Confirmed'].includes(booking.rideStatus)}
                                >
                                  <option className="bg-white text-gray-900" value="Pending">Pending</option>
                                  <option className="bg-white text-gray-900" value="Confirmed">Confirmed</option>
                                  {!['Pending', 'Confirmed'].includes(booking.rideStatus) && (
                                    <option className="bg-white text-gray-900" value={booking.rideStatus}>
                                      {booking.rideStatus === 'Cancelled' && booking.refundStatus === 'Processed' ? 'Refunded' : booking.rideStatus}
                                    </option>
                                  )}
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs font-medium text-gray-500 uppercase mb-1">Payment</label>
                                <select
                                  value={booking.paymentStatus}
                                  onChange={(e) => handleUpdateStatus(booking.id, 'paymentStatus', e.target.value)}
                                  className={`block w-full pl-3 pr-10 py-2 text-sm border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 rounded-md ${getPaymentColor(booking.paymentStatus)}`}
                                  disabled={booking.rideStatus === 'Completed' && booking.paymentStatus === 'Paid'}
                                >
                                  <option className="bg-white text-gray-900" value="Not Paid">Not Paid</option>
                                  <option className="bg-white text-gray-900" value="Paid">Paid</option>
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4 text-sm">
                              <div>
                                <span className="text-xs text-gray-500 uppercase block">Trip Type</span>
                                <span className="font-medium text-gray-900">{booking.tripType}</span>
                              </div>
                              <div>
                                <span className="text-xs text-gray-500 uppercase block">Vehicle</span>
                                <span className="font-medium text-gray-900 flex items-center gap-1.5">
                                  <Car className="w-4 h-4 text-gray-400" />
                                  {booking.suggestedVehicle} {booking.isAC === 'Yes' ? '(AC)' : ''}
                                </span>
                              </div>
                              <div>
                                <span className="text-xs text-gray-500 uppercase block">Distance</span>
                                <span className="font-medium text-gray-900">{booking.estimatedKM}</span>
                              </div>
                              {booking.tripType !== 'Car Renting' && (
                                <div>
                                  <span className="text-xs text-gray-500 uppercase block">Passengers</span>
                                  <span className="font-medium text-gray-900">{booking.numberOfPeople}</span>
                                </div>
                              )}
                              {booking.tripType === 'Tour' && (
                                <div>
                                  <span className="text-xs text-gray-500 uppercase block">Vehicles</span>
                                  <span className="font-medium text-gray-900">{booking.numberOfCars}</span>
                                </div>
                              )}
                              <div className="col-span-2">
                                <span className="text-xs text-gray-500 uppercase block">Contact</span>
                                <span className="font-medium text-gray-900">{booking.userPhone} | {booking.userEmail}</span>
                              </div>
                              {booking.tripType === 'Wedding' && booking.weddingDetails && (
                                <div className="col-span-2 bg-pink-50 p-3 rounded-md border border-pink-100 mt-2">
                                  <span className="text-xs text-pink-600 uppercase font-bold block mb-2">💍 Wedding Details</span>
                                  <div className="grid grid-cols-2 gap-2 text-sm">
                                    <div><span className="text-gray-500">Location:</span> <span className="font-medium">{booking.weddingDetails.eventLocation}</span></div>
                                    <div><span className="text-gray-500">Vehicles:</span> <span className="font-medium">{booking.weddingDetails.vehiclesRequired}</span></div>
                                    <div className="col-span-2"><span className="text-gray-500">Decoration:</span> <span className="font-medium">{booking.weddingDetails.decorationRequired}</span></div>
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="flex justify-between items-center pt-3 border-t border-gray-100">
                              <div>
                                <span className="text-xs text-gray-500 uppercase block">Fare</span>
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-medium text-gray-900">₹{parseFloat(booking.fareAmount).toFixed(2)}</span>
                                  {booking.isAC === 'Yes' && <span className="text-xs px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded">AC</span>}
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="text-xs text-gray-500 uppercase block mb-1">Driver</span>
                                {booking.assignments && booking.assignments.length > 0 ? (
                                  <div className="flex flex-col items-end space-y-2">
                                    {booking.assignments.map((assignment: any, idx: number) => (
                                      <div key={idx} className="flex flex-col items-end border-b border-gray-100 pb-1 last:border-0 last:pb-0">
                                        {booking.assignments.length > 1 && <span className="text-[10px] text-gray-400 font-medium">Vehicle {idx + 1}</span>}
                                        {assignment.driverDetails ? (
                                          <span className="text-xs font-medium text-gray-900">{assignment.driverDetails.name}</span>
                                        ) : assignment.driverEmail ? (
                                          <span className="text-xs font-medium text-gray-900">{assignment.driverEmail}</span>
                                        ) : null}
                                        {assignment.vehicleDetails ? (
                                          <span className="text-xs text-gray-500">{assignment.vehicleDetails.name} ({assignment.vehicleDetails.number})</span>
                                        ) : assignment.vehicleId ? (
                                          <span className="text-xs text-gray-500">{assignment.vehicleId}</span>
                                        ) : null}
                                      </div>
                                    ))}
                                    {!['Completed', 'Cancelled'].includes(booking.rideStatus) && (
                                      <button
                                        onClick={(e) => { e.stopPropagation(); openAssignModal(booking); }}
                                        className="mt-1 text-xs text-indigo-600 hover:text-indigo-900 font-medium"
                                      >
                                        Change Assignment
                                      </button>
                                    )}
                                  </div>
                                ) : booking.assignedDriverEmail || booking.assignedVehicleId ? (
                                  <div className="flex flex-col items-end space-y-1">
                                    {booking.driverDetails ? (
                                      <span className="text-xs font-medium text-gray-900">{booking.driverDetails.name}</span>
                                    ) : booking.assignedDriverEmail ? (
                                      <span className="text-xs font-medium text-gray-900">{booking.assignedDriverEmail}</span>
                                    ) : null}
                                    {booking.vehicleDetails ? (
                                      <span className="text-xs text-gray-500">{booking.vehicleDetails.name} ({booking.vehicleDetails.number})</span>
                                    ) : booking.assignedVehicleId ? (
                                      <span className="text-xs text-gray-500">{booking.assignedVehicleId}</span>
                                    ) : null}
                                    {!['Completed', 'Cancelled'].includes(booking.rideStatus) && (
                                      <button
                                        onClick={(e) => { e.stopPropagation(); openAssignModal(booking); }}
                                        className="mt-1 text-xs text-indigo-600 hover:text-indigo-900 font-medium"
                                      >
                                        Change Driver
                                      </button>
                                    )}
                                  </div>
                                ) : (
                                  !['Completed', 'Cancelled'].includes(booking.rideStatus) ? (
                                    <button
                                      onClick={(e) => { e.stopPropagation(); openAssignModal(booking); }}
                                      className="inline-flex items-center px-2.5 py-1.5 border border-transparent text-xs font-medium rounded text-indigo-700 bg-indigo-100 hover:bg-indigo-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                                    >
                                      Assign Details
                                    </button>
                                  ) : (
                                    <span className="text-xs font-medium text-gray-400">Unassigned</span>
                                  )
                                )}
                              </div>
                            </div>

                            {booking.rideStatus === 'Cancelled' && (
                              <div className="mt-4 p-3 bg-red-50 rounded-md border border-red-100">
                                <h4 className="text-xs font-bold text-red-800 uppercase mb-2">Refund Details</h4>
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                  <div>
                                    <span className="text-red-600 block text-xs">Status</span>
                                    <select
                                      value={booking.refundStatus || 'No Refund'}
                                      onChange={(e) => handleUpdateStatus(booking.id, 'refundStatus', e.target.value)}
                                      className="mt-1 block w-full pl-3 pr-10 py-1 text-xs border-red-300 focus:outline-none focus:ring-red-500 focus:border-red-500 rounded-md bg-white text-red-900 disabled:opacity-50 disabled:cursor-not-allowed"
                                      disabled={booking.refundStatus === 'Processed'}
                                    >
                                      <option value="No Refund">No Refund</option>
                                      <option value="Pending">Pending</option>
                                      <option value="Processed">Processed</option>
                                    </select>
                                  </div>
                                  <div>
                                    <span className="text-red-600 block text-xs">Amount (₹)</span>
                                    <div className="mt-1 block w-full pl-3 pr-2 py-1 text-xs border border-red-200 rounded-md bg-red-50 text-red-900 font-bold">
                                      {booking.refundAmount !== undefined && booking.refundAmount !== null ? parseFloat(booking.refundAmount.toString()).toFixed(2) : '0.00'}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}

                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Desktop View (Table) */}
                  <div className="hidden lg:block overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                    <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th scope="col" className="px-5 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Customer
                        </th>
                        <th scope="col" className="px-5 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Route
                        </th>
                        <th scope="col" className="px-5 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Date
                        </th>
                        <th scope="col" className="px-5 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th scope="col" className="px-5 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Payment
                        </th>
                        <th scope="col" className="px-5 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {paginatedBookings.map((booking) => (
                        <React.Fragment key={booking.id}>
                        <tr className="hover:bg-blue-50/35 transition-colors">
                          <td className="px-5 py-4 whitespace-nowrap text-sm font-semibold text-slate-900">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold flex-shrink-0">
                                {(booking.userName || 'U').split(' ').map((n: string) => n[0]).join('').substring(0, 2).toUpperCase()}
                              </div>
                              <span className="truncate max-w-[140px]">{booking.userName}</span>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-sm text-slate-600 max-w-[260px]">
                            <div className="flex items-start gap-1.5 font-medium text-slate-800">
                              <MapPin className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                              <span className="line-clamp-2">
                                {booking.tripType === 'Car Renting'
                                  ? `Car Rental: ${booking.numberOfDays} days, ${booking.numberOfCars} cars`
                                  : booking.tripType === 'Tour'
                                  ? `${booking.fromLocation} \u2192 ${Array.isArray(booking.destinations) ? booking.destinations.join(', ') : booking.destinations}`
                                  : `${booking.fromLocation} \u2192 ${booking.toLocation}`}
                              </span>
                            </div>
                            {booking.tripType === 'Tour' && <div className="text-xs text-blue-600 mt-1">{booking.numberOfCars} Vehicle(s)</div>}
                            {booking.tripType === 'Wedding' && booking.weddingDetails && (
                              <div className="text-xs text-pink-600 mt-1">
                                💍 {booking.weddingDetails.vehiclesRequired} Vehicle(s)
                              </div>
                            )}
                            <div className="flex items-center gap-1.5 mt-1 text-xs text-slate-400">
                              <Car className="w-3.5 h-3.5" />
                              {booking.suggestedVehicle || 'Sedan'} {booking.isAC === 'Yes' ? '(AC)' : ''}
                            </div>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-xs text-slate-600">
                            <div className="flex items-center gap-1.5 font-medium text-slate-800">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              <span>{safeFormatDate(booking.rideDate, 'MMM d, yyyy')}</span>
                            </div>
                            <span className="text-slate-400 ml-5">{safeFormatDate(booking.rideDate, 'h:mm a')}</span>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <select
                              value={booking.rideStatus}
                              onChange={(e) => handleUpdateStatus(booking.id, 'rideStatus', e.target.value)}
                              className={`block w-full min-w-[125px] pl-3 pr-8 py-1.5 text-xs font-bold border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 rounded-xl ${getStatusColor(booking.rideStatus, booking.refundStatus)}`}
                              disabled={!['Pending', 'Confirmed'].includes(booking.rideStatus)}
                            >
                              <option className="bg-white text-gray-900" value="Pending">Pending</option>
                              <option className="bg-white text-gray-900" value="Confirmed">Confirmed</option>
                              {!['Pending', 'Confirmed'].includes(booking.rideStatus) && (
                                <option className="bg-white text-gray-900" value={booking.rideStatus}>
                                  {booking.rideStatus === 'Cancelled' && booking.refundStatus === 'Processed' ? 'Refunded' : booking.rideStatus}
                                </option>
                              )}
                            </select>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap">
                            <div className="flex flex-col gap-1">
                              <span className="text-sm font-bold text-slate-900">
                                ₹{parseFloat(booking.fareAmount || '0').toFixed(0)}
                              </span>
                              <select
                                value={booking.paymentStatus}
                                onChange={(e) => handleUpdateStatus(booking.id, 'paymentStatus', e.target.value)}
                                className={`block w-28 pl-2.5 pr-6 py-1 text-[11px] font-bold border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/30 rounded-lg ${getPaymentColor(booking.paymentStatus)}`}
                                disabled={booking.rideStatus === 'Completed' && booking.paymentStatus === 'Paid'}
                              >
                                <option className="bg-white text-gray-900" value="Not Paid">Not Paid</option>
                                <option className="bg-white text-gray-900" value="Paid">Paid</option>
                              </select>
                            </div>
                          </td>
                          <td className="px-5 py-4 whitespace-nowrap text-sm text-slate-500">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setViewBooking(booking)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white text-blue-700 hover:bg-blue-50 border border-blue-200 shadow-sm transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View
                              </button>
                              {booking.userPhone && (
                                <button
                                  type="button"
                                  onClick={() => openWhatsAppBookingNotification(booking)}
                                  title={`Send WhatsApp update to ${booking.userPhone}`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 shadow-sm transition-colors cursor-pointer"
                                >
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  Send
                                </button>
                              )}
                              {!['Completed', 'Cancelled'].includes(booking.rideStatus) && (
                                <button
                                  type="button"
                                  onClick={() => openAssignModal(booking)}
                                  className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-sm transition-colors cursor-pointer"
                                >
                                  {booking.assignments?.length || booking.assignedDriverEmail || booking.assignedVehicleId ? 'Reassign' : 'Assign'}
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {booking.rideStatus === 'Cancelled' && (
                          <tr key={`${booking.id}-refund`} className="bg-red-50">
                            <td colSpan={6} className="px-6 py-3 border-t border-red-100">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-4">
                                  <h4 className="text-xs font-bold text-red-800 uppercase">Refund Details</h4>
                                  <div className="flex items-center gap-2">
                                    <span className="text-red-600 text-xs font-medium">Status:</span>
                                    <select
                                      value={booking.refundStatus || 'No Refund'}
                                      onChange={(e) => handleUpdateStatus(booking.id, 'refundStatus', e.target.value)}
                                      className="block w-32 pl-2 pr-8 py-1 text-xs border-red-300 focus:outline-none focus:ring-red-500 focus:border-red-500 rounded-md bg-white text-red-900 disabled:opacity-50 disabled:cursor-not-allowed"
                                      disabled={booking.refundStatus === 'Processed'}
                                    >
                                      <option value="No Refund">No Refund</option>
                                      <option value="Pending">Pending</option>
                                      <option value="Processed">Processed</option>
                                    </select>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-red-600 text-xs font-medium">Amount (₹):</span>
                                  <div className="block w-24 pl-2 pr-2 py-1 text-xs border border-red-200 rounded-md bg-red-50 text-red-900 font-bold">
                                    {booking.refundAmount !== undefined && booking.refundAmount !== null ? parseFloat(booking.refundAmount.toString()).toFixed(2) : '0.00'}
                                  </div>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>

                  {/* Pagination Footer */}
                  {filteredBookings.length > 0 && (
                    <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
                      <span>
                        Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredBookings.length)} of {filteredBookings.length} bookings
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                          <button
                            key={page}
                            type="button"
                            onClick={() => setCurrentPage(page)}
                            className={`w-7 h-7 rounded-lg font-bold transition-colors cursor-pointer ${
                              page === safePage
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {page}
                          </button>
                        ))}
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
          </>
          )}
          
          {mainTab === 'Fleet' && (
            <div className="bg-white shadow overflow-hidden sm:rounded-lg p-6">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg leading-6 font-medium text-gray-900">Fleet Management</h3>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Drivers Column */}
                <div className="space-y-8">
                  {/* Add Driver Form */}
                  <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
                    <h4 className="text-md font-medium text-gray-900 mb-4">Add New Driver</h4>
                    <form onSubmit={async (e) => {
                      e.preventDefault();
                      if (addingDriver) return;
                      const form = e.currentTarget;
                      const formData = new FormData(form);
                      const name = formData.get('name') as string;
                      const phone = formData.get('phone') as string;
                      const email = formData.get('email') as string;
                      const password = (formData.get('password') as string || '').trim();

                      const nameError = validateName(name);
                      if (nameError) {
                        toast.error(nameError);
                        return;
                      }

                      const phoneError = validatePhone(phone);
                      if (phoneError) {
                        toast.error(phoneError);
                        return;
                      }

                      if (email && email.trim()) {
                        const emailError = validateEmail(email.trim(), false);
                        if (emailError) {
                          toast.error(emailError);
                          return;
                        }
                      }

                      if (password && password.length < 6) {
                        toast.error('Driver password must be at least 6 characters');
                        return;
                      }

                      setAddingDriver(true);
                      try {
                        const created = await api.addDriver({ name, phone, email, password: password || undefined });
                        form.reset();
                        await fetchFleetData();
                        toast.success(`Driver added! Portal login: ${created.email}`);
                      } catch (err: any) {
                        toast.error(`Failed to add driver: ${err.message || 'Unknown error'}`);
                      } finally {
                        setAddingDriver(false);
                      }
                    }} className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Name</label>
                        <input type="text" name="name" required className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Email (Optional)</label>
                        <input type="email" name="email" className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Phone Number</label>
                        <input 
                          type="tel" 
                          name="phone" 
                          required 
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '');
                            if (val.length <= 10) {
                              e.target.value = val;
                            } else {
                              e.target.value = val.slice(0, 10);
                            }
                          }}
                          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" 
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Driver Portal Password (Optional)</label>
                        <input
                          type="password"
                          name="password"
                          minLength={6}
                          placeholder="Default: Driver phone number if blank"
                          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                        />
                      </div>
                      <button type="submit" disabled={addingDriver} className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50">
                        {addingDriver ? 'Adding...' : 'Add Driver'}
                      </button>
                    </form>
                  </div>

                  {/* Current Drivers List */}
                  <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
                    <h4 className="text-md font-medium text-gray-900 mb-4">Current Drivers</h4>
                    <div className="bg-white shadow overflow-hidden sm:rounded-md">
                      <ul className="divide-y divide-gray-200 max-h-64 overflow-y-auto">
                        {drivers.map((driver) => (
                          <li key={driver.id} className="px-4 py-4 sm:px-6">
                            <div className="flex items-center justify-between">
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-indigo-600 truncate">{driver.name}</p>
                                <p className="text-xs text-gray-500 truncate">{driver.email} &middot; {driver.phone}</p>
                              </div>
                              <div className="ml-2 flex-shrink-0 flex items-center space-x-2">
                                <p className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${driver.status === 'Available' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                  {driver.status}
                                </p>
                                {confirmDeleteDriverId === driver.id ? (
                                  <div className="flex items-center space-x-2">
                                    <button
                                      disabled={deletingDriverId === driver.id}
                                      onClick={async () => {
                                        setDeletingDriverId(driver.id);
                                        try {
                                          await api.deleteDriver(driver.id);
                                          setConfirmDeleteDriverId(null);
                                          await fetchFleetData();
                                        } catch (err: any) {
                                          logger.error(err);
                                        } finally {
                                          setDeletingDriverId(null);
                                        }
                                      }}
                                      className="text-white bg-red-600 hover:bg-red-700 px-2 py-1 rounded text-xs font-medium disabled:opacity-50"
                                    >
                                      {deletingDriverId === driver.id ? 'Deleting...' : 'Confirm'}
                                    </button>
                                    <button
                                      disabled={deletingDriverId === driver.id}
                                      onClick={() => setConfirmDeleteDriverId(null)}
                                      className="text-gray-600 hover:text-gray-900 px-2 py-1 rounded border border-gray-300 text-xs font-medium disabled:opacity-50"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => setConfirmDeleteDriverId(driver.id)}
                                    className="text-red-600 hover:text-red-900 text-xs font-medium"
                                  >
                                    Delete
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="mt-2 sm:flex sm:justify-between">
                              <div className="sm:flex">
                                <p className="flex items-center text-sm text-gray-500">
                                  {driver.phone}
                                </p>
                              </div>
                            </div>
                          </li>
                        ))}
                        {drivers.length === 0 && (
                          <li className="px-4 py-4 sm:px-6 text-sm text-gray-500 text-center">No drivers found</li>
                        )}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Vehicles Column */}
                <div className="space-y-8">
                  {/* Add Vehicle Form */}
                  <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
                    <h4 className="text-md font-medium text-gray-900 mb-4">Add New Vehicle</h4>
                    <form onSubmit={async (e) => {
                      e.preventDefault();
                      if (addingVehicle) return;
                      const form = e.currentTarget;
                      const formData = new FormData(form);
                      const name = formData.get('name') as string;
                      const number = formData.get('number') as string;
                      const capRaw = formData.get('seatingCapacity') as string;

                      const nameError = validateName(name);
                      if (nameError) {
                        toast.error(nameError);
                        return;
                      }

                      const numberError = validateVehicleNumber(number);
                      if (numberError) {
                        toast.error(numberError);
                        return;
                      }

                      setAddingVehicle(true);
                      try {
                        await api.addVehicle({
                          name,
                          number,
                          seatingCapacity: capRaw ? parseInt(capRaw, 10) : undefined,
                        });
                        form.reset();
                        await fetchFleetData();
                        toast.success('Vehicle added successfully!');
                      } catch (err: any) {
                        toast.error(`Failed to add vehicle: ${err.message || 'Unknown error'}`);
                      } finally {
                        setAddingVehicle(false);
                      }
                    }} className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Vehicle Name/Model</label>
                        <input type="text" name="name" required placeholder="e.g. Swift Dzire, Ertiga, Crysta" className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Vehicle Number</label>
                          <input type="text" name="number" required placeholder="e.g. MH20HH3002" className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700">Seating Capacity</label>
                          <input type="number" name="seatingCapacity" min="1" max="60" placeholder="Auto (e.g. 4, 7, 18)" className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                        </div>
                      </div>
                      <button type="submit" disabled={addingVehicle} className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50">
                        {addingVehicle ? 'Adding...' : 'Add Vehicle'}
                      </button>
                    </form>
                  </div>

                  {/* Current Vehicles List */}
                  <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
                    <h4 className="text-md font-medium text-gray-900 mb-4">Current Vehicles</h4>
                    <div className="bg-white shadow overflow-hidden sm:rounded-md">
                      <ul className="divide-y divide-gray-200 max-h-80 overflow-y-auto">
                        {vehicles.map((vehicle) => {
                          const rules: VehiclePricingRules = vehicle.pricingRules || getDefaultPricingRules(vehicle.name);
                          return (
                          <li
                            key={vehicle.vehicleId}
                            onClick={() => openVehicleRateModal(vehicle)}
                            className="px-4 py-4 sm:px-6 cursor-pointer hover:bg-blue-50/60 transition-colors"
                            title="Click to configure per-km / tour / daily rates"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-indigo-600 truncate flex items-center gap-1.5">
                                {vehicle.name}
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-600 border border-indigo-200">
                                  <SlidersHorizontal className="w-2.5 h-2.5" /> Rates
                                </span>
                              </p>
                              <div className="ml-2 flex-shrink-0 flex items-center">
                                <p className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${vehicle.status === 'Available' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                                  {vehicle.status}
                                </p>
                                {confirmDeleteVehicleId === vehicle.vehicleId ? (
                                  <div className="flex items-center space-x-2 ml-2" onClick={(e) => e.stopPropagation()}>
                                    <button
                                      disabled={deletingVehicleId === vehicle.vehicleId}
                                      onClick={async () => {
                                        setDeletingVehicleId(vehicle.vehicleId);
                                        try {
                                          await api.deleteVehicle(vehicle.vehicleId);
                                          setConfirmDeleteVehicleId(null);
                                          await fetchFleetData();
                                        } catch (err: any) {
                                          logger.error(err);
                                        } finally {
                                          setDeletingVehicleId(null);
                                        }
                                      }}
                                      className="text-white bg-red-600 hover:bg-red-700 px-2 py-1 rounded text-xs font-medium disabled:opacity-50"
                                    >
                                      {deletingVehicleId === vehicle.vehicleId ? 'Deleting...' : 'Confirm'}
                                    </button>
                                    <button
                                      disabled={deletingVehicleId === vehicle.vehicleId}
                                      onClick={() => setConfirmDeleteVehicleId(null)}
                                      className="text-gray-600 hover:text-gray-900 px-2 py-1 rounded border border-gray-300 text-xs font-medium disabled:opacity-50"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setConfirmDeleteVehicleId(vehicle.vehicleId);
                                    }}
                                    className="ml-2 text-red-600 hover:text-red-900 text-xs font-medium"
                                  >
                                    Delete
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm text-gray-500">
                                {vehicle.number} · <span className="font-semibold text-slate-700">{inferSeatingCapacity(vehicle.name, vehicle.seatingCapacity)} Seats</span>
                              </p>
                              <p className="text-[11px] font-medium text-slate-500">
                                1-Way ₹{rules.oneWayPerKm}/km · Round ₹{rules.roundTripPerKm}/km · Tour ₹{rules.tourPerKm}/km · Rent ₹{rules.carRentPerDay}/day
                              </p>
                            </div>
                          </li>
                          );
                        })}
                        {vehicles.length === 0 && (
                          <li className="px-4 py-4 sm:px-6 text-sm text-gray-500 text-center">No vehicles found</li>
                        )}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {mainTab === 'Revenue' && (
            <div className="space-y-6">
              {/* Year & Month Selector */}
              <div className="flex flex-col sm:flex-row justify-end mb-4 space-y-4 sm:space-y-0 sm:space-x-4">
                <div className="flex items-center space-x-2 w-full sm:w-auto">
                  <label htmlFor="revenue-month" className="text-sm font-medium text-gray-700 whitespace-nowrap min-w-[90px]">Select Month:</label>
                  <select
                    id="revenue-month"
                    value={selectedRevenueMonth}
                    onChange={(e) => setSelectedRevenueMonth(e.target.value === 'All' ? 'All' : parseInt(e.target.value))}
                    className="block w-full sm:w-36 pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md bg-white text-gray-900"
                  >
                    <option value="All">All Months</option>
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i} value={i}>
                        {new Date(2000, i).toLocaleString('default', { month: 'long' })}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center space-x-2 w-full sm:w-auto">
                  <label htmlFor="revenue-year" className="text-sm font-medium text-gray-700 whitespace-nowrap min-w-[90px]">Select Year:</label>
                  <select
                    id="revenue-year"
                    value={selectedRevenueYear}
                    onChange={(e) => setSelectedRevenueYear(parseInt(e.target.value))}
                    className="block w-full sm:w-32 pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md bg-white text-gray-900"
                  >
                    {Array.from(
                      { length: Math.max(1, new Date().getFullYear() - 2026 + 1) },
                      (_, i) => 2026 + i
                    ).map(year => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </div>
              </div>

              {(() => {
                const filteredRevenueData = revenueData.filter(item => {
                  if (item.year !== selectedRevenueYear) return false;
                  if (selectedRevenueMonth !== 'All' && item.monthIndex !== selectedRevenueMonth) return false;
                  return true;
                });
                
                const totalRevenue = filteredRevenueData.reduce((sum, item) => sum + item.amount, 0);
                const thisMonthRevenue = filteredRevenueData.length > 0 ? filteredRevenueData[filteredRevenueData.length - 1].amount : 0;
                const avgMonthlyRevenue = filteredRevenueData.length > 0 ? Math.round(totalRevenue / filteredRevenueData.length) : 0;
                
                const filteredBookings = bookings
                  .filter(b => {
                    if (b.paymentStatus !== 'Paid') return false;
                    const date = new Date(b.timestamp);
                    if (date.getFullYear() !== selectedRevenueYear) return false;
                    if (selectedRevenueMonth !== 'All' && date.getMonth() !== selectedRevenueMonth) return false;
                    return true;
                  })
                  .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

                const monthName = selectedRevenueMonth !== 'All' 
                  ? new Date(2000, selectedRevenueMonth as number).toLocaleString('default', { month: 'long' })
                  : '';
                const periodLabel = selectedRevenueMonth === 'All' ? `${selectedRevenueYear}` : `${monthName} ${selectedRevenueYear}`;

                return (
                  <>
                    {/* Revenue Stats */}
                    <div className="grid grid-cols-1 gap-4 sm:gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="bg-white overflow-hidden shadow rounded-lg">
                        <div className="px-4 py-5 sm:p-6">
                          <dt className="text-sm font-medium text-gray-500 truncate">Total Revenue ({periodLabel})</dt>
                          <dd className="mt-1 text-2xl sm:text-3xl font-semibold text-gray-900">
                            ₹{totalRevenue.toLocaleString()}
                          </dd>
                        </div>
                      </div>
                      <div className="bg-white overflow-hidden shadow rounded-lg">
                        <div className="px-4 py-5 sm:p-6">
                          <dt className="text-sm font-medium text-gray-500 truncate">{selectedRevenueMonth === 'All' ? 'This Month' : 'Selected Month'}</dt>
                          <dd className="mt-1 text-2xl sm:text-3xl font-semibold text-green-600">
                            ₹{thisMonthRevenue.toLocaleString()}
                          </dd>
                        </div>
                      </div>
                      <div className="bg-white overflow-hidden shadow rounded-lg">
                        <div className="px-4 py-5 sm:p-6">
                          <dt className="text-sm font-medium text-gray-500 truncate">Average Monthly ({selectedRevenueYear})</dt>
                          <dd className="mt-1 text-2xl sm:text-3xl font-semibold text-indigo-600">
                            ₹{avgMonthlyRevenue.toLocaleString()}
                          </dd>
                        </div>
                      </div>
                    </div>

                    {/* Recent Transactions */}
                    <div className="bg-white shadow overflow-hidden sm:rounded-lg mt-6">
                      <div className="px-4 py-5 sm:px-6">
                        <h3 className="text-lg leading-6 font-medium text-gray-900">Transactions ({periodLabel})</h3>
                      </div>
                      <div className="border-t border-gray-200">
                        <ul className="divide-y divide-gray-200 max-h-96 overflow-y-auto overflow-x-hidden">
                          {filteredBookings.slice(0, 10).map((booking) => (
                            <li key={booking.id} className="px-4 py-4 sm:px-6 hover:bg-gray-50 transition-colors">
                              <div className="flex items-center justify-between">
                                <div className="flex flex-col min-w-0 flex-1 mr-4">
                                  <p className="text-sm font-medium text-gray-900 truncate">
                                    {booking.userName}
                                  </p>
                                  <p className="text-xs text-indigo-600 truncate mt-0.5">
                                    Booking #{booking.id}
                                  </p>
                                  <p className="text-xs text-gray-500 mt-1">
                                    {format(new Date(booking.timestamp), 'MMM d, yyyy h:mm a')}
                                  </p>
                                </div>
                                <div className="flex flex-col items-end">
                                  <p className="text-sm font-semibold text-gray-900">
                                    ₹{booking.refundStatus === 'Processed' && booking.refundAmount
                                      ? (parseFloat(booking.fareAmount || '0') - parseFloat(booking.refundAmount.toString())).toLocaleString()
                                      : booking.fareAmount ? booking.fareAmount.toLocaleString() : '0'}
                                  </p>
                                  {booking.refundStatus === 'Processed' && booking.refundAmount ? (
                                    <p className="text-xs text-purple-600 font-medium mt-1 bg-purple-100 px-2 py-0.5 rounded-full">
                                      Refunded (₹{parseFloat(booking.refundAmount.toString()).toLocaleString()})
                                    </p>
                                  ) : (
                                    <p className="text-xs text-green-600 font-medium mt-1 bg-green-100 px-2 py-0.5 rounded-full">
                                      Paid
                                    </p>
                                  )}
                                </div>
                              </div>
                            </li>
                          ))}
                          {filteredBookings.length === 0 && (
                            <li className="px-4 py-6 text-center text-gray-500 text-sm">
                              No transactions found for {periodLabel}
                            </li>
                          )}
                        </ul>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {mainTab === 'Profile' && (
            <ProfileSection />
          )}
        </div>

        {/* Bottom Landmarks Watermark & "Travel Beyond Limits..." */}
        <div className="pointer-events-none hidden sm:flex items-end justify-between px-8 pb-4 pt-2 mt-auto relative z-0 opacity-75">
          <svg viewBox="0 0 800 70" className="w-2/3 h-14 text-blue-500/20" preserveAspectRatio="xMinYMax meet">
            <path
              fill="currentColor"
              d="M0,70 L0,45 L25,45 L35,28 L45,45 L70,45 L70,30 L90,18 L110,30 L110,48 L145,48 L155,15 L165,48 L195,48 L195,35 L230,35 L230,52 L270,52 L280,22 L290,52 L330,52 L345,30 L360,52 L420,52 L430,10 L440,52 L500,52 L515,32 L530,52 L600,52 L610,38 L640,38 L650,55 L800,55 L800,70 Z"
            />
          </svg>
          <p className="text-lg font-extrabold italic text-blue-800/75 tracking-tight whitespace-nowrap border-b-2 border-blue-500/40 pb-0.5">
            Travel Beyond Limits...
          </p>
        </div>
      </div>

      {/* View Booking Details Modal */}
      {viewBooking && (
        <div className="fixed z-50 inset-0 overflow-y-auto flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 border border-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Booking Details</h3>
                <p className="text-xs text-slate-400">#{viewBooking.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setViewBooking(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Customer</span>
                <span className="font-bold text-slate-900 text-right">{viewBooking.userName}</span>
              </div>
              {viewBooking.userPhone && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Phone</span>
                  <a href={`tel:${viewBooking.userPhone}`} className="font-semibold text-blue-600 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5" /> {viewBooking.userPhone}
                  </a>
                </div>
              )}
              {viewBooking.userEmail && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Email</span>
                  <span className="font-medium text-slate-700 flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-slate-400" /> {viewBooking.userEmail}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-4 pt-2 border-t border-slate-100">
                <span className="text-slate-500">Route</span>
                <span className="font-semibold text-slate-900 text-right max-w-[260px]">
                  {viewBooking.tripType === 'Car Renting'
                    ? `Car Rental: ${viewBooking.numberOfDays} days, ${viewBooking.numberOfCars} cars`
                    : viewBooking.tripType === 'Tour'
                    ? `${viewBooking.fromLocation} \u2192 ${Array.isArray(viewBooking.destinations) ? viewBooking.destinations.join(', ') : viewBooking.destinations}`
                    : `${viewBooking.fromLocation} \u2192 ${viewBooking.toLocation}`}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Departure</span>
                <span className="font-semibold text-slate-900">{safeFormatDate(viewBooking.rideDate, 'PPp')}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Vehicle</span>
                <span className="font-semibold text-slate-900">
                  {viewBooking.suggestedVehicle || 'Sedan'} ({viewBooking.isAC === 'Yes' ? 'AC' : 'Non-AC'})
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Fare</span>
                <span className="font-extrabold text-blue-600">₹{parseFloat(viewBooking.fareAmount || '0').toFixed(2)}</span>
              </div>
              {(viewBooking.driverDetails || viewBooking.assignedDriverEmail || viewBooking.assignments?.length > 0) && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-xs font-bold uppercase text-slate-400 block mb-1">Assigned Driver &amp; Vehicle</span>
                  {viewBooking.assignments?.length > 0 ? (
                    viewBooking.assignments.map((a: any, i: number) => (
                      <p key={i} className="text-xs font-semibold text-slate-800">
                        {a.driverDetails?.name || a.driverEmail || 'Driver'} &middot; {a.vehicleDetails ? `${a.vehicleDetails.name} (${a.vehicleDetails.number})` : a.vehicleId || ''}
                      </p>
                    ))
                  ) : (
                    <p className="text-xs font-semibold text-slate-800">
                      {viewBooking.driverDetails?.name || viewBooking.assignedDriverEmail} {viewBooking.vehicleDetails ? `• ${viewBooking.vehicleDetails.name} (${viewBooking.vehicleDetails.number})` : ''}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap justify-end gap-2">
              {viewBooking.userPhone && (
                <button
                  type="button"
                  onClick={() => openWhatsAppBookingNotification(viewBooking)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Send WhatsApp
                </button>
              )}
              {!['Completed', 'Cancelled'].includes(viewBooking.rideStatus) && (
                <button
                  type="button"
                  onClick={() => {
                    const b = viewBooking;
                    setViewBooking(null);
                    openAssignModal(b);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                >
                  Assign Driver &amp; Vehicle
                </button>
              )}
              <button
                type="button"
                onClick={() => setViewBooking(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assignment Modal */}
      {isAssignModalOpen && (() => {
        const assignBooking = bookings.find(b => b.id === selectedBookingId);
        const requiredSeats = assignBooking?.tripType === 'Car Renting' ? 0 : (parseInt(String(assignBooking?.numberOfPeople || '0'), 10) || 0);
        return (
        <div className="fixed z-50 inset-0 overflow-y-auto" aria-labelledby="modal-title" role="dialog" aria-modal="true">
          <div className="flex items-end justify-center min-h-screen pt-4 px-4 pb-20 text-center sm:block sm:p-0">
            <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity" aria-hidden="true" onClick={() => setIsAssignModalOpen(false)}></div>
            <span className="hidden sm:inline-block sm:align-middle sm:h-screen" aria-hidden="true">&#8203;</span>
            <div className="relative inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                <div className="sm:flex sm:items-start">
                  <div className="mt-3 text-center sm:mt-0 sm:ml-4 sm:text-left w-full">
                    <h3 className="text-lg leading-6 font-medium text-gray-900" id="modal-title">
                      Assign Driver & Vehicle
                    </h3>
                    {assignBooking && (
                      <div className="mt-2 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 text-xs text-blue-900 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>{assignBooking.tripType || 'Ride'}</strong>
                          {requiredSeats > 0 ? ` · ${requiredSeats} Passengers` : ''}
                          {assignBooking.suggestedVehicle ? ` · Requested: ${assignBooking.suggestedVehicle}` : ''}
                        </span>
                        {requiredSeats > 0 && (
                          <label className="inline-flex items-center gap-1.5 font-medium text-blue-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={showAllVehiclesInAssign}
                              onChange={(e) => setShowAllVehiclesInAssign(e.target.checked)}
                              className="rounded border-blue-300 text-blue-600"
                            />
                            Show all cars
                          </label>
                        )}
                      </div>
                    )}
                    <div className="mt-4 space-y-4">
                      
                      <div>
                        {assignments.map((assignment, index) => {
                          const matchingVehicles = vehicles.filter((v) => {
                            if (showAllVehiclesInAssign || requiredSeats <= 0) return true;
                            if (v.vehicleId === assignment.vehicleId) return true;
                            return inferSeatingCapacity(v.name, v.seatingCapacity) >= requiredSeats;
                          });
                          return (
                          <div key={index} className="mb-6 p-4 border border-gray-200 rounded-md bg-gray-50">
                            <h4 className="text-sm font-medium text-gray-900 mb-3">Vehicle {index + 1}</h4>
                            <div className="space-y-4">
                              <div>
                                <label htmlFor={`driver-${index}`} className="block text-sm font-medium text-gray-700">Select Driver</label>
                                <select
                                  id={`driver-${index}`}
                                  value={assignment.driverId}
                                  onChange={(e) => {
                                    const newAssignments = [...assignments];
                                    newAssignments[index].driverId = e.target.value;
                                    setAssignments(newAssignments);
                                  }}
                                  className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md bg-white text-gray-900"
                                >
                                  <option value="">-- Select a Driver --</option>
                                  {drivers.map(driver => {
                                    return (
                                      <option key={driver.id} value={driver.id} disabled={driver.status === 'Inactive'}>
                                        {driver.name} ({driver.status})
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>

                              <div>
                                <label htmlFor={`vehicle-${index}`} className="block text-sm font-medium text-gray-700">
                                  Select Vehicle {requiredSeats > 0 && !showAllVehiclesInAssign ? `(Min ${requiredSeats} Seats)` : ''}
                                </label>
                                <select
                                  id={`vehicle-${index}`}
                                  value={assignment.vehicleId}
                                  onChange={(e) => {
                                    const newAssignments = [...assignments];
                                    newAssignments[index].vehicleId = e.target.value;
                                    setAssignments(newAssignments);
                                  }}
                                  className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md bg-white text-gray-900"
                                >
                                  <option value="">-- Select a Vehicle --</option>
                                  {matchingVehicles.map(vehicle => {
                                    const seats = inferSeatingCapacity(vehicle.name, vehicle.seatingCapacity);
                                    return (
                                      <option key={vehicle.vehicleId} value={vehicle.vehicleId} disabled={vehicle.status === 'Maintenance'}>
                                        {vehicle.name} - {vehicle.number} ({seats} Seats · {vehicle.status})
                                      </option>
                                    );
                                  })}
                                </select>
                                {matchingVehicles.length === 0 && (
                                  <p className="text-xs text-amber-600 mt-1">
                                    No vehicles found with ≥ {requiredSeats} seats. Tick "Show all cars" above to pick another vehicle.
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                <button
                  type="button"
                  disabled={assigning || !assignments.every(a => a.driverId || a.vehicleId)}
                  onClick={handleAssignDriver}
                  className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-indigo-600 text-base font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
                >
                  {assigning ? 'Assigning...' : 'Confirm Assignment'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsAssignModalOpen(false)}
                  className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Vehicle Rate Settings Modal */}
      {rateModalVehicle && (
        <div className="fixed z-50 inset-0 overflow-y-auto flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full p-6 border border-slate-100">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <SlidersHorizontal className="w-5 h-5 text-blue-600" />
                  Vehicle Rate Settings
                </h3>
                <p className="text-xs font-semibold text-blue-600 mt-0.5">
                  {rateModalVehicle.name} ({rateModalVehicle.number})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRateModalVehicle(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingRates(true);
                try {
                  await api.updateVehicleRates(rateModalVehicle.vehicleId, {
                    pricingRules: rateForm,
                    seatingCapacity: rateCapacityForm,
                    applyToAllSameModel: applyRatesToAllModel,
                  });
                  toast.success(`Rates updated for ${rateModalVehicle.name}!`);
                  setRateModalVehicle(null);
                  await fetchFleetData();
                } catch (err: any) {
                  toast.error(err?.message || 'Failed to save rates');
                } finally {
                  setSavingRates(false);
                }
              }}
              className="py-4 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    One-way / One-day (₹ / km)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={rateForm.oneWayPerKm}
                    onChange={(e) => setRateForm({ ...rateForm, oneWayPerKm: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Round-trip (₹ / km)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={rateForm.roundTripPerKm}
                    onChange={(e) => setRateForm({ ...rateForm, roundTripPerKm: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Tour Special Rate (₹ / km)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={rateForm.tourPerKm}
                    onChange={(e) => setRateForm({ ...rateForm, tourPerKm: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Wedding Rate (₹ / km)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={rateForm.weddingPerKm}
                    onChange={(e) => setRateForm({ ...rateForm, weddingPerKm: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Car Renting (₹ / day)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={rateForm.carRentPerDay}
                    onChange={(e) => setRateForm({ ...rateForm, carRentPerDay: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Halt / Night Charge (₹ / day)
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={rateForm.haltPerDay}
                    onChange={(e) => setRateForm({ ...rateForm, haltPerDay: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                    Seating Capacity (Max Passengers)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    required
                    value={rateCapacityForm}
                    onChange={(e) => setRateCapacityForm(Number(e.target.value) || 1)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 bg-blue-50/70 border border-blue-100 rounded-xl px-3.5 py-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyRatesToAllModel}
                  onChange={(e) => setApplyRatesToAllModel(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-xs font-semibold text-slate-700">
                  Apply same rates to all "{rateModalVehicle.name}" vehicles
                </span>
              </label>

              <div className="pt-2 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={savingRates}
                  onClick={() => setRateModalVehicle(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRates}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {savingRates ? 'Saving...' : 'Save Rates'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </motion.div>

      {/* Mobile Bottom Navigation */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-xl border-t border-blue-100 flex justify-around items-center p-2.5 z-40 overflow-hidden shadow-[0_-4px_20px_rgba(37,99,235,0.08)]">
        <button
          onClick={() => setMainTab('Bookings')}
          className={`flex flex-col items-center justify-center w-16 h-12 rounded-xl transition-all ${
            mainTab === 'Bookings' ? 'text-blue-600 font-bold bg-blue-50' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <List className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-wide">Bookings</span>
        </button>

        <button
          onClick={() => setMainTab('Fleet')}
          className={`flex flex-col items-center justify-center w-16 h-12 rounded-xl transition-all ${
            mainTab === 'Fleet' ? 'text-blue-600 font-bold bg-blue-50' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Car className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-wide">Fleet</span>
        </button>

        <button
          onClick={() => setMainTab('Revenue')}
          className={`flex flex-col items-center justify-center w-16 h-12 rounded-xl transition-all ${
            mainTab === 'Revenue' ? 'text-blue-600 font-bold bg-blue-50' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <DollarSign className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-wide">Revenue</span>
        </button>

        <button
          onClick={() => setMainTab('Profile')}
          className={`flex flex-col items-center justify-center w-16 h-12 rounded-xl transition-all ${
            mainTab === 'Profile' ? 'text-blue-600 font-bold bg-blue-50' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-wide">Profile</span>
        </button>
      </div>
    </>
  );
}
