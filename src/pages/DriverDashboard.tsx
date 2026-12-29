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
      const data = await api.getBookings(undefined, false, forceRefresh);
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
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="min-h-screen bg-[#EFF6FF] pb-24 md:pb-10"
      >
        <Navbar />

        <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          {/* Header & Tabs */}
          <div className="bg-white/95 backdrop-blur-xl rounded-3xl p-5 sm:p-6 border border-white shadow-lg shadow-blue-950/5 mb-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/25">
                  <Car className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    Driver Portal
                  </h1>
                  <p className="text-sm text-slate-500 font-medium">
                    Welcome, <span className="text-blue-600 font-semibold">{user?.name || 'Driver'}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200/70">
                  {(['Rides', 'Profile'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setMainTab(tab)}
                      className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                        mainTab === tab
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab === 'Rides' ? 'Assigned Rides' : 'Profile'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => fetchBookings(true)}
                  disabled={loading}
                  className="inline-flex items-center justify-center px-4 py-2.5 border border-slate-200 rounded-xl shadow-sm text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin text-blue-600' : 'text-slate-400'}`} />
                  Refresh
                </button>
              </div>
            </div>

            {mainTab === 'Rides' && (
              <div className="grid grid-cols-3 gap-3 mt-5 pt-5 border-t border-slate-100">
                <div className="rounded-2xl bg-purple-50/80 border border-purple-100 p-3 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-purple-600">Assigned</p>
                  <p className="text-xl sm:text-2xl font-extrabold text-purple-900 mt-0.5">{assignedCount}</p>
                </div>
                <div className="rounded-2xl bg-blue-50/80 border border-blue-100 p-3 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Ongoing</p>
                  <p className="text-xl sm:text-2xl font-extrabold text-blue-900 mt-0.5">{ongoingCount}</p>
                </div>
                <div className="rounded-2xl bg-emerald-50/80 border border-emerald-100 p-3 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Completed</p>
                  <p className="text-xl sm:text-2xl font-extrabold text-emerald-900 mt-0.5">{completedCount}</p>
                </div>
              </div>
            )}
          </div>

          {mainTab === 'Profile' ? (
            <ProfileSection />
          ) : (
            <div className="space-y-5">
              {/* Filter Pills */}
              <div className="flex flex-wrap gap-2">
                {['All', 'Assigned', 'Ongoing', 'Completed'].map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      statusFilter === status
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-blue-50 hover:text-blue-700'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="bg-white rounded-3xl p-8 text-center border border-slate-100 shadow-sm text-slate-500">
                  Loading assigned rides...
                </div>
              ) : filteredBookings.length === 0 ? (
                <div className="bg-white rounded-3xl p-10 text-center border border-slate-100 shadow-sm">
                  <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
                    <Car className="w-8 h-8" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">No rides found</h3>
                  <p className="text-sm text-slate-500 mt-1">
                    {statusFilter === 'All'
                      ? 'You do not have any rides assigned yet.'
                      : `No ${statusFilter.toLowerCase()} rides right now.`}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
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
                      <div
                        key={booking.id}
                        className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-100 shadow-md shadow-blue-950/5"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 mb-1.5">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadge(
                                  booking.rideStatus
                                )}`}
                              >
                                {booking.rideStatus}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                  booking.paymentStatus === 'Paid'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {booking.paymentStatus}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600">
                                {booking.tripType || 'One-way'}
                              </span>
                            </div>
                            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                              <MapPin className="w-4 h-4 text-blue-600 flex-shrink-0" />
                              <span>{routeText}</span>
                            </h3>
                          </div>

                          <div className="text-left sm:text-right">
                            <p className="text-xs font-semibold text-slate-400 uppercase">Fare</p>
                            <p className="text-xl font-extrabold text-blue-600">
                              ₹{parseFloat(booking.fareAmount || '0').toFixed(0)}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 py-4 text-sm">
                          <div>
                            <p className="text-[11px] font-bold uppercase text-slate-400">Customer</p>
                            <p className="font-semibold text-slate-900 mt-0.5">{booking.userName}</p>
                            {booking.userPhone && (
                              <a
                                href={`tel:${booking.userPhone}`}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline mt-1"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                {booking.userPhone}
                              </a>
                            )}
                          </div>

                          <div>
                            <p className="text-[11px] font-bold uppercase text-slate-400">Pickup Date &amp; Time</p>
                            <p className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              {safeFormatDate(booking.rideDate, 'MMM d, yyyy')}
                            </p>
                            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              {safeFormatDate(booking.rideDate, 'h:mm a')}
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] font-bold uppercase text-slate-400">Vehicle</p>
                            <p className="font-semibold text-slate-900 mt-0.5">
                              {booking.vehicleDetails
                                ? `${booking.vehicleDetails.name} (${booking.vehicleDetails.number})`
                                : booking.suggestedVehicle || 'Assigned Vehicle'}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {booking.isAC === 'Yes' ? 'AC' : 'Non-AC'}
                            </p>
                          </div>

                          <div>
                            <p className="text-[11px] font-bold uppercase text-slate-400">Passengers</p>
                            <p className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1.5">
                              <Users className="w-4 h-4 text-slate-400" />
                              {booking.numberOfPeople || 1}
                            </p>
                          </div>
                        </div>

                        {/* Driver Actions */}
                        {booking.rideStatus !== 'Cancelled' && (
                          <div className="flex flex-wrap gap-2.5 pt-4 border-t border-slate-100">
                            {booking.rideStatus === 'Assigned' && (
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() =>
                                  handleUpdateStatus(booking.id, { rideStatus: 'Ongoing' })
                                }
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-md shadow-blue-500/25 transition-all disabled:opacity-50 cursor-pointer"
                              >
                                <Play className="w-4 h-4" />
                                Start Ride
                              </button>
                            )}

                            {booking.rideStatus === 'Ongoing' && (
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() =>
                                  handleUpdateStatus(booking.id, { rideStatus: 'Completed' })
                                }
                                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-500/25 transition-all disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle className="w-4 h-4" />
                                Complete Ride
                              </button>
                            )}

                            {booking.paymentStatus !== 'Paid' && (
                              <button
                                type="button"
                                disabled={isUpdating}
                                onClick={() =>
                                  handleUpdateStatus(booking.id, { paymentStatus: 'Paid' })
                                }
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-all disabled:opacity-50 cursor-pointer"
                              >
                                <IndianRupee className="w-4 h-4" />
                                Mark Cash Paid
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </motion.div>

      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-xl border-t border-blue-100 flex justify-around items-center p-2.5 z-50">
        <button
          type="button"
          onClick={() => setMainTab('Rides')}
          className={`flex flex-col items-center justify-center w-24 h-12 rounded-xl transition-all ${
            mainTab === 'Rides' ? 'text-blue-600 font-bold bg-blue-50' : 'text-slate-500'
          }`}
        >
          <List className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">My Rides</span>
        </button>

        <button
          type="button"
          onClick={() => setMainTab('Profile')}
          className={`flex flex-col items-center justify-center w-24 h-12 rounded-xl transition-all ${
            mainTab === 'Profile' ? 'text-blue-600 font-bold bg-blue-50' : 'text-slate-500'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" />
          <span className="text-[10px]">Profile</span>
        </button>
      </div>
    </>
  );
}
