import React, { useState, useEffect } from 'react';
import Navbar from '../components/Navbar';
import ProfileSection from '../components/ProfileSection';
import { api, socket } from '../lib/api';
import { logger } from '../lib/logger';
import { safeFormatDate } from '../lib/validation';
import {
  RefreshCw,
  List,
  User,
  Car,
  Phone,
  MapPin,
  Calendar,
  Clock,
  Users,
  Play,
  CheckCircle,
  IndianRupee,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';

export default function DriverDashboard() {
  const { user } = useAuth();
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [searchParams, setSearchParams] = useSearchParams();
  const mainTabParam = searchParams.get('tab') as 'Rides' | 'Profile' | null;
  const mainTab = mainTabParam || 'Rides';

  const setMainTab = (tab: 'Rides' | 'Profile') => {
    setSearchParams({ tab });
    localStorage.setItem('driverMainTab', tab);
  };

  const [statusFilter, setStatusFilter] = useState<string>(
    () => localStorage.getItem('driverStatusFilter') || 'All'
  );

  useEffect(() => {
    const handleStorageChange = () => {
      const tab = localStorage.getItem('driverMainTab') as 'Rides' | 'Profile' | null;
      if (tab && tab !== mainTab) {
        setSearchParams({ tab });
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [mainTab, setSearchParams]);

  useEffect(() => {
    localStorage.setItem('driverStatusFilter', statusFilter);
  }, [statusFilter]);

  const fetchBookings = async (forceRefresh: boolean = false) => {
    setLoading(true);
    try {
      const data = await api.getBookings(undefined, false, forceRefresh, 1, 500);
      setBookings(data);
    } catch (error) {
      logger.error('Failed to fetch driver bookings:', error);
      toast.error('Failed to load assigned rides');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();

    socket.on('booking:updated', () => {
      fetchBookings(true);
    });
    socket.on('booking:created', () => {
      fetchBookings(true);
    });

    return () => {
      socket.off('booking:updated');
      socket.off('booking:created');
    };
  }, []);

  const handleUpdateStatus = async (
    id: string,
    payload: { rideStatus?: 'Ongoing' | 'Completed'; paymentStatus?: 'Paid' }
  ) => {
    setUpdatingId(id);
    try {
      await api.updateBooking(id, payload);
      toast.success(
        payload.rideStatus
          ? `Ride marked as ${payload.rideStatus}`
          : 'Payment marked as Paid'
      );
      await fetchBookings(true);
    } catch (err: any) {
      let msg = 'Failed to update ride';
      try {
        msg = JSON.parse(err.message).error || msg;
      } catch {
        msg = err.message || msg;
      }
      toast.error(msg);
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Assigned':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'Ongoing':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Completed':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'Cancelled':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const assignedCount = bookings.filter((b) => b.rideStatus === 'Assigned').length;
  const ongoingCount = bookings.filter((b) => b.rideStatus === 'Ongoing').length;
  const completedCount = bookings.filter((b) => b.rideStatus === 'Completed').length;

  const filteredBookings =
    statusFilter === 'All'
      ? bookings
      : bookings.filter((b) => b.rideStatus === statusFilter);

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
        className="min-h-screen bg-gray-50 pb-20 md:pb-8"
      >
        <Navbar />

        <div className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
          <div className="px-4 py-4 sm:px-0">
            <div className="flex flex-col gap-5 mb-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
                    Welcome, {user?.name || 'Driver'}
                  </h1>
                  <p className="text-sm text-gray-500 mt-0.5">
                    Assigned: {assignedCount} · Ongoing: {ongoingCount} · Completed: {completedCount}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => fetchBookings(true)}
                  disabled={loading}
                  className="w-full md:w-auto inline-flex items-center justify-center px-5 py-2.5 border border-gray-200 rounded-xl shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`-ml-1 mr-2 h-4 w-4 ${loading ? 'animate-spin text-indigo-500' : 'text-gray-400'}`} />
                  Refresh Data
                </button>
              </div>

              <div className="flex bg-white rounded-xl shadow-sm border border-gray-100 w-full md:w-fit p-1 gap-1">
                {(['Rides', 'Profile'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setMainTab(tab)}
                    className={`relative flex-none px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap z-10 cursor-pointer ${
                      mainTab === tab
                        ? 'text-white'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                    }`}
                  >
                    {mainTab === tab && (
                      <motion.div
                        layoutId="driverMainTab"
                        className="absolute inset-0 bg-indigo-500 rounded-lg z-[-1] shadow-[0_0_15px_rgba(99,102,241,0.4)]"
                        initial={false}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}
                    <span className="relative z-10">{tab === 'Rides' ? 'Assigned Rides' : 'Profile'}</span>
                  </button>
                ))}
              </div>
            </div>

            {mainTab === 'Profile' ? (
              <ProfileSection />
            ) : (
              <div className="bg-white shadow overflow-hidden sm:rounded-lg">
                <div className="px-4 py-5 sm:px-6">
                  <h3 className="text-lg leading-6 font-medium text-gray-900">Manage Rides</h3>
                  <p className="mt-1 max-w-2xl text-sm text-gray-500">Start or complete your assigned trips.</p>
                </div>

                <div className="border-b border-gray-200">
                  <nav className="-mb-px flex px-4 space-x-8 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]" aria-label="Tabs">
                    {['All', 'Assigned', 'Ongoing', 'Completed'].map((status) => {
                      const count = status === 'All' ? bookings.length : bookings.filter((b) => b.rideStatus === status).length;
                      return (
                        <button
                          key={status}
                          type="button"
                          onClick={() => setStatusFilter(status)}
                          className={`whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm cursor-pointer ${
                            statusFilter === status
                              ? 'border-indigo-500 text-indigo-600'
                              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                          }`}
                        >
                          {status} Rides
                          <span
                            className={`ml-2 py-0.5 px-2.5 rounded-full text-xs font-medium ${
                              statusFilter === status ? 'bg-indigo-100 text-indigo-600' : 'bg-gray-100 text-gray-900'
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </nav>
                </div>

                {loading ? (
                  <div className="p-8 text-center text-gray-500 text-sm">Loading assigned rides...</div>
                ) : filteredBookings.length === 0 ? (
                  <div className="p-10 text-center">
                    <div className="w-16 h-16 rounded-full bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto mb-4">
                      <Car className="w-8 h-8" />
                    </div>
                    <h3 className="text-lg font-medium text-gray-900">No rides found</h3>
                    <p className="text-sm text-gray-500 mt-1">
                      {statusFilter === 'All'
                        ? 'You do not have any rides assigned yet.'
                        : `No ${statusFilter.toLowerCase()} rides right now.`}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-200 w-full overflow-x-auto pb-2">
                    {filteredBookings.map((booking) => {
                      const routeText =
                        booking.tripType === 'Car Renting'
                          ? `Car Rental (${booking.numberOfDays} days, ${booking.numberOfCars} cars)`
                          : booking.tripType === 'Tour'
                          ? `${booking.fromLocation} → ${
                              Array.isArray(booking.destinations)
                                ? booking.destinations.join(' → ')
                                : booking.destinations
                            }`
                          : `${booking.fromLocation} → ${booking.toLocation}`;

                      const isUpdating = updatingId === booking.id;

                      return (
                        <div key={booking.id} className="p-4 sm:p-6 hover:bg-gray-50 transition-colors">
                          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            <div className="space-y-1.5 flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getStatusBadge(booking.rideStatus)}`}>
                                  {booking.rideStatus}
                                </span>
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                  booking.paymentStatus === 'Paid'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}>
                                  {booking.paymentStatus}
                                </span>
                                <span className="text-xs font-medium text-gray-500">
                                  {booking.tripType || 'One-way'} · ₹{parseFloat(booking.fareAmount || '0').toFixed(0)}
                                </span>
                              </div>

                              <p className="text-sm sm:text-base font-semibold text-gray-900 break-words">
                                {routeText}
                              </p>

                              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs sm:text-sm text-gray-500">
                                <span className="font-medium text-gray-800">{booking.userName}</span>
                                {booking.userPhone && (
                                  <a href={`tel:${booking.userPhone}`} className="inline-flex items-center gap-1 text-indigo-600 hover:underline font-medium">
                                    <Phone className="w-3.5 h-3.5" /> {booking.userPhone}
                                  </a>
                                )}
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                                  {safeFormatDate(booking.rideDate, 'MMM d, yyyy')} · {safeFormatDate(booking.rideDate, 'h:mm a')}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Car className="w-3.5 h-3.5 text-gray-400" />
                                  {booking.vehicleDetails
                                    ? `${booking.vehicleDetails.name} (${booking.vehicleDetails.number})`
                                    : booking.suggestedVehicle || 'Assigned Vehicle'}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Users className="w-3.5 h-3.5 text-gray-400" />
                                  {booking.numberOfPeople || 1} Passengers
                                </span>
                              </div>
                            </div>

                            {booking.rideStatus !== 'Cancelled' && (
                              <div className="flex flex-wrap gap-2 shrink-0">
                                {booking.rideStatus === 'Assigned' && (
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => handleUpdateStatus(booking.id, { rideStatus: 'Ongoing' })}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                                  >
                                    <Play className="w-3.5 h-3.5" /> Start Ride
                                  </button>
                                )}
                                {booking.rideStatus === 'Ongoing' && (
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => handleUpdateStatus(booking.id, { rideStatus: 'Completed' })}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                  >
                                    <CheckCircle className="w-3.5 h-3.5" /> Complete Ride
                                  </button>
                                )}
                                {booking.paymentStatus !== 'Paid' && (
                                  <button
                                    type="button"
                                    disabled={isUpdating}
                                    onClick={() => handleUpdateStatus(booking.id, { paymentStatus: 'Paid' })}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-50 cursor-pointer"
                                  >
                                    <IndianRupee className="w-3.5 h-3.5" /> Mark Cash Paid
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-xl border-t border-gray-200 flex justify-around items-center p-2.5 z-50">
        <button
          type="button"
          onClick={() => setMainTab('Rides')}
          className={`flex flex-col items-center justify-center w-24 h-12 rounded-xl transition-all ${
            mainTab === 'Rides' ? 'text-indigo-600 font-bold bg-indigo-50' : 'text-gray-500'
          }`}
        >
          <List className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">My Rides</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('Profile')}
          className={`flex flex-col items-center justify-center w-24 h-12 rounded-xl transition-all ${
            mainTab === 'Profile' ? 'text-indigo-600 font-bold bg-indigo-50' : 'text-gray-500'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">Profile</span>
        </button>
      </div>
    </>
  );
}
