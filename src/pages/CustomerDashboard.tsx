import { logger } from '../lib/logger';
import React, { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { api, socket } from '../lib/api';
import { validateEmail, validateName, validatePhone, parseRideDate, safeFormatDate } from '../lib/validation';
import { format } from 'date-fns';
import { motion, AnimatePresence, useMotionValue, useTransform, useSpring, useDragControls } from 'motion/react';
import { CheckCircle, Calendar, Clock, Car, Users, MapPin, Grid, RefreshCw, Info, ChevronDown, ChevronUp, CreditCard, ChevronRight, ChevronLeft, Moon, Sun, Crown, Star, Shield, Radar, Snowflake, ArrowUpDown, Home, List, User, ArrowLeftRight, Palmtree, KeyRound, Heart, ShieldCheck, Headphones, Tag, ArrowRight, Plane } from 'lucide-react';
import travelRoadCard from '../assets/images/travel-road-card.jpg';
import { useNavigate, useSearchParams } from 'react-router-dom';
import debounce from 'lodash.debounce';
import InteractiveMap, { RouteOption } from '../components/InteractiveMap';
import SlideToBookButton from '../components/SlideToBookButton';
import { localLocations } from '../data/localLocations';
import { toast } from 'sonner';
import { DotLottieReact } from '@lottiefiles/dotlottie-react';
import { getDefaultPricingRules, getTripRatePerKm, parsePricingRules, VehiclePricingRules } from '../lib/vehicleRates';

interface LocationData {
  name: string;
  city: string;
  district?: string;
  state: string;
  country: string;
  lat: number;
  lng: number;
  displayName: string;
  primaryText?: string;
  secondaryText?: string;
}

const AVAILABLE_VEHICLES = [
  { name: 'Swift Dzire', capacity: 4, quantity: 3, lottieUrl: 'https://lottie.host/a3fc0f6f-20c3-434a-897e-34be96418de4/QxfkOjC2kd.lottie' },
  { name: 'Ertiga', capacity: 7, quantity: 3, lottieUrl: 'https://lottie.host/75a3a692-ae50-4dc3-8012-e684598abb73/zzjksJNlHK.lottie' },
  { name: 'Force Traveller (18 Seater)', capacity: 18, quantity: 2, lottieUrl: 'https://lottie.host/98f55fa3-cdc6-4ac9-ad8a-8ccd5e4ddeab/O5vGj1aR50.lottie' },
  { name: 'Force Traveller (22 Seater)', capacity: 22, quantity: 2, lottieUrl: 'https://lottie.host/98f55fa3-cdc6-4ac9-ad8a-8ccd5e4ddeab/O5vGj1aR50.lottie' },
];

const getInitialDateTime = () => {
  const now = new Date();
  now.setHours(now.getHours() + 1); // Default to 1 hour from now

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const dateStr = `${year}-${month}-${day}`;

  let hour = now.getHours();
  const ampm = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12;
  hour = hour ? hour : 12;
  const hourStr = String(hour).padStart(2, '0');

  let minute = now.getMinutes();
  let minuteStr = '00';
  if (minute <= 15) minuteStr = '15';
  else if (minute <= 30) minuteStr = '30';
  else if (minute <= 45) minuteStr = '45';
  else {
    minuteStr = '00';
    now.setHours(now.getHours() + 1);
    let newHour = now.getHours();
    const newAmPm = newHour >= 12 ? 'PM' : 'AM';
    newHour = newHour % 12;
    newHour = newHour ? newHour : 12;
    return {
      date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
      hour: String(newHour).padStart(2, '0'),
      minute: minuteStr,
      ampm: newAmPm
    };
  }

  return { date: dateStr, hour: hourStr, minute: minuteStr, ampm };
};

const AbstractMiniMap = ({ from, to, status }: { from: string, to: string, status?: string }) => {
  let initialLeft: string | number = 0;
  let animateLeft: string | number = '100%';
  let transitionProps: any = { duration: 3, repeat: Infinity, ease: "linear" };

  if (status === 'Completed') {
    initialLeft = '100%';
    animateLeft = '100%';
    transitionProps = { duration: 0 };
  } else if (!status || status === 'Ongoing') {
    // If no status is provided (e.g., in step 2 preview) or if it's ongoing, animate it continuously
    initialLeft = 0;
    animateLeft = '100%';
    transitionProps = { duration: 3, repeat: Infinity, ease: "linear" };
  } else {
    // Pending, Confirmed, Assigned, Cancelled
    initialLeft = 0;
    animateLeft = 0;
    transitionProps = { duration: 0 };
  }

  return (
    <div className={`h-24 w-full rounded-xl relative overflow-hidden bg-indigo-50/50 border border-indigo-100 flex items-center justify-center p-4 mb-4`}>
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(99,102,241,0.4) 1px, transparent 0)', backgroundSize: '16px 16px' }}></div>
      <div className="relative w-full max-w-xs flex items-center justify-between">
        <div className="flex flex-col items-center gap-1 z-10">
          <div className={`w-4 h-4 rounded-full bg-indigo-600 border-2 border-white`}></div>
          <span className={`text-[10px] font-medium truncate w-20 text-center text-gray-600`}>{(from || 'Pickup').split(',')[0]}</span>
        </div>
        <div className="flex-1 h-0 border-t-2 border-dashed border-indigo-300/50 mx-2 relative">
          <motion.div 
            initial={{ left: initialLeft }}
            animate={{ left: animateLeft }}
            transition={transitionProps}
            className="absolute -top-2 -ml-2 w-4 h-4 text-indigo-500"
          >
            <Car className="w-4 h-4" />
          </motion.div>
        </div>
        <div className="flex flex-col items-center gap-1 z-10">
          <div className={`w-4 h-4 rounded-full bg-purple-600 border-2 border-white`}></div>
          <span className={`text-[10px] font-medium truncate w-20 text-center text-gray-600`}>{(to || 'Drop').split(',')[0]}</span>
        </div>
      </div>
    </div>
  );
};

const LoyaltyCard = ({ bookingsCount }: { bookingsCount: number,  }) => {
  const tier = bookingsCount >= 6 ? 'Black' : bookingsCount >= 3 ? 'Gold' : 'Silver';
  const nextTier = tier === 'Silver' ? 'Gold' : tier === 'Gold' ? 'Black' : null;
  const progress = tier === 'Silver' ? (bookingsCount / 3) * 100 : tier === 'Gold' ? ((bookingsCount - 3) / 3) * 100 : 100;
  
  const getTierStyles = () => {
    if (tier === 'Black') return 'from-gray-900 via-gray-800 to-black border-gray-700 text-gray-900 shadow-[0_4px_15px_rgba(0,0,0,0.5)] border';
    if (tier === 'Gold') return 'from-amber-700 via-yellow-600 to-amber-800 border-yellow-500/50 text-gray-900 shadow-[0_4px_15px_rgba(217,119,6,0.3)] border';
    return 'from-slate-700 via-slate-600 to-slate-800 border-slate-500/30 text-gray-900 shadow-[0_4px_15px_rgba(71,85,105,0.3)] border';
  };

  const Icon = tier === 'Black' ? Crown : tier === 'Gold' ? Star : Shield;

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative overflow-hidden rounded-2xl p-4 sm:p-5 border bg-gradient-to-br ${getTierStyles()} opacity-90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4`}
    >
      <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full blur-2xl transform translate-x-1/2 -translate-y-1/2"></div>
      <div className="relative z-10 flex items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center backdrop-blur-md border border-white/20">
          <Icon className="w-6 h-6 text-white" />
        </div>
        <div>
          <h3 className="text-xl font-bold flex items-center gap-2 text-white">
            {tier} Member
          </h3>
          <p className="text-xs tracking-wider opacity-80 text-white mt-0.5">{bookingsCount} Total Rides</p>
        </div>
      </div>
      
      {nextTier ? (
        <div className="relative z-10 w-full sm:w-1/3 min-w-[200px]">
          <div className="flex justify-between text-xs mb-1.5 text-white/90 font-medium">
            <span>Next Tier: {nextTier}</span>
            <span>{tier === 'Silver' ? 3 - bookingsCount : 6 - bookingsCount} rides left</span>
          </div>
          <div className="h-1.5 w-full bg-black/30 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 1, delay: 0.2 }}
              className="h-full bg-white/90 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.5)]"
            />
          </div>
        </div>
      ) : (
        <div className="relative z-10 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-white uppercase tracking-wider">
          Top Tier Reached
        </div>
      )}
    </motion.div>
  );
};

const VehicleShowroomCard = ({ vehicle, isSelected, isUnavailable, rateLabel, onClick }: any) => {
  return (
    <div
      onClick={onClick}
      className={`relative py-3.5 px-4 rounded-2xl cursor-pointer transition-all duration-200 flex items-center gap-4 ${
        isSelected 
          ? 'bg-blue-50/85 border-2 border-blue-500 shadow-md shadow-blue-500/10'
          : isUnavailable 
            ? 'opacity-40 cursor-not-allowed bg-slate-50 border border-transparent'
            : 'bg-slate-50/70 border border-slate-200 hover:bg-blue-50/40 hover:border-blue-300'
      }`}
    >
      {/* Car Icon Box */}
      <div className="w-14 h-14 flex items-center justify-center flex-shrink-0">
        {vehicle.lottieUrl ? (
          <DotLottieReact
            src={vehicle.lottieUrl}
            loop
            autoplay
            className="w-full h-full object-contain pointer-events-none"
            renderConfig={{ autoResize: true, devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio : 2 }}
          />
        ) : (
          <Car className={`w-8 h-8 ${isSelected ? 'text-indigo-400' : 'text-gray-900/50'}`} />
        )}
      </div>

      {/* Details */}
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <h4 className={`font-semibold text-base ${isSelected ? 'text-gray-900' : 'text-gray-900/80'}`}>
            {vehicle.name.replace(/ \(\d+ Seater\)/, '')}
          </h4>
          <div className="flex items-center text-xs text-gray-900/40 gap-1 bg-gray-100 dark:bg-[#ffffff]/10 px-2 py-0.5 rounded-full border border-gray-200 border-opacity-50">
            <Users className="w-3 h-3" /> {vehicle.capacity}
          </div>
          {rateLabel && (
            <span className="text-[11px] font-bold text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full">
              {rateLabel}
            </span>
          )}
        </div>
        {isUnavailable && (
          <p className="text-xs text-red-400 mt-1">
            Currently Unavailable
          </p>
        )}
      </div>

      {/* Selection Indicator */}
      {isSelected && (
        <div className="flex-shrink-0">
           <div className="w-6 h-6 rounded-full bg-indigo-500/20 border border-indigo-500 flex items-center justify-center shadow-[0_0_10px_rgba(99,102,241,0.5)]">
             <div className="w-2.5 h-2.5 rounded-full bg-indigo-400 shadow-[0_0_5px_rgba(99,102,241,1)]" />
           </div>
        </div>
      )}
    </div>
  );
};

const ConciergeLoading = () => (
  <motion.div 
    initial={{ opacity: 0 }} 
    animate={{ opacity: 1 }} 
    exit={{ opacity: 0 }}
    className="absolute inset-0 z-[60] flex flex-col items-center justify-center rounded-3xl backdrop-blur-xl bg-white/85 overflow-hidden"
  >
    <div className="relative w-full max-w-xs h-32 flex flex-col items-center justify-center mb-6 overflow-hidden">
      <motion.div 
        animate={{ x: ['-100%', '100%'] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
        className="relative z-10 flex items-center"
      >
        <div className="w-32 h-32 scale-x-[-1]">
          <DotLottieReact
            src="https://lottie.host/0c72bf38-adf9-4b08-b51c-6566aed4c60d/JpUdeM1tWH.lottie"
            loop
            autoplay
            className="w-full h-full object-contain pointer-events-none"
            renderConfig={{ autoResize: true, devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio : 2 }}
          />
        </div>
      </motion.div>
      <div className="absolute bottom-4 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-indigo-500/20 to-transparent" />
    </div>
    <h3 className="text-xl font-bold mb-2 text-slate-900 tracking-tight">Curating your route...</h3>
    <p className="text-sm text-slate-500">Preparing your premium vehicle</p>
  </motion.div>
);

export default function CustomerDashboard() {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTabParam = searchParams.get('tab') as 'dashboard' | 'bookings' | 'profile' | null;
  const activeTab = activeTabParam || 'dashboard';

  const setActiveTab = (tab: 'dashboard' | 'bookings' | 'profile') => {
    setSearchParams({ tab });
    localStorage.setItem('customerActiveTab', tab);
  };

  useEffect(() => {
    const handleStorageChange = () => {
      const tab = localStorage.getItem('customerActiveTab') as 'dashboard' | 'bookings' | 'profile' | null;
      if (tab && tab !== activeTab) {
        setSearchParams({ tab });
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [activeTab, setSearchParams]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Wizard State
  const [bookingStep, setBookingStep] = useState(1);
  const [isSheetExpanded, setIsSheetExpanded] = useState(false);
  const dragControls = useDragControls();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    const container = document.getElementById('bottom-sheet-container');
    if (container) {
      container.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [bookingStep, activeTab]);
  
  // Theme State
  
  const [fromLocation, setFromLocation] = useState('');
  const [toLocation, setToLocation] = useState('');
  const [rideDate, setRideDate] = useState<string>(() => getInitialDateTime().date);
  const [rideTimeHour, setRideTimeHour] = useState<string>(() => getInitialDateTime().hour);
  const [rideTimeMinute, setRideTimeMinute] = useState<string>(() => getInitialDateTime().minute);
  const [rideTimeAmPm, setRideTimeAmPm] = useState<string>(() => getInitialDateTime().ampm);
  const [rideType, setRideType] = useState('Intercity');
  const [numberOfPeople, setNumberOfPeople] = useState<number | ''>(1);
  const setBookingError = (msg: string) => { if (msg) toast.error(msg); };
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccessData, setBookingSuccessData] = useState<any>(null);

  // Vehicle Selection State
  const [selectedVehicle, setSelectedVehicle] = useState<string>('Swift Dzire');
  const [confirmCapacity, setConfirmCapacity] = useState(false);
  const [vehicleRatesMap, setVehicleRatesMap] = useState<Record<string, { name: string; capacity: number; quantity: number; pricingRules: VehiclePricingRules }>>({});

  const getRatesForVehicle = (vehicleName: string): VehiclePricingRules => {
    const key = (vehicleName || '').trim().toLowerCase();
    if (vehicleRatesMap[key]?.pricingRules) {
      return vehicleRatesMap[key].pricingRules;
    }
    return getDefaultPricingRules(vehicleName);
  };

  const displayVehicles = useMemo(() => {
    const result = [...AVAILABLE_VEHICLES];
    const existingKeys = new Set(result.map((v) => v.name.toLowerCase()));
    Object.values(vehicleRatesMap).forEach((m: { name: string; capacity: number; quantity: number; pricingRules: VehiclePricingRules }) => {
      if (!existingKeys.has(m.name.toLowerCase())) {
        existingKeys.add(m.name.toLowerCase());
        result.push({
          name: m.name,
          capacity: m.capacity || 7,
          quantity: m.quantity > 0 ? m.quantity : 1,
          lottieUrl: 'https://lottie.host/75a3a692-ae50-4dc3-8012-e684598abb73/zzjksJNlHK.lottie',
        });
      }
    });
    return result;
  }, [vehicleRatesMap]);

  // New Booking Fields
  const [tripType, setTripType] = useState('One-way');
  const [returnDate, setReturnDate] = useState<string>(() => getInitialDateTime().date);
  const [returnTimeHour, setReturnTimeHour] = useState<string>(() => getInitialDateTime().hour);
  const [returnTimeMinute, setReturnTimeMinute] = useState<string>(() => getInitialDateTime().minute);
  const [returnTimeAmPm, setReturnTimeAmPm] = useState<string>(() => getInitialDateTime().ampm);

  // Tour Fields
  const [destinations, setDestinations] = useState<string[]>(['']);
  const [activeDestinationIndex, setActiveDestinationIndex] = useState<number | null>(null);
  const [destinationSuggestions, setDestinationSuggestions] = useState<{ [key: number]: LocationData[] }>({});
  
  // Car Renting Fields
  const [numberOfDays, setNumberOfDays] = useState<number | ''>(1);
  const [numberOfCars, setNumberOfCars] = useState<number | ''>(1);
  
  // Shared
  const [estimatedKM, setEstimatedKM] = useState(0);
  const [estimatedPrice, setEstimatedPrice] = useState(0);
  const [isCalculatingDistance, setIsCalculatingDistance] = useState(false);
  const [availableRoutes, setAvailableRoutes] = useState<RouteOption[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState<number>(0);
  const [bookingFilter, setBookingFilter] = useState<string>('All');
  const [showCostBreakdown, setShowCostBreakdown] = useState(false);
  const [isAC, setIsAC] = useState(false);

  // Wedding Fields
  const [weddingDate, setWeddingDate] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [vehiclesRequired, setVehiclesRequired] = useState('1');
  const [decorationRequired, setDecorationRequired] = useState('No');

  // Airport Transfer Fields
  const [pickupType, setPickupType] = useState('Arrival');

  // Other Fields
  const [customRequirements, setCustomRequirements] = useState('');

  const [profileName, setProfileName] = useState(user?.name || '');
  const [profileEmail, setProfileEmail] = useState(user?.email || '');
  const [profilePhone, setProfilePhone] = useState('');
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const setProfileError = (msg: string) => { if (msg) toast.error(msg); };
  const setProfileSuccess = (msg: string) => { if (msg) toast.success(msg); };
  const [cancelMessage, setCancelMessage] = useState<{id: string, text: string, type: 'success' | 'error'} | null>(null);
  const [cancelModal, setCancelModal] = useState<{ isOpen: boolean, booking: any | null, refundInfo: any | null }>({ isOpen: false, booking: null, refundInfo: null });

  const calculateRefund = (rideDateStr: string, fareAmount: number, numberOfDays: number | string, paymentStatus?: string) => {
    if (paymentStatus !== 'Paid') {
      return { refundPercent: 100, refundAmount: 0, message: "No payment made, cancellation is free." };
    }

    let rideDate = parseRideDate(rideDateStr);
    
    if (isNaN(rideDate.getTime())) {
      return { refundPercent: 0, refundAmount: 0, message: "Could not determine ride date." };
    }
    
    const now = new Date();
    const diffInMs = rideDate.getTime() - now.getTime();
    const diffInHours = diffInMs / (1000 * 60 * 60);
    
    const days = typeof numberOfDays === 'number' ? numberOfDays : (parseInt(numberOfDays as string) || 1);
    const isMultiDay = days > 1;

    if (diffInHours < 24) {
      return { refundPercent: 0, refundAmount: 0, message: "No refund for cancellations within 24 hours of departure." };
    } else if (diffInHours >= 24 && diffInHours <= 72) {
      const percent = isMultiDay ? 25 : 50;
      return { refundPercent: percent, refundAmount: (fareAmount * percent) / 100, message: `${percent}% refund applied.` };
    } else {
      const percent = isMultiDay ? 50 : 85;
      return { refundPercent: percent, refundAmount: (fareAmount * percent) / 100, message: `${percent}% refund applied.` };
    }
  };
  const [expandedBookingId, setExpandedBookingId] = useState<string | null>(null);
  const [rebookModal, setRebookModal] = useState<{ isOpen: boolean, booking: any | null }>({ isOpen: false, booking: null });
  const [rebookDate, setRebookDate] = useState('');
  const [rebookTimeHour, setRebookTimeHour] = useState('12');
  const [rebookTimeMinute, setRebookTimeMinute] = useState('00');
  const [rebookTimeAmPm, setRebookTimeAmPm] = useState('AM');
  const [rebookLoading, setRebookLoading] = useState(false);
  const setRebookError = (msg: string) => { if (msg) toast.error(msg); };

  // Autocomplete State
  const [fromLocationData, setFromLocationData] = useState<LocationData | null>(null);
  const [toLocationData, setToLocationData] = useState<LocationData | null>(null);
  const [destinationData, setDestinationData] = useState<(LocationData | null)[]>([null]);
  const [fromSuggestions, setFromSuggestions] = useState<LocationData[]>([]);
  const [toSuggestions, setToSuggestions] = useState<LocationData[]>([]);
  const [showFromSuggestions, setShowFromSuggestions] = useState(false);
  const [showToSuggestions, setShowToSuggestions] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  // Check for pending route from homepage
  useEffect(() => {
    const pendingRouteStr = localStorage.getItem('pendingRoute');
    if (pendingRouteStr) {
      try {
        const pendingRoute = JSON.parse(pendingRouteStr);
        if (pendingRoute.from && pendingRoute.to) {
          setFromLocation(pendingRoute.from.displayName);
          setFromLocationData(pendingRoute.from);
          setToLocation(pendingRoute.to.displayName);
          setToLocationData(pendingRoute.to);
          
          // Clear it so it doesn't auto-fill next time
          localStorage.removeItem('pendingRoute');
        }
      } catch (e) {
        logger.error('Error parsing pending route', e);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('customerActiveTab', activeTab);
    if (activeTab === 'bookings' && user) {
      fetchBookings(true);
    }
  }, [activeTab]);

  const fetchVehicleRates = async () => {
    try {
      const res = await api.getVehicleRates();
      if (Array.isArray(res?.models)) {
        const nextMap: Record<string, { name: string; capacity: number; quantity: number; pricingRules: VehiclePricingRules }> = {};
        for (const m of res.models) {
          if (!m?.name) continue;
          nextMap[m.name.trim().toLowerCase()] = {
            name: m.name,
            capacity: m.capacity || 4,
            quantity: m.quantity ?? 1,
            pricingRules: parsePricingRules(m.pricingRules, m.name),
          };
        }
        setVehicleRatesMap(nextMap);
      }
    } catch {
      // Keep default rates silently
    }
  };

  useEffect(() => {
    fetchBookings();
    fetchVehicleRates();
    if (user) {
      fetchProfile();
    }

    const belongsToUser = (b: any) =>
      b?.userId === user?.id ||
      (user?.email && b?.userEmail && String(b.userEmail).toLowerCase() === String(user.email).toLowerCase());

    socket.on('booking:updated', (updatedBooking) => {
      if (belongsToUser(updatedBooking)) {
        setBookings(prev => prev.map(b => b.id === updatedBooking.id ? { ...b, ...updatedBooking } : b));
      }
    });

    socket.on('booking:created', (newBooking) => {
      if (belongsToUser(newBooking)) {
        setBookings(prev => (prev.some(b => b.id === newBooking.id) ? prev : [newBooking, ...prev]));
      }
    });

    socket.on('fleet:updated', () => {
      fetchVehicleRates();
    });

    return () => {
      socket.off('booking:updated');
      socket.off('booking:created');
      socket.off('fleet:updated');
    };
  }, [user?.id]);

  const locationAbortRef = React.useRef<AbortController | null>(null);

  const getInstantLocalMatches = (input: string): LocationData[] => {
    const q = input.trim().toLowerCase();
    if (q.length < 2) return [];
    return localLocations
      .filter((loc) => loc.name.toLowerCase().includes(q) || loc.state.toLowerCase().includes(q))
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(q);
        const bStarts = b.name.toLowerCase().startsWith(q);
        if (aStarts && !bStarts) return -1;
        if (!aStarts && bStarts) return 1;
        return 0;
      })
      .slice(0, 6)
      .map((loc) => ({
        name: loc.name,
        city: loc.name,
        state: loc.state,
        country: 'India',
        lat: loc.lat,
        lng: loc.lon,
        displayName: `${loc.name}, ${loc.state}`,
        primaryText: loc.name,
        secondaryText: `${loc.state}, India`,
      }));
  };

  const fetchRemoteSuggestions = useMemo(
    () =>
      debounce(async (input: string, setter: (s: LocationData[]) => void, currentRideType: string, instantMatches: LocationData[]) => {
        try {
          if (locationAbortRef.current) {
            locationAbortRef.current.abort();
          }
          locationAbortRef.current = new AbortController();
          const res = await fetch(
            `/api/location?q=${encodeURIComponent(input)}&rideType=${encodeURIComponent(currentRideType)}`,
            { signal: locationAbortRef.current.signal }
          );
          if (res.ok) {
            const data: LocationData[] = await res.json();
            const merged = new Map<string, LocationData>();
            for (const item of [...instantMatches, ...data]) {
              if (!merged.has(item.displayName)) {
                merged.set(item.displayName, item);
              }
            }
            setter(Array.from(merged.values()).slice(0, 10));
          }
        } catch (e: any) {
          if (e?.name !== 'AbortError') {
            logger.error('Failed to fetch location suggestions', e);
          }
        }
      }, 120),
    []
  );

  const fetchLocationSuggestions = React.useCallback(
    (input: string, setter: (s: LocationData[]) => void, currentRideType: string) => {
      if (!input || input.trim().length < 2) {
        setter([]);
        return;
      }
      const instant = getInstantLocalMatches(input);
      if (instant.length > 0) {
        setter(instant);
      }
      fetchRemoteSuggestions(input, setter, currentRideType, instant);
    },
    [fetchRemoteSuggestions]
  );

  useEffect(() => {
    if (showFromSuggestions) fetchLocationSuggestions(fromLocation, setFromSuggestions, rideType);
  }, [fromLocation, showFromSuggestions, fetchLocationSuggestions, rideType]);

  useEffect(() => {
    if (showToSuggestions) fetchLocationSuggestions(toLocation, setToSuggestions, rideType);
  }, [toLocation, showToSuggestions, fetchLocationSuggestions, rideType]);

  useEffect(() => {
    if (activeDestinationIndex !== null) {
      fetchLocationSuggestions(destinations[activeDestinationIndex], (suggestions) => {
        setDestinationSuggestions(prev => ({ ...prev, [activeDestinationIndex]: suggestions }));
      }, rideType);
    }
  }, [destinations, activeDestinationIndex, fetchLocationSuggestions, rideType]);

  useEffect(() => {
    if (tripType === 'Car Renting') {
      const days = Number(numberOfDays) || 1;
      const cars = Number(numberOfCars) || 1;
      const rules = getRatesForVehicle(selectedVehicle);
      setEstimatedPrice(days * rules.carRentPerDay * cars);
      return;
    }

    if (!fromLocation || fromLocation.trim().length < 2) {
      setEstimatedKM(0);
      setEstimatedPrice(0);
      return;
    }

    if (tripType !== 'Tour' && (!toLocation || toLocation.trim().length < 2)) {
      setEstimatedKM(0);
      setEstimatedPrice(0);
      return;
    }

    const validDestinations = destinations.filter(d => d.trim().length >= 2);
    if (tripType === 'Tour' && validDestinations.length === 0) {
      setEstimatedKM(0);
      setEstimatedPrice(0);
      return;
    }

    const calculateDistance = () => {
      setIsCalculatingDistance(true);
      try {
        const calculateLegDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
          const R = 6371; // Radius of the earth in km
          const dLat = (lat2 - lat1) * Math.PI / 180;
          const dLon = (lon2 - lon1) * Math.PI / 180;
          const a = 
            Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
            Math.sin(dLon/2) * Math.sin(dLon/2); 
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
          const straightLineDistance = R * c;
          return straightLineDistance * 1.3; // Add 30% for road curves
        };

        const seoniCoords = { lat: 22.0869, lng: 79.5433 };
        let totalDistance = 0;
        
        if (!fromLocationData) {
          setEstimatedKM(0);
          setEstimatedPrice(0);
          setIsCalculatingDistance(false);
          return;
        }

        let currentCoords = fromLocationData;

        let waypoints: LocationData[] = [];
        if (tripType === 'Tour') {
          waypoints = destinationData.filter((d): d is LocationData => d !== null);
          if (waypoints.length === 0) {
            setEstimatedKM(0);
            setEstimatedPrice(0);
            setIsCalculatingDistance(false);
            return;
          }
        } else {
          if (!toLocationData) {
            setEstimatedKM(0);
            setEstimatedPrice(0);
            setIsCalculatingDistance(false);
            return;
          }
          waypoints = [toLocationData];
        }

        let oneWayDistance = 0;
        const chosenRoute = availableRoutes[selectedRouteIndex];
        if (chosenRoute && chosenRoute.distanceKm > 0) {
          oneWayDistance = chosenRoute.distanceKm;
        } else {
          for (const wp of waypoints) {
            const legDist = calculateLegDistance(currentCoords.lat, currentCoords.lng, wp.lat, wp.lng);
            oneWayDistance += legDist;
            currentCoords = wp;
          }
        }

        // Always charge for going and coming back (Pickup to Drop * 2)
        totalDistance = oneWayDistance * 2;

        const rules = getRatesForVehicle(selectedVehicle);
        const perKmRate = getTripRatePerKm(rules, tripType);

        const basePrice = totalDistance * perKmRate;
        let finalPrice = Math.ceil(basePrice / 100) * 100;

        if (tripType === 'Wedding') {
          finalPrice *= parseInt(vehiclesRequired) || 1;
        } else if (tripType === 'Tour') {
          finalPrice *= Number(numberOfCars) || 1;
        }

        setEstimatedKM(parseFloat(oneWayDistance.toFixed(2)));
        setEstimatedPrice(finalPrice);
      } catch (error) {
        logger.error('Failed to calculate distance:', error);
        setEstimatedKM(0);
        setEstimatedPrice(0);
      } finally {
        setIsCalculatingDistance(false);
      }
    };

    const timeoutId = setTimeout(calculateDistance, 100);
    return () => clearTimeout(timeoutId);
  }, [fromLocationData, toLocationData, destinationData, tripType, numberOfDays, numberOfCars, isAC, vehiclesRequired, selectedVehicle, availableRoutes, selectedRouteIndex, vehicleRatesMap]);

  useEffect(() => {
    const peopleCount = Number(numberOfPeople) || 1;
    const fitting = displayVehicles
      .filter((v) => v.quantity > 0 && v.capacity >= peopleCount)
      .sort((a, b) => a.capacity - b.capacity);
    if (fitting.length > 0) {
      const current = displayVehicles.find((v) => v.name === selectedVehicle);
      if (!current || current.capacity < peopleCount) {
        setSelectedVehicle(fitting[0].name);
      }
    } else if (displayVehicles.length > 0) {
      const largest = [...displayVehicles].sort((a, b) => b.capacity - a.capacity)[0];
      setSelectedVehicle(largest.name);
    }
    setConfirmCapacity(false);
  }, [numberOfPeople, displayVehicles]);

  const fetchBookings = async (forceRefresh: boolean = false) => {
    try {
      if (user) {
        const data = await api.getBookings(user.id, false, forceRefresh, 1, 500);
        setBookings(Array.isArray(data) ? data : []);
      }
    } catch (error: any) {
      const msg = error?.message || '';
      if (msg === 'Failed to fetch') {
        console.warn('Network connection to server temporarily lost. Retrying later...');
      } else if (msg === 'Forbidden' || msg === 'Unauthorized') {
        toast.error('Session expired. Please sign in again.');
        logout();
        navigate('/login');
      } else {
        logger.error('Failed to fetch bookings:', error);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchProfile = async () => {
    try {
      if (user) {
        const data = await api.getUser(user.id);
        setProfileName(data.name);
        setProfileEmail(data.email);
        setProfilePhone(data.phone || '');
      }
    } catch (error: any) {
      const msg = error?.message || '';
      if (msg === 'Failed to fetch') {
        console.warn('Network connection to server temporarily lost. Retrying later...');
      } else if (msg === 'Forbidden' || msg === 'Unauthorized') {
        toast.error('Session expired. Please sign in again.');
        logout();
        navigate('/login');
      } else {
        logger.error('Failed to fetch profile:', error);
      }
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSuccess('');

    const nameError = validateName(profileName);
    if (nameError) {
      setProfileError(nameError);
      return;
    }

    const emailError = validateEmail(profileEmail, true);
    if (emailError) {
      setProfileError(emailError);
      return;
    }

    const phoneError = validatePhone(profilePhone);
    if (phoneError) {
      setProfileError(phoneError);
      return;
    }

    setProfileLoading(true);

    try {
      if (!user) return;
      await api.updateUser(user.id, {
        name: profileName,
        email: profileEmail,
        phone: profilePhone
      });
      
      // Update the user context so the Navbar reflects the new name
      login({
        ...user,
        name: profileName,
        email: profileEmail,
        phone: profilePhone
      });
      
      setProfileSuccess('Profile updated successfully');
      setIsEditingProfile(false);
    } catch (err: any) {
      setProfileError(err.message || 'Failed to update profile');
    } finally {
      setProfileLoading(false);
    }
  };

  const calculateHaltCharge = () => {
    if (tripType !== 'Round-trip' || !rideDate || !returnDate || !selectedVehicle) return 0;
    
    const start = parseRideDate(rideDate);
    const end = parseRideDate(returnDate);
    
    if (isNaN(start.getTime()) || isNaN(end.getTime())) return 0;
    
    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);
    
    const diffTime = end.getTime() - start.getTime();
    if (diffTime <= 0) return 0;
    
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const rules = getRatesForVehicle(selectedVehicle);
    return diffDays * rules.haltPerDay;
  };

  const resetForm = () => {
    setBookingStep(1);
    setIsSheetExpanded(false);
    setTripType('One-way');
    setFromLocation('');
    setFromLocationData(null);
    setToLocation('');
    setToLocationData(null);
    setDestinations(['']);
    setDestinationData([null]);
    setRideDate('');
    setRideTimeHour('12');
    setRideTimeMinute('00');
    setRideTimeAmPm('AM');
    setRideType('Intercity');
    setReturnDate('');
    setReturnTimeHour('12');
    setReturnTimeMinute('00');
    setReturnTimeAmPm('AM');
    setNumberOfDays(1);
    setNumberOfCars(1);
    setEstimatedKM(0);
    setWeddingDate('');
    setEventLocation('');
    setVehiclesRequired('1');
    setNumberOfPeople(1);
    setSelectedVehicle('Swift Dzire');
    setCustomRequirements('');
    setDecorationRequired('No');
    setPickupType('Arrival');
    setAcceptedTerms(false);
  };

  const handleBookRide = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (bookingStep < 3) {
      setBookingStep(bookingStep + 1);
      return;
    }

    setBookingError('');
    setBookingLoading(true);

    if (tripType === 'Wedding') {
      if (!weddingDate || !eventLocation) {
        setBookingError('Please fill in all wedding details (date and location).');
        setBookingLoading(false);
        return;
      }
      const wDate = parseRideDate(weddingDate);
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      if (wDate < now) {
        setBookingError('Wedding date cannot be in the past.');
        setBookingLoading(false);
        return;
      }
      const vehicles = parseInt(vehiclesRequired);
      if (isNaN(vehicles) || vehicles < 1 || vehicles > 10) {
        setBookingError('Number of vehicles must be between 1 and 10.');
        setBookingLoading(false);
        return;
      }
    } else if (tripType === 'Car Renting') {
      if (!rideDate) {
        setBookingError('Please fill in the date.');
        setBookingLoading(false);
        return;
      }
    } else {
      if (!fromLocation || (!toLocation && tripType !== 'Tour') || !rideDate) {
        setBookingError('Please fill in pickup, dropoff, and date.');
        setBookingLoading(false);
        return;
      }
      if (!fromLocationData || (!toLocationData && tripType !== 'Tour')) {
        setBookingError('Please select locations from the dropdown suggestions to calculate the fare.');
        setBookingLoading(false);
        return;
      }
      if (tripType === 'Round-trip' && !returnDate) {
        setBookingError('Please select a return date for round trip.');
        setBookingLoading(false);
        return;
      }
      if (tripType === 'Tour' && destinations.some(d => !d)) {
        setBookingError('Please fill in all destination cities.');
        setBookingLoading(false);
        return;
      }
      if (tripType === 'Tour' && destinationData.some(d => !d)) {
        setBookingError('Please select all destinations from the dropdown suggestions.');
        setBookingLoading(false);
        return;
      }
    }

    if (tripType === 'Car Renting') {
      const days = Number(numberOfDays) || 1;
      const cars = Number(numberOfCars) || 1;
      if (days < 1 || days > 30) {
        setBookingError('Number of days must be between 1 and 30.');
        setBookingLoading(false);
        return;
      }
      if (cars < 1 || cars > 10) {
        setBookingError('Number of vehicles must be between 1 and 10.');
        setBookingLoading(false);
        return;
      }
    }

    const peopleCount = Number(numberOfPeople) || 0;
    if (peopleCount < 1) {
      setBookingError('Number of people must be at least 1.');
      setBookingLoading(false);
      return;
    }

    try {
      if (!user) return;
      
      if (peopleCount > 22) {
        setBookingError('Please contact admin for custom arrangement.');
        setBookingLoading(false);
        return;
      }

      const vehicleObj = AVAILABLE_VEHICLES.find(v => v.name === selectedVehicle);
      if (vehicleObj) {
        if (vehicleObj.quantity <= 0) {
          setBookingError('The selected vehicle is currently unavailable.');
          setBookingLoading(false);
          return;
        }
        
        const requestedCars = tripType === 'Wedding' ? parseInt(vehiclesRequired) || 1 : (tripType === 'Tour' || tripType === 'Car Renting' ? Number(numberOfCars) || 1 : 1);
        if (requestedCars > vehicleObj.quantity) {
          setBookingError(`Only ${vehicleObj.quantity} ${vehicleObj.name}(s) available.`);
          setBookingLoading(false);
          return;
        }
      }
      
      if (vehicleObj && vehicleObj.capacity < peopleCount && !confirmCapacity && tripType !== 'Car Renting') {
        setBookingError('Please confirm that you want to proceed with a vehicle that may not accommodate all passengers.');
        setBookingLoading(false);
        return;
      }
      
      let finalEstimatedPrice = 0;
      const days = Number(numberOfDays) || 1;
      const cars = Number(numberOfCars) || 1;
      
      const rules = getRatesForVehicle(selectedVehicle);
      if (tripType === 'Car Renting') {
        finalEstimatedPrice = (days * rules.carRentPerDay * cars);
      } else {
        const perKmRate = getTripRatePerKm(rules, tripType);

        let fallbackPrice = estimatedKM * 2 * perKmRate;
        if (tripType === 'Wedding') {
          fallbackPrice *= parseInt(vehiclesRequired) || 1;
        } else if (tripType === 'Tour') {
          fallbackPrice *= cars;
        }
        finalEstimatedPrice = estimatedPrice || fallbackPrice;
      }

      let formattedRideDate = '';
      if (tripType === 'Wedding') {
        formattedRideDate = weddingDate;
      } else {
        formattedRideDate = `${rideDate} ${rideTimeHour}:${rideTimeMinute} ${rideTimeAmPm}`;
      }
      
      if (rideDate && tripType !== 'Wedding') {
        const depDate = parseRideDate(formattedRideDate);
        const now = new Date();
        if (depDate < now) {
          setBookingError('Departure date and time cannot be in the past.');
          setBookingLoading(false);
          return;
        }
      }

      let formattedReturnDate = '';

      if (tripType === 'Round-trip') {
        if (!returnDate) {
          setBookingError('Return date is required for round-trip');
          setBookingLoading(false);
          return;
        }
        const depDate = parseRideDate(`${rideDate} ${rideTimeHour}:${rideTimeMinute} ${rideTimeAmPm}`);
        const retDate = parseRideDate(`${returnDate} ${returnTimeHour}:${returnTimeMinute} ${returnTimeAmPm}`);
        if (retDate.getTime() === depDate.getTime()) {
          setBookingError('Departure Time cannot be same as Return Time, choose different Time');
          setBookingLoading(false);
          return;
        } else if (retDate < depDate) {
          setBookingError('Return date must be later than departure date');
          setBookingLoading(false);
          return;
        }
        formattedReturnDate = `${returnDate} ${returnTimeHour}:${returnTimeMinute} ${returnTimeAmPm}`;
        
        // Add halt charge for round-trip
        const haltCharge = calculateHaltCharge();
        finalEstimatedPrice += haltCharge;
      }

      const validDestinations = destinations.filter(d => d.trim() !== '');
      
      const selectedCoords = availableRoutes[selectedRouteIndex]?.coordinates || [];
      const sampledRouteCoords =
        selectedCoords.length > 120
          ? selectedCoords.filter((_, idx) => idx === 0 || idx === selectedCoords.length - 1 || idx % Math.ceil(selectedCoords.length / 120) === 0)
          : selectedCoords;
      const compactRouteGeometry = JSON.stringify(
        sampledRouteCoords.map((pt: any) =>
          Array.isArray(pt) ? [Number(pt[0].toFixed(4)), Number(pt[1].toFixed(4))] : pt
        )
      );

      const [newBooking] = await Promise.all([
        api.createBooking({
          userId: user.id,
          userName: user.name,
          userEmail: user.email,
          fromLocation,
          toLocation: tripType === 'Tour' ? 'N/A' : toLocation,
          destinations: tripType === 'Tour' ? JSON.stringify(validDestinations) : 'N/A',
          rideDate: formattedRideDate,
          tripType,
          returnDate: formattedReturnDate,
          rideType,
          numberOfPeople,
          fareAmount: finalEstimatedPrice,
          numberOfDays: tripType === 'Car Renting' ? days : 'N/A',
          numberOfCars: tripType === 'Car Renting' ? cars : (tripType === 'Tour' ? cars : 'N/A'),
          estimatedKM: tripType !== 'Car Renting' ? estimatedKM : 'N/A',
          suggestedVehicle: selectedVehicle,
          isAC,
          routeGeometry: compactRouteGeometry.length <= 40000 ? compactRouteGeometry : '[]',
          weddingDetails: tripType === 'Wedding' ? { weddingDate, eventLocation, vehiclesRequired, decorationRequired } : undefined,
          airportDetails: rideType === 'Airport Transfer' ? { pickupType } : undefined,
          customRequirements: rideType === 'Other' ? customRequirements : undefined
        }),
        new Promise(resolve => setTimeout(resolve, 3000))
      ]);

      setFromLocation('');
      setFromLocationData(null);
      setToLocation('');
      setToLocationData(null);
      setRideDate('');
      setRideTimeHour('12');
      setRideTimeMinute('00');
      setRideTimeAmPm('AM');
      setRideType('Intercity');
      setNumberOfPeople(1);
      
      // Reset new fields
      setTripType('One-way');
      setReturnDate('');
      setReturnTimeHour('12');
      setReturnTimeMinute('00');
      setReturnTimeAmPm('AM');
      setDestinations(['']);
      setDestinationData([null]);
      setNumberOfDays(1);
      setNumberOfCars(1);
      setEstimatedKM(0);
      setWeddingDate('');
      setEventLocation('');
      setVehiclesRequired('1');
      setDecorationRequired('No');
      setPickupType('Arrival');
      setCustomRequirements('');
      setAcceptedTerms(false);
      
      setBookingSuccessData(newBooking);
      
      // Force refresh bookings so newly booked Tour/ride appears immediately
      fetchBookings(true);
    } catch (err: any) {
      setBookingError(err.message || 'Failed to book ride');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleRebookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rebookModal.booking || !rebookDate) return;

    setRebookLoading(true);
    setRebookError('');

    try {
      const b = rebookModal.booking;
      const rideDate = parseRideDate(`${rebookDate} ${rebookTimeHour}:${rebookTimeMinute} ${rebookTimeAmPm}`);
      
      const now = new Date();
      if (rideDate < now) {
        setRebookError('New date and time cannot be in the past.');
        setRebookLoading(false);
        return;
      }

      const newBooking = {
        userId: user?.id,
        userName: user?.name,
        userEmail: user?.email,
        userPhone: user?.phone,
        tripType: b.tripType,
        fromLocation: b.fromLocation,
        toLocation: b.toLocation,
        destinations: b.destinations,
        rideDate: rideDate.toISOString(),
        numberOfPeople: b.numberOfPeople,
        suggestedVehicle: b.suggestedVehicle,
        isAC: b.isAC,
        distance: b.distance,
        fareAmount: b.fareAmount,
        rideStatus: 'Pending',
        paymentStatus: 'Pending',
      };

      const response = await api.createBooking(newBooking);
      setBookingSuccessData(response);
      setRebookModal({ isOpen: false, booking: null });
      setRebookDate('');
      setRebookTimeHour('12');
      setRebookTimeMinute('00');
      setRebookTimeAmPm('AM');
      setActiveTab('dashboard'); // Switch to dashboard to show success message
    } catch (error) {
      logger.error('Failed to rebook:', error);
      setRebookError('Failed to rebook ride. Please try again.');
    } finally {
      setRebookLoading(false);
    }
  };

  const handleCancel = async (id: string, refundInfo: any) => {
    setCancelMessage(null);
    
    // 1. Optimistic UI Update: Save previous state in case we need to revert
    const previousBookings = [...bookings];
    
    const payload: any = { rideStatus: "Cancelled" };
    payload.refundStatus = "No Refund";
    
    if (refundInfo && refundInfo.refundAmount > 0) {
      payload.refundAmount = refundInfo.refundAmount;
    } else {
      payload.refundAmount = 0;
    }

    // Instantly update the UI
    setBookings(prevBookings => prevBookings.map(b => {
      if (b.id === id) {
        return { ...b, rideStatus: "Cancelled", refundStatus: payload.refundStatus, refundAmount: payload.refundAmount };
      }
      return b;
    }));

    try {
      await api.updateBooking(id, payload);

      setCancelMessage({ id, text: "Ride cancelled successfully", type: 'success' });
      
      // Automatically update to Pending after 10 seconds if refund is applicable
      if (refundInfo && refundInfo.refundAmount > 0) {
        setTimeout(async () => {
          // Optimistic UI for the Pending update
          setBookings(prevBookings => prevBookings.map(b => {
            if (b.id === id) {
              return { ...b, refundStatus: "Pending" };
            }
            return b;
          }));
          
          try {
            await api.updateBooking(id, { refundStatus: "Pending" });
          } catch (err) {
            logger.error("Failed to automatically update refund status to Pending:", err);
            // We could revert here, but it's a background task, so we'll just fetch fresh data later
          }
        }, 10000);
      }

      setTimeout(() => {
        setCancelMessage(null);
      }, 3000);
    } catch (error: any) {
      logger.error("Error cancelling ride:", error);
      // Revert Optimistic Update
      setBookings(previousBookings);
      
      let errorMsg = "An error occurred while cancelling the ride. Please try again.";
      try {
        const parsed = JSON.parse(error.message);
        if (parsed.message) errorMsg = parsed.message;
        else if (parsed.error) errorMsg = parsed.error;
      } catch (e) {
        // Use generic error if not JSON
      }
      
      setCancelMessage({ id, text: errorMsg, type: 'error' });
    }
  };

  const canCancelRide = (rideDateStr: string, status: string) => {
    if (status === 'Cancelled' || status === 'Completed' || status === 'Ongoing') return false;
    
    let rideDate = parseRideDate(rideDateStr);

    if (isNaN(rideDate.getTime())) return false;
    
    const now = new Date();
    const diffInMs = rideDate.getTime() - now.getTime();
    const diffInHours = diffInMs / (1000 * 60 * 60);
    return diffInHours > 2;
  };

  const getStatusColor = (status: string, refundStatus?: string) => {
    if (status === 'Cancelled' && refundStatus === 'Processed') {
      return 'bg-purple-50 text-purple-600 border border-purple-100';
    }
    switch (status) {
      case 'Pending': return 'bg-yellow-50 text-yellow-600 border border-yellow-100';
      case 'Confirmed': return 'bg-indigo-50 text-indigo-600 border border-indigo-100';
      case 'Assigned': return 'bg-purple-50 text-purple-600 border border-purple-100';
      case 'Ongoing': return 'bg-blue-50 text-blue-600 border border-blue-100';
      case 'Completed': return 'bg-green-50 text-green-600 border border-green-100';
      case 'Cancelled': return 'bg-red-50 text-red-600 border border-red-100';
      default: return 'bg-gray-50 text-gray-600 border border-gray-100';
    }
  };

  const getPaymentColor = (status: string) => {
    return status === 'Paid' ? 'bg-green-50 text-green-600 border border-green-100' : 'bg-red-50 text-red-600 border border-red-100';
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    const firstName = profileName ? profileName.split(' ')[0] : 'Guest';
    if (hour < 12) return { prefix: 'Good Morning,', name: `${firstName}.`, greeting: `Good morning, ${firstName}.`, sub: `Traffic is light today.` };
    if (hour < 18) return { prefix: 'Good Afternoon,', name: `${firstName}.`, greeting: `Good afternoon, ${firstName}.`, sub: `Ready for your next journey?` };
    return { prefix: 'Good Evening,', name: `${firstName}.`, greeting: `Good evening, ${firstName}.`, sub: `Need a safe ride home?` };
  };

  const greetingData = getGreeting();

  const handleInputFocus = (e: React.FocusEvent<HTMLElement>) => {
    if (window.innerWidth > 640) return; // Only process on mobile screens

    // Allow keyboard to fully slide up before calculating viewport bounds
    setTimeout(() => {
      const container = document.getElementById('bottom-sheet-container');
      const target = e.target as HTMLElement;
      if (!container || !target) return;
      
      const targetRect = target.getBoundingClientRect();
      // visualViewport accurately reflects the screen height AFTER the software keyboard appears
      const viewportHeight = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      
      // Maintain a comfortable, small 60px gap between the keyboard and the input field
      // (This reduces the "flying up" behavior significantly while preventing keyboard overlap)
      const paddingAboveKeyboard = 60; 
      
      // Only scroll if the input is actively hidden behind the keyboard, or too close to it
      if (targetRect.bottom > (viewportHeight - paddingAboveKeyboard)) {
        // Calculate exactly how many pixels to scroll down
        const amountToScroll = targetRect.bottom - (viewportHeight - paddingAboveKeyboard);
        
        container.scrollBy({
          top: amountToScroll,
          behavior: 'smooth'
        });
      }
    }, 300); // 300ms matches standard iOS/Android keyboard slide-up animations
  };

  const resolveLocationForInput = async (
    text: string,
    currentData: LocationData | null,
    cachedSuggestions: LocationData[]
  ): Promise<LocationData | null> => {
    if (currentData) return currentData;
    const trimmed = text.trim();
    if (trimmed.length < 2) return null;
    if (cachedSuggestions && cachedSuggestions.length > 0) return cachedSuggestions[0];
    const instant = getInstantLocalMatches(trimmed);
    if (instant.length > 0) return instant[0];
    try {
      const res = await fetch(`/api/location?q=${encodeURIComponent(trimmed)}&rideType=${encodeURIComponent(rideType)}`);
      if (res.ok) {
        const data: LocationData[] = await res.json();
        if (data.length > 0) return data[0];
      }
    } catch {}
    return null;
  };

  const handleStep1Continue = async () => {
    if (!numberOfPeople || Number(numberOfPeople) < 1 || !Number.isInteger(Number(numberOfPeople))) {
      toast.error('Please enter a valid number of passengers.');
      return;
    }

    if (tripType === 'Car Renting') {
      if (!rideDate || !numberOfDays || !numberOfCars) {
        toast.error('Please select date, days, and number of vehicles.');
        return;
      }
      setBookingStep(2);
      return;
    }

    if (tripType === 'Wedding') {
      if (!weddingDate || !eventLocation || !vehiclesRequired) {
        toast.error('Please fill in wedding date, event location, and vehicles required.');
        return;
      }
      setBookingStep(2);
      return;
    }

    if (!rideDate) {
      toast.error('Please select a departure date.');
      return;
    }

    const resolvedFrom = await resolveLocationForInput(fromLocation, fromLocationData, fromSuggestions);
    if (!resolvedFrom) {
      toast.error('Please select a valid Pick-up location from suggestions.');
      return;
    }
    setFromLocation(resolvedFrom.displayName);
    setFromLocationData(resolvedFrom);

    if (tripType === 'Tour') {
      const resolvedDests: LocationData[] = [];
      for (let i = 0; i < destinations.length; i++) {
        const text = destinations[i];
        if (!text || text.trim().length < 2) {
          toast.error(`Please enter Destination ${i + 1}.`);
          return;
        }
        const resolved = await resolveLocationForInput(text, destinationData[i] || null, destinationSuggestions[i] || []);
        if (!resolved) {
          toast.error(`Could not find Destination ${i + 1}. Please pick a city from suggestions.`);
          return;
        }
        resolvedDests.push(resolved);
      }

      const allNames = [resolvedFrom.displayName, ...resolvedDests.map((d) => d.displayName)];
      for (let i = 1; i < allNames.length; i++) {
        if (allNames[i] === allNames[i - 1]) {
          toast.error('Two back-to-back stops in a tour cannot be the same location.');
          return;
        }
      }

      setDestinations(resolvedDests.map((d) => d.displayName));
      setDestinationData(resolvedDests);
      setBookingStep(2);
      return;
    }

    // One-way / Round-trip
    const resolvedTo = await resolveLocationForInput(toLocation, toLocationData, toSuggestions);
    if (!resolvedTo) {
      toast.error('Please select a valid Drop-off location from suggestions.');
      return;
    }
    if (resolvedFrom.displayName === resolvedTo.displayName) {
      toast.error('Pickup and drop-off locations cannot be the same.');
      return;
    }
    if (tripType === 'Round-trip' && !returnDate) {
      toast.error('Please select a return date.');
      return;
    }

    setToLocation(resolvedTo.displayName);
    setToLocationData(resolvedTo);
    setBookingStep(2);
  };

  const isNextDisabled = useMemo(() => {
    if (bookingStep !== 1) return false;

    if (!numberOfPeople || Number(numberOfPeople) < 1 || !Number.isInteger(Number(numberOfPeople))) return true;

    if (tripType === 'Car Renting') {
      return !rideDate || !numberOfDays || !numberOfCars;
    } else if (tripType === 'Wedding') {
      return !weddingDate || !eventLocation || !vehiclesRequired;
    } else if (tripType === 'Tour') {
      if (!fromLocation || fromLocation.trim().length < 2) return true;
      if (destinations.length === 0 || destinations.some((d) => !d || d.trim().length < 2)) return true;
      if (!rideDate) return true;
      return false;
    } else {
      if (!fromLocation || fromLocation.trim().length < 2) return true;
      if (!toLocation || toLocation.trim().length < 2) return true;
      if (!rideDate) return true;
      if (tripType === 'Round-trip' && !returnDate) return true;
      return false;
    }
  }, [bookingStep, tripType, fromLocation, toLocation, destinations, rideDate, returnDate, numberOfDays, numberOfCars, weddingDate, eventLocation, vehiclesRequired, numberOfPeople]);

  const previewFromLocation =
    fromLocationData || (fromLocation.trim().length >= 2 && fromSuggestions.length > 0 ? fromSuggestions[0] : null);
  const previewToLocation =
    toLocationData || (toLocation.trim().length >= 2 && toSuggestions.length > 0 ? toSuggestions[0] : null);
  const previewDestinations = destinationData.map(
    (d, i) => d || (destinationSuggestions[i] && destinationSuggestions[i].length > 0 ? destinationSuggestions[i][0] : null)
  );

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="min-h-[100dvh] w-full bg-[#E8F1FA] text-slate-900 relative overflow-x-hidden flex flex-col"
      >
        {/* Full-Screen OpenStreetMap Backdrop Behind Booking Card */}
        <div className="fixed inset-0 z-0 w-full h-full pt-16 opacity-100 pointer-events-auto">
          <InteractiveMap
            fromLocation={previewFromLocation}
            toLocation={previewToLocation}
            destinations={previewDestinations}
            isSheetExpanded={isSheetExpanded}
            selectedRouteIndex={selectedRouteIndex}
            onSelectRoute={(idx) => setSelectedRouteIndex(idx)}
            onRoutesLoaded={(loaded, shortestIdx) => {
              setAvailableRoutes(loaded);
              setSelectedRouteIndex(shortestIdx);
            }}
          />
        </div>

        {/* Sticky Top Navbar */}
        <Navbar />

        {/* Compact Floating Greeting Over Map */}
        <section className="relative z-10 w-full pt-5 pb-16 sm:pt-7 sm:pb-20 flex items-center justify-center pointer-events-none">
          <div className="text-center px-5 py-2.5 rounded-3xl bg-white/75 backdrop-blur-md border border-white/80 shadow-sm max-w-xl mx-4">
            <h1 className="text-2xl sm:text-3xl md:text-[38px] font-extrabold tracking-tight text-slate-900 leading-tight">
              {greetingData.prefix}{' '}
              <span className="text-blue-600 capitalize">{greetingData.name}</span>
            </h1>
            <p className="mt-1 text-sm sm:text-base font-semibold text-slate-700">
              {greetingData.sub}
            </p>
            <svg
              className="mx-auto mt-1 w-32 h-2.5 text-blue-600/80"
              viewBox="0 0 160 12"
              fill="none"
            >
              <path
                d="M4 9C48 2 112 2 156 9"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </section>

        {/* Main Stage: Left Photo Card + Center Booking Card + Right Trust Cards */}
        <main className="pointer-events-none relative z-20 flex-1 w-full max-w-[1400px] mx-auto px-3 sm:px-6 lg:px-8 -mt-12 sm:-mt-16 pb-24 sm:pb-20">
          <div className="flex items-center justify-center gap-6 xl:gap-8">
            {/* Left Tilted Scenic Photo Card (Desktop XL) */}
            <div className="pointer-events-auto hidden xl:block w-52 shrink-0 self-end mb-6">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl shadow-blue-950/20 border-4 border-white -rotate-3 hover:rotate-0 transition-transform duration-300 aspect-[4/3]">
                <img
                  src={travelRoadCard}
                  alt="Travel More Worry Less"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <p className="text-base font-extrabold leading-tight drop-shadow">
                    Travel More
                  </p>
                  <p className="text-sm font-semibold text-blue-100 leading-tight drop-shadow">
                    Worry Less...
                  </p>
                </div>
              </div>
            </div>

            {/* Center Floating Main Card */}
            <div
              id="bottom-sheet-container"
              className="pointer-events-auto relative w-full max-w-[760px] bg-white/88 backdrop-blur-xl rounded-[28px] shadow-[0_24px_60px_-15px_rgba(37,99,235,0.22)] border border-white/90 p-5 sm:p-8"
            >
              <AnimatePresence>
                {bookingLoading && <ConciergeLoading />}
              </AnimatePresence>

              {/* Card Header: Brand Badge + Title + Dashboard/Bookings Switcher */}
              {activeTab !== 'profile' && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-5 border-b border-slate-100">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/25 flex-shrink-0">
                      <Car className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                        {activeTab === 'bookings' ? 'My Bookings' : 'Book a Ride'}
                      </h2>
                      <p className="text-xs font-medium text-slate-500">
                        {activeTab === 'bookings'
                          ? 'Track & manage your upcoming journeys'
                          : 'Your journey, our priority'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 bg-slate-100/90 p-1.5 rounded-2xl border border-slate-200/70 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setActiveTab('dashboard')}
                      className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                        activeTab === 'dashboard'
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Car className="w-4 h-4" />
                      <span>Dashboard</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('bookings')}
                      className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                        activeTab === 'bookings'
                          ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Calendar className="w-4 h-4" />
                      <span>My Bookings</span>
                    </button>
                  </div>
                </div>
              )}

              <div>
          {activeTab === 'profile' ? (
            <div className="max-w-2xl mx-auto space-y-6">
              <div className="flex items-center justify-between mb-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Back to Book a Ride
                </button>
              </div>
              <LoyaltyCard bookingsCount={bookings.filter(b => b.rideStatus === 'Completed').length}  />
              <div className="relative overflow-hidden bg-slate-50/70 rounded-3xl p-6 border border-slate-200/80 shadow-sm">
                <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${isEditingProfile ? 'mb-6 pb-6 border-b border-slate-200' : ''}`}>
                  <div className="flex items-center gap-4">
                    <div className={`w-16 h-16 rounded-full flex items-center justify-center text-white font-bold text-2xl shadow-[0_4px_15px_rgba(37,99,235,0.4)] bg-gradient-to-br from-blue-600 to-indigo-700 ring-2 ring-white`}>
                      {profileName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <h3 className={`text-xl font-bold text-gray-900 tracking-tight`}>{profileName}</h3>
                      <p className={`text-xs text-gray-900/50 tracking-wider uppercase font-semibold mt-0.5`}>Customer</p>
                    </div>
                  </div>
                  {!isEditingProfile && (
                    <button
                      onClick={() => setIsEditingProfile(true)}
                      className={`text-xs font-semibold uppercase tracking-wider px-5 py-2 rounded-xl transition-all text-slate-800 border border-slate-200 bg-white hover:bg-slate-50 shadow-sm transform active:scale-95 w-full sm:w-auto mt-2 sm:mt-0`}
                    >
                      Edit Profile
                    </button>
                  )}
                </div>
                
                {isEditingProfile ? (
                  <form onSubmit={handleUpdateProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="profileName" className="block text-[10px] font-bold mb-1.5 text-gray-900/50 tracking-wider uppercase">Name</label>
                        <input
                          type="text"
                          id="profileName"
                          required
                          value={profileName}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (/^[a-zA-Z\s]*$/.test(val)) {
                              setProfileName(val);
                            }
                          }}
                          onFocus={handleInputFocus}
                          className="block w-full border border-slate-200 bg-white text-gray-900 rounded-xl shadow-sm py-2.5 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 sm:text-sm transition-all"
                        />
                      </div>
                      <div>
                        <label htmlFor="profilePhone" className="block text-[10px] font-bold mb-1.5 text-gray-900/50 tracking-wider uppercase">Phone</label>
                        <input
                          type="tel"
                          id="profilePhone"
                          value={profilePhone}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '');
                            if (val.length <= 10) {
                              setProfilePhone(val);
                            }
                          }}
                          onFocus={handleInputFocus}
                          className="block w-full border border-slate-200 bg-white text-gray-900 rounded-xl shadow-sm py-2.5 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 sm:text-sm transition-all"
                        />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="profileEmail" className="block text-[10px] font-bold mb-1.5 text-gray-900/50 tracking-wider uppercase">Email</label>
                      <input
                        type="email"
                        id="profileEmail"
                        required
                        value={profileEmail}
                        onChange={(e) => setProfileEmail(e.target.value)}
                        onFocus={handleInputFocus}
                        className="block w-full border border-slate-200 bg-slate-100 rounded-xl shadow-sm py-2.5 px-3 focus:outline-none sm:text-sm transition-all text-gray-900/50 cursor-not-allowed"
                        disabled
                      />
                    </div>
                    <div className="flex space-x-3 pt-3">
                      <button
                        type="button"
                        onClick={() => setIsEditingProfile(false)}
                        className="flex-1 py-2.5 px-4 border border-slate-200 rounded-xl shadow-sm text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 transition-all transform active:scale-95"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={profileLoading}
                        className="flex-1 py-2.5 px-4 rounded-xl shadow-md shadow-blue-500/25 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:outline-none transform active:scale-95 transition-all disabled:opacity-50"
                      >
                        {profileLoading ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 mt-6">
                    <div>
                      <p className="text-[10px] font-bold text-gray-900/50 tracking-wider uppercase mb-1">Email</p>
                      <p className="text-sm text-gray-900 font-medium">{profileEmail}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-gray-900/50 tracking-wider uppercase mb-1">Phone</p>
                      <p className="text-sm text-gray-900 font-medium">{profilePhone || 'Not provided'}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : activeTab === 'dashboard' ? (
            <div className="flex flex-col gap-5">
                {/* Stepper Indicator shown on Step 2 and Step 3 */}
                {bookingStep > 1 && (
                  <div className="flex items-center justify-between bg-blue-50/80 border border-blue-100 rounded-2xl px-4 py-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-700">
                      Step {bookingStep} of 3 &middot; {bookingStep === 2 ? 'Select Vehicle' : 'Review & Confirm'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {[1, 2, 3].map((step) => (
                        <div key={step} className="flex items-center">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                              bookingStep === step
                                ? 'bg-blue-600 text-white shadow-sm'
                                : bookingStep > step
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-white text-slate-400 border border-slate-200'
                            }`}
                          >
                            {bookingStep > step ? <CheckCircle className="w-3.5 h-3.5" /> : step}
                          </div>
                          {step < 3 && (
                            <div className={`w-5 h-0.5 mx-1 rounded-full ${bookingStep > step ? 'bg-emerald-400' : 'bg-slate-200'}`} />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Book a Ride Form */}
                <div className="relative">
                <AnimatePresence mode="wait">
                    <motion.form 
                      id="booking-form"
                      key={`form-step-${bookingStep}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ type: "spring", stiffness: 320, damping: 28 }}
                      onSubmit={handleBookRide} 
                      className="space-y-5"
                    >
                      
                      {bookingStep === 1 && (
                        <>
                          {/* Trip Type Pills */}
                          <div className="flex flex-wrap gap-2">
                            {[
                              { type: 'One-way', icon: Car },
                              { type: 'Round-trip', icon: ArrowLeftRight },
                              { type: 'Tour', icon: Palmtree },
                              { type: 'Car Renting', icon: KeyRound },
                              { type: 'Wedding', icon: Heart },
                            ].map(({ type, icon: Icon }) => {
                              const isActive = tripType === type;
                              return (
                                <button
                                  key={type}
                                  type="button"
                                  onClick={() => setTripType(type)}
                                  className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                                    isActive
                                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                                      : 'bg-slate-100/90 text-slate-700 hover:bg-blue-50 hover:text-blue-700 border border-slate-200/70'
                                  }`}
                                >
                                  <Icon className="w-4 h-4" />
                                  <span>{type}</span>
                                </button>
                              );
                            })}
                          </div>

                      {tripType !== 'Car Renting' && (
                        <div className="relative flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                          <div className="relative flex-1">
                            <label htmlFor="fromLocation" className="flex items-center gap-1.5 text-[11px] font-bold mb-1.5 text-slate-600 tracking-wider uppercase">
                              <MapPin className="w-3.5 h-3.5 text-blue-600" />
                              Pick-up Location
                            </label>
                            <div className="relative">
                              <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                id="fromLocation"
                                required={tripType !== 'Car Renting'}
                                value={fromLocation}
                                onChange={(e) => {
                                  setFromLocation(e.target.value);
                                  setFromLocationData(null);
                                  setShowFromSuggestions(true);
                                }}
                                onFocus={(e) => {
                                  setShowFromSuggestions(true);
                                  handleInputFocus(e);
                                }}
                                onBlur={() => {
                                  setTimeout(() => {
                                    if (!fromLocationData && fromSuggestions.length > 0 && fromLocation.length > 0) {
                                      setFromLocation(fromSuggestions[0].displayName);
                                      setFromLocationData(fromSuggestions[0]);
                                    }
                                    setShowFromSuggestions(false);
                                  }, 200);
                                }}
                                className="block w-full bg-slate-50/70 border border-slate-200 rounded-xl py-3 pl-10 pr-4 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-sm font-medium"
                                placeholder="Source City"
                                autoComplete="off"
                              />
                            </div>
                            {showFromSuggestions && fromSuggestions.length > 0 && (
                              <ul className="absolute z-50 mt-2 w-full bg-white border border-slate-200 shadow-2xl max-h-60 rounded-xl py-2 text-sm overflow-auto focus:outline-none">
                                {fromSuggestions.map((loc, idx) => (
                                  <li
                                    key={idx}
                                    className="text-slate-700 cursor-pointer select-none relative py-2.5 pl-3 pr-4 hover:bg-blue-50 transition-colors"
                                    onMouseDown={(e) => {
                                      e.preventDefault();
                                      setFromLocation(loc.displayName);
                                      setFromLocationData(loc);
                                      setShowFromSuggestions(false);
                                    }}
                                  >
                                    <div className="flex items-center">
                                      <MapPin className="h-4 w-4 text-blue-500 mr-2 flex-shrink-0" />
                                      <div className="flex flex-col">
                                        <span className="font-semibold truncate text-slate-900">{loc.primaryText || loc.displayName}</span>
                                        {loc.secondaryText && (
                                          <span className="text-xs text-slate-400 truncate">{loc.secondaryText}</span>
                                        )}
                                      </div>
                                    </div>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          
                          {tripType !== 'Tour' && (
                            <>
                              <div className="relative z-10 flex items-center justify-center -my-2 sm:my-0 sm:pb-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    const tempLoc = fromLocation;
                                    const tempData = fromLocationData;
                                    setFromLocation(toLocation);
                                    setFromLocationData(toLocationData);
                                    setToLocation(tempLoc);
                                    setToLocationData(tempData);
                                  }}
                                  className="bg-white text-blue-600 w-9 h-9 rounded-full hover:bg-blue-50 transition-all shadow-md border border-slate-200 flex items-center justify-center active:scale-95 cursor-pointer"
                                  title="Swap locations"
                                >
                                  <ArrowLeftRight className="h-4 w-4" />
                                </button>
                              </div>
                              <div className="relative flex-1">
                                <label htmlFor="toLocation" className="flex items-center gap-1.5 text-[11px] font-bold mb-1.5 text-slate-600 tracking-wider uppercase">
                                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                                  Drop-off Location
                                </label>
                                <div className="relative">
                                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type="text"
                                    id="toLocation"
                                    required={tripType !== 'Tour' && tripType !== 'Car Renting'}
                                    value={toLocation}
                                    onChange={(e) => {
                                      setToLocation(e.target.value);
                                      setToLocationData(null);
                                      setShowToSuggestions(true);
                                    }}
                                    onFocus={(e) => {
                                      setShowToSuggestions(true);
                                      handleInputFocus(e);
                                    }}
                                    onBlur={() => {
                                      setTimeout(() => {
                                        if (!toLocationData && toSuggestions.length > 0 && toLocation.length > 0) {
                                          setToLocation(toSuggestions[0].displayName);
                                          setToLocationData(toSuggestions[0]);
                                        }
                                        setShowToSuggestions(false);
                                      }, 200);
                                    }}
                                    className="block w-full bg-slate-50/70 border border-slate-200 rounded-xl py-3 pl-10 pr-4 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-sm font-medium"
                                    placeholder="Destination City"
                                    autoComplete="off"
                                  />
                                </div>
                                {showToSuggestions && toSuggestions.length > 0 && (
                                  <ul className="absolute z-50 mt-2 w-full bg-white border border-slate-200 shadow-2xl max-h-60 rounded-xl py-2 text-sm overflow-auto focus:outline-none">
                                    {toSuggestions.map((loc, idx) => (
                                      <li
                                        key={idx}
                                        className="text-slate-700 cursor-pointer select-none relative py-2.5 pl-3 pr-4 hover:bg-blue-50 transition-colors"
                                        onMouseDown={(e) => {
                                          e.preventDefault();
                                          setToLocation(loc.displayName);
                                          setToLocationData(loc);
                                          setShowToSuggestions(false);
                                        }}
                                      >
                                        <div className="flex items-center">
                                          <MapPin className="h-4 w-4 text-blue-500 mr-2 flex-shrink-0" />
                                          <div className="flex flex-col">
                                            <span className="font-semibold truncate text-slate-900">{loc.primaryText || loc.displayName}</span>
                                            {loc.secondaryText && (
                                              <span className="text-xs text-slate-400 truncate">{loc.secondaryText}</span>
                                            )}
                                          </div>
                                        </div>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                      {tripType !== 'Car Renting' && tripType !== 'Tour' && fromLocationData && toLocationData && fromLocationData.displayName === toLocationData.displayName && (
                        <p className="text-xs font-medium text-amber-600 flex items-center gap-1.5">
                          <Info className="w-4 h-4" /> Pickup and drop-off locations cannot be the same.
                        </p>
                      )}

                      {tripType !== 'Car Renting' && availableRoutes.length > 1 && (
                        <div className="bg-blue-50/70 border border-blue-100 rounded-2xl p-3">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-2 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-blue-600" />
                            Available Routes (Select shortest to save fare)
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {availableRoutes.map((route, idx) => {
                              const isShortest = route.distanceKm === Math.min(...availableRoutes.map(r => r.distanceKm));
                              const isSelected = selectedRouteIndex === idx;
                              const hrs = Math.floor(route.durationMin / 60);
                              const mins = route.durationMin % 60;
                              const timeStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  onClick={() => setSelectedRouteIndex(idx)}
                                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                                    isSelected
                                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
                                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-blue-50'
                                  }`}
                                >
                                  <span>Route {idx + 1}: {route.distanceKm} km ({timeStr})</span>
                                  {isShortest && (
                                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                      isSelected ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
                                    }`}>
                                      Shortest
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                  <AnimatePresence>
                    {tripType === 'Tour' && (
                      <motion.div
                        key="tour-destinations"
                        initial={{ opacity: 0, y: -10, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: -10, height: 0 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-4"
                      >
                        {destinations.map((dest, index) => (
                          <div key={index} className="flex flex-col gap-1">
                            <div className="flex gap-2 items-end">
                              <div className="flex-grow relative">
                                <label className="flex items-center gap-1.5 text-[11px] font-bold mb-1.5 text-slate-600 tracking-wider uppercase">
                                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                                  Destination {index + 1}
                                </label>
                                <div className="relative">
                                  <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  <input
                                    type="text"
                                    required
                                    value={dest}
                                    onChange={(e) => {
                                      const newDests = [...destinations];
                                      newDests[index] = e.target.value;
                                      setDestinations(newDests);

                                      const newData = [...destinationData];
                                      newData[index] = null;
                                      setDestinationData(newData);

                                      setActiveDestinationIndex(index);
                                    }}
                                    onFocus={(e) => {
                                      setActiveDestinationIndex(index);
                                      handleInputFocus(e);
                                    }}
                                    onBlur={() => {
                                      setTimeout(() => {
                                        if (!destinationData[index] && destinationSuggestions[index] && destinationSuggestions[index].length > 0 && destinations[index].length > 0) {
                                          const newDestinations = [...destinations];
                                          newDestinations[index] = destinationSuggestions[index][0].displayName;
                                          setDestinations(newDestinations);

                                          const newData = [...destinationData];
                                          newData[index] = destinationSuggestions[index][0];
                                          setDestinationData(newData);
                                        }
                                        setActiveDestinationIndex(null);
                                      }, 200);
                                    }}
                                    className="block w-full bg-slate-50/70 border border-slate-200 rounded-xl py-3 pl-10 pr-4 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-sm font-medium"
                                    placeholder={`Destination ${index + 1}`}
                                    autoComplete="off"
                                  />
                                </div>
                              {activeDestinationIndex === index && destinationSuggestions[index] && destinationSuggestions[index].length > 0 && (
                                <ul className="absolute z-50 mt-2 w-full bg-white border border-slate-200 shadow-2xl max-h-60 rounded-xl py-2 text-sm overflow-auto focus:outline-none">
                                  {destinationSuggestions[index].map((loc, idx) => (
                                    <li
                                      key={idx}
                                      className="text-slate-700 cursor-pointer select-none relative py-2.5 pl-3 pr-4 hover:bg-blue-50 transition-colors"
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        const newDests = [...destinations];
                                        newDests[index] = loc.displayName;
                                        setDestinations(newDests);

                                        const newData = [...destinationData];
                                        newData[index] = loc;
                                        setDestinationData(newData);

                                        setActiveDestinationIndex(null);
                                      }}
                                    >
                                      <div className="flex items-center">
                                        <MapPin className="h-4 w-4 text-blue-500 mr-2 flex-shrink-0" />
                                        <div className="flex flex-col">
                                          <span className="font-semibold truncate text-slate-900">{loc.primaryText || loc.displayName}</span>
                                          {loc.secondaryText && (
                                            <span className="text-xs text-slate-400 truncate">{loc.secondaryText}</span>
                                          )}
                                        </div>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                            {index > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDestinations(destinations.filter((_, i) => i !== index));
                                  setDestinationData(destinationData.filter((_, i) => i !== index));
                                  const newSuggestions: { [key: number]: LocationData[] } = {};
                                  Object.keys(destinationSuggestions).forEach((key) => {
                                    const k = parseInt(key);
                                    if (k < index) {
                                      newSuggestions[k] = destinationSuggestions[k];
                                    } else if (k > index) {
                                      newSuggestions[k - 1] = destinationSuggestions[k];
                                    }
                                  });
                                  setDestinationSuggestions(newSuggestions);
                                }}
                                className="px-3.5 py-3 bg-red-50 text-red-600 border border-red-200 rounded-xl hover:bg-red-100 text-xs font-semibold transition-colors cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                        <button
                          type="button"
                          onClick={() => {
                            setDestinations([...destinations, '']);
                            setDestinationData([...destinationData, null]);
                          }}
                          className="mt-1 text-xs sm:text-sm text-blue-600 font-semibold hover:text-blue-700 transition-colors cursor-pointer"
                        >
                          + Add another destination
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                  
                  <div>
                    <label htmlFor="rideDate" className="flex items-center gap-1.5 text-[11px] font-bold mb-1.5 text-slate-600 tracking-wider uppercase">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      {tripType === 'Car Renting' ? 'When do you want the vehicle? (Date & Time)' : tripType === 'Round-trip' ? 'Departure Date & Time' : 'Date & Time'}
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="relative">
                        <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="date"
                          id="rideDate"
                          required
                          value={rideDate}
                          onChange={(e) => setRideDate(e.target.value)}
                          min={new Date().toISOString().split('T')[0]}
                          onFocus={(e) => {
                            handleInputFocus(e as any);
                          }}
                          onClick={(e) => {
                            try {
                              if ('showPicker' in e.target) (e.target as any).showPicker();
                            } catch {}
                          }}
                          className="block w-full bg-slate-50/70 border border-slate-200 rounded-xl py-3 pl-10 pr-4 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-sm font-medium"
                        />
                      </div>
                      <div className="flex gap-2 items-center">
                        <div className="relative flex-1">
                          <select
                            aria-label="Departure Hour"
                            value={rideTimeHour}
                            onChange={(e) => setRideTimeHour(e.target.value)}
                            className="block w-full bg-slate-50/70 border border-slate-200 rounded-xl py-3 pl-3 pr-6 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-sm font-semibold appearance-none text-center"
                          >
                            {Array.from({ length: 12 }, (_, i) => i + 1).map(h => (
                              <option key={h} value={h.toString().padStart(2, '0')}>{h.toString().padStart(2, '0')}</option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                        <span className="text-slate-400 font-bold">:</span>
                        <div className="relative flex-1">
                          <select
                            aria-label="Departure Minute"
                            value={rideTimeMinute}
                            onChange={(e) => setRideTimeMinute(e.target.value)}
                            className="block w-full bg-slate-50/70 border border-slate-200 rounded-xl py-3 pl-3 pr-6 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-sm font-semibold appearance-none text-center"
                          >
                            {['00', '15', '30', '45'].map(m => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                        <div className="relative flex-1">
                          <select
                            aria-label="Departure AM or PM"
                            value={rideTimeAmPm}
                            onChange={(e) => setRideTimeAmPm(e.target.value)}
                            className="block w-full bg-slate-50/70 border border-slate-200 rounded-xl py-3 pl-2.5 pr-6 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-sm font-semibold appearance-none text-center"
                          >
                            <option value="AM">AM</option>
                            <option value="PM">PM</option>
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>
                    </div>
                  </div>

                  <AnimatePresence>
                    {tripType === 'Round-trip' && (
                      <motion.div
                        key="round-trip-return"
                        initial={{ opacity: 0, y: -10, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: -10, height: 0 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        className="overflow-hidden"
                      >
                        <label htmlFor="returnDate" className="block text-xs font-semibold mt-4 mb-2 text-gray-900/50 tracking-wider uppercase">Return Date & Time</label>
                        <div className="mt-1 flex flex-wrap gap-3">
                          <input
                            type="date"
                            id="returnDate"
                            required={tripType === 'Round-trip'}
                            value={returnDate}
                            onChange={(e) => setReturnDate(e.target.value)}
                            min={rideDate || new Date().toISOString().split('T')[0]}
                            onFocus={(e) => {
                              handleInputFocus(e as any);
                            }}
                            onClick={(e) => {
                              try {
                                if ('showPicker' in e.target) (e.target as any).showPicker();
                              } catch {}
                            }}
                            className="block w-full sm:flex-1 min-w-[150px] bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] rounded-xl py-3 px-4 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all sm:text-sm dark:[color-scheme:dark]"
                          />
                          <div className="flex gap-2 items-center flex-1 min-w-[240px]">
                            <select
                              value={returnTimeHour}
                              onChange={(e) => setReturnTimeHour(e.target.value)}
                              className="block w-full flex-1 bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] rounded-xl py-3 px-3 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all sm:text-sm appearance-none text-center"
                            >
                              {Array.from({ length: 12 }, (_, i) => i + 1).map(h => (
                                <option key={h} value={h.toString().padStart(2, '0')} className="bg-white text-gray-900">{h.toString().padStart(2, '0')}</option>
                              ))}
                            </select>
                            <span className="flex items-center font-bold text-gray-900/30">:</span>
                            <select
                              value={returnTimeMinute}
                              onChange={(e) => setReturnTimeMinute(e.target.value)}
                              className="block w-full flex-1 bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] rounded-xl py-3 px-3 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all sm:text-sm appearance-none text-center"
                            >
                              {['00', '15', '30', '45'].map(m => (
                                <option key={m} value={m} className="bg-white text-gray-900">{m}</option>
                              ))}
                            </select>
                            <select
                              value={returnTimeAmPm}
                              onChange={(e) => setReturnTimeAmPm(e.target.value)}
                              className="block w-full flex-1 bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] rounded-xl py-3 px-3 text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all sm:text-sm appearance-none text-center"
                            >
                              <option value="AM" className="bg-white text-gray-900">AM</option>
                              <option value="PM" className="bg-white text-gray-900">PM</option>
                            </select>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {tripType === 'Car Renting' && (
                      <motion.div
                        key="car-renting-fields"
                        initial={{ opacity: 0, y: -10, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: -10, height: 0 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        className="space-y-4 overflow-hidden mt-4"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="numberOfDays" className="block text-xs font-semibold mb-2 text-gray-900/50 tracking-wider uppercase">Number of Days</label>
                            <input
                              type="number"
                              id="numberOfDays"
                              required={tripType === 'Car Renting'}
                              min="1"
                              max="30"
                              value={numberOfDays}
                              onChange={(e) => setNumberOfDays(e.target.value === '' ? '' : parseInt(e.target.value))}
                              onFocus={handleInputFocus}
                              className="mt-1 block w-full bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] rounded-xl py-3 px-4 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all sm:text-sm"
                            />
                          </div>
                          <div>
                            <label htmlFor="numberOfCars" className="block text-xs font-semibold mb-2 text-gray-900/50 tracking-wider uppercase">Number of Vehicles</label>
                            <input
                              type="number"
                              id="numberOfCars"
                              required={tripType === 'Car Renting'}
                              min="1"
                              max={AVAILABLE_VEHICLES.find(v => v.name === selectedVehicle)?.quantity || 10}
                              value={numberOfCars}
                              onChange={(e) => setNumberOfCars(e.target.value === '' ? '' : parseInt(e.target.value))}
                              onFocus={handleInputFocus}
                              className="mt-1 block w-full bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] rounded-xl py-3 px-4 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all sm:text-sm"
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}


                    {tripType === 'Wedding' && (
                      <motion.div
                        key="wedding-fields"
                        initial={{ opacity: 0, y: -10, height: 0 }}
                        animate={{ opacity: 1, y: 0, height: 'auto' }}
                        exit={{ opacity: 0, y: -10, height: 0 }}
                        transition={{ type: "spring", stiffness: 400, damping: 30 }}
                        className="space-y-4 overflow-hidden mt-4"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="weddingDate" className="block text-xs font-semibold mb-2 text-gray-900/50 tracking-wider uppercase">Wedding Date</label>
                            <input
                              type="date"
                              id="weddingDate"
                              required={tripType === 'Wedding'}
                              value={weddingDate}
                              onChange={(e) => setWeddingDate(e.target.value)}
                              min={new Date().toISOString().split('T')[0]}
                              onFocus={(e) => {
                                handleInputFocus(e as any);
                              }}
                              onClick={(e) => {
                                try {
                                  if ('showPicker' in e.target) (e.target as any).showPicker();
                                } catch {}
                              }}
                              className="mt-1 block w-full bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] rounded-xl py-3 px-4 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all sm:text-sm dark:[color-scheme:dark]"
                            />
                          </div>
                          <div>
                            <label htmlFor="eventLocation" className="block text-xs font-semibold mb-2 text-gray-900/50 tracking-wider uppercase">Event Location</label>
                            <input
                              type="text"
                              id="eventLocation"
                              required={tripType === 'Wedding'}
                              value={eventLocation}
                              onChange={(e) => setEventLocation(e.target.value)}
                              onFocus={handleInputFocus}
                              placeholder="e.g., Grand Hotel, City Center"
                              className="mt-1 block w-full bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] rounded-xl py-3 px-4 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all sm:text-sm"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="vehiclesRequired" className="block text-xs font-semibold mb-2 text-gray-900/50 tracking-wider uppercase">Vehicles Required</label>
                            <input
                              type="number"
                              id="vehiclesRequired"
                              required={tripType === 'Wedding'}
                              min="1"
                              max="10"
                              value={vehiclesRequired}
                              onChange={(e) => setVehiclesRequired(e.target.value)}
                              onFocus={handleInputFocus}
                              className="mt-1 block w-full bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] rounded-xl py-3 px-4 text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all sm:text-sm"
                            />
                          </div>
                          <div>
                            <label htmlFor="decorationRequired" className="block text-xs font-semibold mb-2 text-gray-900/50 tracking-wider uppercase">Decoration Required?</label>
                            <select
                              id="decorationRequired"
                              value={decorationRequired}
                              onChange={(e) => setDecorationRequired(e.target.value)}
                              className="mt-1 block w-full bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 shadow-[inset_0_2px_4px_rgba(0,0,0,0.2)] rounded-xl py-3 px-4 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 transition-all sm:text-sm appearance-none"
                            >
                              <option value="No" className="bg-white text-gray-900">No</option>
                              <option value="Yes" className="bg-white text-gray-900">Yes</option>
                            </select>
                          </div>
                        </div>
                      </motion.div>
                    )}

                  </AnimatePresence>
                  
                  {tripType !== 'Car Renting' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {tripType !== 'Wedding' && (
                        <div>
                          <label htmlFor="rideType" className="flex items-center gap-1.5 text-[11px] font-bold mb-1.5 text-slate-600 tracking-wider uppercase">
                            <Car className="w-3.5 h-3.5 text-blue-600" />
                            Ride Type
                          </label>
                          <div className="relative">
                            <Car className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <select
                              id="rideType"
                              required
                              value={rideType}
                              onChange={(e) => setRideType(e.target.value)}
                              onFocus={handleInputFocus}
                              className="block w-full bg-slate-50/70 border border-slate-200 rounded-xl py-3 pl-10 pr-9 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-sm font-medium appearance-none text-left"
                            >
                              <option value="Intercity">Intercity</option>
                              <option value="Airport Transfer">Airport Transfer</option>
                              <option value="Other">Other</option>
                            </select>
                            <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>
                      )}

                      <div className={tripType === 'Wedding' ? 'md:col-span-2' : ''}>
                        <label htmlFor="numberOfPeople" className="flex items-center gap-1.5 text-[11px] font-bold mb-1.5 text-slate-600 tracking-wider uppercase">
                          <Users className="w-3.5 h-3.5 text-blue-600" />
                          Number of People
                        </label>
                        <div className="relative">
                          <Users className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="number"
                            id="numberOfPeople"
                            required
                            min="1"
                            max="50"
                            value={numberOfPeople}
                            onChange={(e) => setNumberOfPeople(e.target.value === '' ? '' : parseInt(e.target.value))}
                            onFocus={handleInputFocus}
                            className="block w-full bg-slate-50/70 border border-slate-200 rounded-xl py-3 pl-10 pr-4 text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-sm font-medium"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                        </>
                      )}

                      {bookingStep === 2 && (() => {
                        const peopleCount = Number(numberOfPeople) || 1;
                        const maxFleetCap = Math.max(...displayVehicles.map(v => v.capacity), 0);
                        const eligibleVehicles =
                          tripType === 'Car Renting'
                            ? displayVehicles
                            : peopleCount > maxFleetCap
                            ? displayVehicles.filter(v => v.capacity === maxFleetCap)
                            : displayVehicles.filter(v => v.capacity >= peopleCount);
                        const selectedCap = displayVehicles.find(v => v.name === selectedVehicle)?.capacity || 0;

                        return (
                        <div className="space-y-6">
                          {/* Vehicle Selection Step */}
                          <div className="">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-4 px-2">
                              <h4 className="text-xl font-bold text-gray-900 tracking-tight">Choose Your Vehicle</h4>
                              {tripType !== 'Car Renting' && (
                                <span className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-100 px-3 py-1 rounded-full">
                                  {peopleCount} Passenger{peopleCount === 1 ? '' : 's'}
                                </span>
                              )}
                            </div>
                            
                            <div className="flex flex-col gap-1">
                              {eligibleVehicles.map(v => {
                                const isSelected = selectedVehicle === v.name;
                                const isUnavailable = v.quantity <= 0;
                                const vRules = getRatesForVehicle(v.name);
                                const rateLabel =
                                  tripType === 'Car Renting'
                                    ? `₹${vRules.carRentPerDay}/day`
                                    : `₹${getTripRatePerKm(vRules, tripType)}/km`;
                                return (
                                  <VehicleShowroomCard
                                    key={v.name}
                                    vehicle={v}
                                    isSelected={isSelected}
                                    isUnavailable={isUnavailable}
                                    rateLabel={rateLabel}
                                    onClick={() => {
                                      if (!isUnavailable) {
                                        setSelectedVehicle(v.name);
                                        setConfirmCapacity(false);
                                      }
                                    }}
                                  />
                                );
                              })}
                            </div>
                            
                            {selectedCap > 0 && selectedCap < peopleCount && (
                              <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mt-4">
                                <p className="text-sm font-semibold text-amber-800 mb-2">
                                  ⚠️ Exceeds vehicle capacity (Max: {selectedCap}).
                                </p>
                                <label className="flex items-center gap-2 text-sm text-amber-700 cursor-pointer pt-1">
                                  <input
                                    type="checkbox"
                                    checked={confirmCapacity}
                                    onChange={(e) => setConfirmCapacity(e.target.checked)}
                                    className="rounded border-amber-300 text-blue-600 focus:ring-blue-500"
                                  />
                                  I confirm I want to proceed with this vehicle
                                </label>
                              </div>
                            )}

                            {tripType === 'Tour' && (
                              <div className="mt-5">
                                <label className="block text-[11px] font-bold mb-1.5 text-slate-600 tracking-wider uppercase">Number of Vehicles</label>
                                <input
                                  type="number"
                                  min="1"
                                  max={10}
                                  value={numberOfCars}
                                  onChange={(e) => setNumberOfCars(e.target.value === '' ? '' : parseInt(e.target.value))}
                                  className="block w-full bg-slate-50/70 border border-slate-200 rounded-xl py-3 px-4 text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500 transition-all text-sm font-medium"
                                />
                              </div>
                            )}

                            {/* AC Selection */}
                            {tripType !== 'Car Renting' && (
                              <div className="mt-5 border rounded-2xl p-4 shadow-sm flex items-center gap-4 bg-slate-50/80 border-slate-200">
                                <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
                                  <Snowflake className="w-6 h-6 text-blue-600" />
                                </div>
                                <div className="flex-1">
                                  <h4 className="font-bold text-base text-slate-900">Air Conditioning</h4>
                                  <p className="text-xs text-slate-500">Cooler cabin · Ideal for summer</p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setIsAC(!isAC)}
                                  className={`relative w-12 h-7 flex items-center rounded-full p-1 cursor-pointer transition-colors duration-300 flex-shrink-0 focus:outline-none ${
                                    isAC ? 'bg-blue-600' : 'bg-slate-300'
                                  }`}
                                >
                                  <motion.div
                                    layout
                                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                    className="bg-white w-5 h-5 rounded-full shadow-sm"
                                    initial={false}
                                    animate={{ x: isAC ? 20 : 0 }}
                                  />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                        );
                      })()}

                      {bookingStep === 3 && (
                        <div className="space-y-6">
                          {/* Review Step */}
                          <div className={`rounded-3xl p-6 sm:p-8 bg-white/50 dark:bg-[#ffffff]/5 border border-gray-200 dark:border-[#ffffff]/10 shadow-xl`}>
                            {tripType === 'Car Renting' ? (
                              <h4 className={`text-xl font-bold mb-6 text-gray-900 tracking-tight`}>Review Your Rental Car for {user?.name}</h4>
                            ) : (
                              <h4 className={`text-xl font-bold mb-6 text-gray-900 tracking-tight`}>Review Your Trip</h4>
                            )}
                            <div className="space-y-6">
                              <div className="flex items-start gap-4">
                                <div className="w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center bg-indigo-500/20 border border-indigo-500/30">
                                  <MapPin className={`w-5 h-5 text-indigo-400`} />
                                </div>
                                <div>
                                  <p className={`text-xs text-gray-900/50 uppercase tracking-wider font-semibold mb-1`}>{tripType === 'Car Renting' ? 'Booking Type' : 'Route'}</p>
                                  <p className={`text-base font-medium text-gray-900`}>
                                    {tripType === 'Car Renting' ? 'Car Rental' : 
                                     tripType === 'Tour' ? `${fromLocation} → ${destinations.join(' → ')}` :
                                     `${fromLocation} → ${toLocation}`}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-start gap-4">
                                <div className="w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center bg-fuchsia-500/20 border border-fuchsia-500/30">
                                  <Calendar className={`w-5 h-5 text-fuchsia-400`} />
                                </div>
                                <div>
                                  <p className={`text-xs text-gray-900/50 uppercase tracking-wider font-semibold mb-1`}>Date & Time</p>
                                  <p className={`text-base font-medium text-gray-900`}>
                                    {rideDate && !isNaN(parseRideDate(rideDate).getTime()) 
                                      ? `${safeFormatDate(rideDate, 'MMM d, yyyy')} at ${rideTimeHour}:${rideTimeMinute} ${rideTimeAmPm}`
                                      : (tripType === 'Wedding' && weddingDate && !isNaN(parseRideDate(weddingDate).getTime()) 
                                          ? `${safeFormatDate(weddingDate, 'MMM d, yyyy')}` 
                                          : 'Date not selected')}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-start gap-4">
                                <div className="w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center bg-blue-500/20 border border-blue-500/30">
                                  <Car className={`w-5 h-5 text-blue-400`} />
                                </div>
                                <div>
                                  <p className={`text-xs text-gray-900/50 uppercase tracking-wider font-semibold mb-1`}>Vehicle</p>
                                  <p className={`text-base font-medium text-gray-900`}>
                                    {selectedVehicle.replace(/ \(\d+ Seater\)/, '')} {isAC ? '(AC)' : '(Non-AC)'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                          
                          {/* Trip Summary and Slide to Book merged directly under Review */}
                          <div className="bg-white/50 dark:bg-[#ffffff]/5 border border-gray-200 dark:border-[#ffffff]/10 rounded-3xl shadow-xl p-6 sm:p-8">
                            <h3 className="text-xl font-bold text-gray-900 tracking-tight mb-6 flex items-center gap-3">
                              <div className="p-2 rounded-xl bg-indigo-500/20 border border-indigo-500/30">
                                <CreditCard className="h-5 w-5 text-indigo-400" />
                              </div>
                              Trip Summary
                            </h3>
                            <div className="space-y-4">
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-900/50">Trip Type</span>
                                <span className="font-medium text-gray-900">{tripType}</span>
                              </div>
                              {tripType !== 'Car Renting' && (
                                <div className="flex justify-between text-sm">
                                  <span className="text-gray-900/50">Total Distance</span>
                                  <span className="font-medium text-gray-900">{estimatedKM} km</span>
                                </div>
                              )}
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-900/50">Vehicle</span>
                                <span className="font-medium text-gray-900">{selectedVehicle.replace(/ \(\d+ Seater\)/, '')}</span>
                              </div>
                              {tripType === 'Round-trip' && (
                                <div className="flex justify-between text-sm">
                                  <span className="text-gray-900/50">Halt Charges</span>
                                  <span className="font-medium text-gray-900">₹{calculateHaltCharge()}</span>
                                </div>
                              )}
                              <div className="border-t border-gray-200 border-opacity-50 pt-6 mt-6">
                                <div className="flex justify-between items-center">
                                  <span className="text-base font-bold text-gray-900">Total Estimated Fare</span>
                                  <span className="text-2xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-fuchsia-400">₹{
                                    tripType === 'Car Renting' 
                                      ? (Number(numberOfDays) || 1) * getRatesForVehicle(selectedVehicle).carRentPerDay * (Number(numberOfCars) || 1)
                                      : (estimatedPrice || (estimatedKM * 2 * getTripRatePerKm(getRatesForVehicle(selectedVehicle), tripType) * (tripType === 'Wedding' ? (parseInt(vehiclesRequired) || 1) : (tripType === 'Tour' ? (Number(numberOfCars) || 1) : 1)))) + (tripType === 'Round-trip' ? calculateHaltCharge() : 0)
                                  }</span>
                                </div>
                                <p className="text-xs text-gray-900/30 mt-2 text-right">*Final fare may vary based on actual distance and tolls.</p>
                                
                                {/* Slide to Book moved inside Trip Summary under the price */}
                                <div className="mt-8 pt-6 border-t border-gray-200/50 dark:border-[#ffffff]/10">
                                  <SlideToBookButton 
                                    text={tripType === 'Car Renting' ? 'Slide to Rent' : 'Slide to Book'}
                                    onConfirm={() => {
                                      const btn = document.getElementById('hidden-submit-btn') as HTMLButtonElement;
                                      if (btn) {
                                        btn.click();
                                      }
                                    }}
                                    isLoading={bookingLoading}
                                    disabled={bookingLoading || (tripType !== 'Car Renting' && (displayVehicles.find(v => v.name === selectedVehicle)?.capacity || 999) < (Number(numberOfPeople) || 1) && !confirmCapacity)}
                                  />
                                  <button
                                    id="hidden-submit-btn"
                                    type="submit"
                                    className="hidden"
                                  ></button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Wizard Navigation */}
                      <div className="pt-2">
                        {bookingStep === 1 ? (
                          <button
                            type="button"
                            onClick={handleStep1Continue}
                            disabled={isNextDisabled}
                            className={`w-full flex items-center justify-center gap-2.5 px-8 py-3.5 text-base font-semibold rounded-2xl text-white transition-all transform active:scale-[0.99] cursor-pointer ${
                              isNextDisabled
                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 shadow-lg shadow-blue-600/30'
                            }`}
                          >
                            <Car className="w-5 h-5" />
                            <span>Find Ride</span>
                            <ArrowRight className="w-5 h-5" />
                          </button>
                        ) : (
                          <div className="flex justify-between pt-5 border-t border-slate-100 mt-4">
                            <button
                              type="button"
                              onClick={() => {
                                setBookingStep(bookingStep - 1);
                                if (bookingStep === 2) setIsSheetExpanded(false);
                              }}
                              className="flex items-center px-4 py-2.5 text-sm font-semibold rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-all active:scale-95 cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4 mr-1" /> Back
                            </button>

                            {bookingStep < 3 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const btn = document.getElementById('hidden-next-btn');
                                  if (btn) btn.click();
                                }}
                                disabled={isNextDisabled}
                                className={`flex items-center gap-2 px-7 py-3 text-sm font-semibold rounded-2xl text-white transition-all transform active:scale-95 cursor-pointer ${
                                  isNextDisabled
                                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                    : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-md shadow-blue-600/25'
                                }`}
                              >
                                Next <ChevronRight className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        )}
                        <button id="hidden-next-btn" type="submit" className="hidden"></button>
                      </div>
                    </motion.form>
                </AnimatePresence>
              </div>
            </div>
          ) : (
            <div className="max-w-5xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <h3 className="text-base font-bold text-slate-800 tracking-tight">
                    All Bookings ({bookings.length})
                  </h3>
                  <button 
                    onClick={() => {
                      setLoading(true);
                      fetchBookings(true);
                    }}
                    disabled={loading}
                    className="p-2 text-gray-900/50 hover:text-gray-900 hover:bg-white/10 rounded-xl transition-all disabled:opacity-50"
                    title="Refresh bookings"
                  >
                    <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {bookings.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-5 pb-3 border-b border-slate-100">
                  {(['All', 'Pending', 'Confirmed', 'Assigned', 'Ongoing', 'Completed', 'Cancelled'] as const).map((status) => {
                    const count = status === 'All' ? bookings.length : bookings.filter(b => b.rideStatus === status).length;
                    const active = bookingFilter === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setBookingFilter(status)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                          active
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                        }`}
                      >
                        <span>{status}</span>
                        <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${active ? 'bg-white/20 text-white' : 'bg-white text-slate-700'}`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              
              <div className="space-y-6">
                {loading ? (
                  <div className="space-y-6">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="bg-white/50 dark:bg-[#ffffff]/5 border border-gray-200 dark:border-[#ffffff]/10 rounded-3xl p-6 animate-pulse">
                        <div className="flex justify-between items-center mb-4">
                          <div className="h-6 bg-white/10 rounded-lg w-1/3"></div>
                          <div className="flex gap-2">
                            <div className="h-6 bg-white/10 rounded-full w-20"></div>
                            <div className="h-6 bg-white/10 rounded-full w-20"></div>
                          </div>
                        </div>
                        <div className="flex gap-4">
                          <div className="h-4 bg-white/10 rounded-lg w-24"></div>
                          <div className="h-4 bg-white/10 rounded-lg w-24"></div>
                          <div className="h-4 bg-white/10 rounded-lg w-16"></div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : bookings.length === 0 ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    className={`rounded-3xl p-12 text-center bg-white/50 dark:bg-[#ffffff]/5 border border-gray-200 dark:border-[#ffffff]/10 shadow-xl`}
                  >
                    <motion.div 
                      animate={{ y: [0, -10, 0] }}
                      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                      className={`w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-6 bg-indigo-500/10 border border-indigo-500/20`}
                    >
                      <Car className={`w-12 h-12 text-indigo-400`} />
                    </motion.div>
                    <h3 className={`text-xl font-bold mb-2 text-gray-900 tracking-tight`}>No bookings yet</h3>
                    <p className={`mb-8 max-w-sm mx-auto text-gray-900/50 leading-relaxed`}>You haven't made any bookings yet. Book your premium ride to get started.</p>
                    <motion.button 
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setActiveTab('dashboard')}
                      className={`inline-flex items-center justify-center px-8 py-3 text-sm font-medium rounded-2xl text-white dark:text-[#ffffff] shadow-[0_0_30px_rgba(99,102,241,0.3)] transition-all bg-indigo-600 hover:bg-indigo-500 border border-indigo-400/30`}
                    >
                      Book a Ride
                    </motion.button>
                  </motion.div>
                ) : (
                  <div className={`space-y-4`}>
                    {(bookingFilter === 'All' ? bookings : bookings.filter(b => b.rideStatus === bookingFilter)).length === 0 ? (
                      <div className="rounded-2xl p-8 text-center bg-slate-50 border border-slate-200/80 text-sm text-slate-600">
                        No {bookingFilter} bookings found.
                      </div>
                    ) : (bookingFilter === 'All' ? bookings : bookings.filter(b => b.rideStatus === bookingFilter)).map((booking, index) => (
                      <div key={booking.id} className="relative group">
                        <div className={`rounded-2xl overflow-hidden transition-all bg-white/50 dark:bg-[#ffffff]/5 hover:bg-white/80 dark:hover:bg-[#ffffff]/10 border border-gray-200 dark:border-[#ffffff]/10 shadow-sm`}>
                          {/* Always visible header */}
                          <div 
                            className={`p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 cursor-pointer`}
                            onClick={() => setExpandedBookingId(expandedBookingId === booking.id ? null : booking.id)}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border border-gray-200 border-opacity-50 ${booking.rideStatus === 'Cancelled' ? 'bg-red-500/10 text-red-500' : 'bg-indigo-500/10 text-indigo-500'}`}>
                                  {booking.rideStatus === 'Cancelled' && booking.refundStatus === 'Processed' ? 'Refunded' : booking.rideStatus}
                                </span>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border border-gray-200 border-opacity-50 ${booking.paymentStatus === 'Paid' ? 'bg-green-500/10 text-green-500' : 'bg-yellow-500/10 text-yellow-500'}`}>
                                  {booking.paymentStatus}
                                </span>
                                {booking.timestamp && (
                                  <span className="text-[10px] text-gray-400 hidden sm:inline">
                                    {safeFormatDate(booking.timestamp, "MMM d, yyyy")}
                                  </span>
                                )}
                              </div>
                              <h4 className={`text-base font-bold text-gray-900 tracking-tight break-words whitespace-pre-wrap`}>
                                {booking.tripType === 'Car Renting'
                                  ? `Car Rental: ${booking.numberOfDays} days, ${booking.numberOfCars} cars`
                                  : booking.tripType === 'Tour' 
                                  ? `${booking.fromLocation} \u2192 ${Array.isArray(booking.destinations) ? booking.destinations.join(', ') : booking.destinations}`
                                  : `${booking.fromLocation} \u2192 ${booking.toLocation}`}
                              </h4>
                              <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-gray-900/60`}>
                                <div className="flex items-center gap-1">
                                  <Calendar className={`w-3.5 h-3.5 text-gray-400`} />
                                  {safeFormatDate(booking.rideDate, 'MMM d, yyyy')}
                                </div>
                                <div className="flex items-center gap-1">
                                  <Clock className={`w-3.5 h-3.5 text-gray-400`} />
                                  {safeFormatDate(booking.rideDate, 'h:mm a')}
                                </div>
                                <div className="font-semibold text-gray-900">
                                  ₹{(parseFloat(booking.fareAmount) || 0).toFixed(2)}
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex-shrink-0 bg-gray-50 dark:bg-[#ffffff]/5 p-2 rounded-full hidden sm:block">
                              {expandedBookingId === booking.id ? (
                                <ChevronUp className={`w-5 h-5 text-gray-500`} />
                              ) : (
                                <ChevronDown className={`w-5 h-5 text-gray-500`} />
                              )}
                            </div>
                          </div>
                          
                          {/* Expandable Body */}
                          <AnimatePresence>
                            {expandedBookingId === booking.id && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className={`border-t border-gray-200 border-opacity-50 bg-white/5`}
                              >
                                <div className="p-4 sm:p-5">
                                  <div className={`grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs mb-5 p-4 rounded-xl bg-gray-50/50 dark:bg-[#ffffff]/5 border border-gray-200/50`}>
                                    <div>
                                      <p className="text-gray-500 mb-1 flex items-center gap-1"><Car className="w-3.5 h-3.5" /> Vehicle</p>
                                      <p className="font-medium text-gray-900">{booking.suggestedVehicle || 'Sedan'} {booking.isAC === 'Yes' ? '(AC)' : '(Non-AC)'}</p>
                                    </div>
                                    {booking.tripType !== 'Car Renting' && (
                                      <div>
                                        <p className="text-gray-500 mb-1 flex items-center gap-1"><Users className="w-3.5 h-3.5" /> Passengers</p>
                                        <p className="font-medium text-gray-900">{booking.numberOfPeople}</p>
                                      </div>
                                    )}
                                    {booking.tripType === 'Tour' && (
                                      <div>
                                        <p className="text-gray-500 mb-1 flex items-center gap-1"><Car className="w-3.5 h-3.5" /> Fleet</p>
                                        <p className="font-medium text-gray-900">{booking.numberOfCars} Vehicles</p>
                                      </div>
                                    )}
                                    <div>
                                      <p className="text-gray-500 mb-1">Booked On</p>
                                      <p className="font-medium text-gray-900">{booking.timestamp ? safeFormatDate(booking.timestamp, "MMM d, h:mm a") : 'N/A'}</p>
                                    </div>
                                    <div className="col-span-2 sm:col-span-4 mt-2 pt-2 border-t border-gray-200/50">
                                      <AbstractMiniMap 
                                        from={booking.fromLocation} 
                                        to={booking.tripType === 'Tour' ? (Array.isArray(booking.destinations) ? booking.destinations.join(', ') : booking.destinations) : booking.toLocation || 'Destination'} 
                                        status={booking.rideStatus}
                                      />
                                    </div>
                                  </div>
                                  
                                  {booking.tripType === 'Wedding' && booking.weddingDetails && (
                                    <div className={`mb-5 p-4 rounded-xl border border-fuchsia-500/20 bg-fuchsia-50/50 dark:bg-fuchsia-900/10`}>
                                      <h5 className={`text-xs font-bold mb-2 flex items-center gap-1.5 text-fuchsia-600 dark:text-fuchsia-400`}>
                                        <span className="text-sm">💍</span> Wedding Details
                                      </h5>
                                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                        <div>
                                          <span className={`block text-gray-400 mb-0.5`}>Event Location</span>
                                          <span className={`font-medium text-gray-900`}>{booking.weddingDetails.eventLocation}</span>
                                        </div>
                                        <div>
                                          <span className={`block text-gray-400 mb-0.5`}>Vehicles Required</span>
                                          <span className={`font-medium text-gray-900`}>{booking.weddingDetails.vehiclesRequired}</span>
                                        </div>
                                        <div>
                                          <span className={`block text-gray-400 mb-0.5`}>Decoration</span>
                                          <span className={`font-medium text-gray-900`}>{booking.weddingDetails.decorationRequired}</span>
                                        </div>
                                      </div>
                                    </div>
                                  )}
  
                                  {/* Driver Details Section */}
                                  {booking.assignments && booking.assignments.length > 0 ? (
                                    <div className="mb-6 space-y-4">
                                      {booking.assignments.map((assignment: any, idx: number) => (
                                        <div key={idx} className={`p-4 rounded-2xl border shadow-sm bg-gray-50 border-indigo-500/20`}>
                                          <h5 className={`text-sm font-semibold mb-2 text-indigo-400`}>
                                            {booking.assignments.length > 1 ? `Vehicle ${idx + 1} Details` : 'Driver & Vehicle Details'}
                                          </h5>
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            {assignment.driverDetails && (
                                              <>
                                                <div>
                                                  <p className={`text-xs uppercase tracking-wider text-gray-900/40`}>Driver Name</p>
                                                  <p className={`text-sm font-medium text-gray-900`}>{assignment.driverDetails.name}</p>
                                                </div>
                                                <div>
                                                  <p className={`text-xs uppercase tracking-wider text-gray-900/40`}>Phone Number</p>
                                                  <p className={`text-sm font-medium text-gray-900`}>{assignment.driverDetails.phone}</p>
                                                </div>
                                              </>
                                            )}
                                            {assignment.vehicleDetails && (
                                              <div className="sm:col-span-2">
                                                <p className={`text-xs uppercase tracking-wider text-gray-900/40`}>Vehicle Assigned</p>
                                                <p className={`text-sm font-medium text-gray-900`}>{assignment.vehicleDetails.name} ({assignment.vehicleDetails.number})</p>
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  ) : booking.driverDetails ? (
                                    <div className={`mb-6 p-4 rounded-2xl border shadow-sm bg-gray-50 border-indigo-500/20`}>
                                      <h5 className={`text-sm font-semibold mb-2 text-indigo-400`}>Driver & Vehicle Details</h5>
                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                          <p className={`text-xs uppercase tracking-wider text-gray-900/40`}>Driver Name</p>
                                          <p className={`text-sm font-medium text-gray-900`}>{booking.driverDetails.name}</p>
                                        </div>
                                        <div>
                                          <p className={`text-xs uppercase tracking-wider text-gray-900/40`}>Phone Number</p>
                                          <p className={`text-sm font-medium text-gray-900`}>{booking.driverDetails.phone}</p>
                                        </div>
                                        {booking.vehicleDetails && (
                                          <div className="sm:col-span-2">
                                            <p className={`text-xs uppercase tracking-wider text-gray-900/40`}>Vehicle Assigned</p>
                                            <p className={`text-sm font-medium text-gray-900`}>{booking.vehicleDetails.name} ({booking.vehicleDetails.number})</p>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  ) : booking.visibilityMessage ? (
                                    <div className={`mb-6 p-4 rounded-2xl border shadow-sm bg-blue-500/10 border-blue-500/20`}>
                                      <p className={`text-sm flex items-center gap-2 text-blue-400`}>
                                        <Info className="w-5 h-5 flex-shrink-0" />
                                        {booking.visibilityMessage}
                                      </p>
                                    </div>
                                  ) : null}
  
                                  {booking.rideStatus === 'Cancelled' && (
                                    <div className={`mb-6 p-4 rounded-2xl border shadow-sm bg-red-500/10 border-red-500/20`}>
                                      <h5 className={`text-sm font-semibold mb-2 text-red-400`}>Refund Details</h5>
                                      <div className="grid grid-cols-2 gap-4">
                                        <div>
                                          <p className={`text-xs uppercase tracking-wider text-gray-900/40`}>Status</p>
                                          <p className={`text-sm font-medium text-gray-900`}>{booking.refundStatus || 'No Refund'}</p>
                                        </div>
                                        <div>
                                          <p className={`text-xs uppercase tracking-wider text-gray-900/40`}>Amount</p>
                                          <p className={`text-sm font-medium text-gray-900`}>₹{booking.refundAmount?.toFixed(2) || '0.00'}</p>
                                        </div>
                                      </div>
                                    </div>
                                  )}
  
                                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                                    <div className="w-full sm:w-auto overflow-hidden">
                                      <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 text-gray-500`}>Booking ID</p>
                                      <p className={`text-xs font-medium text-gray-900 truncate`} title={`#${booking.id}`}>#{booking.id}</p>
                                    </div>
                                    <div className="flex flex-col items-end gap-2 w-full sm:w-auto">
                                      <div className="flex gap-3 w-full sm:w-auto">
                                        {booking.rideStatus === 'Completed' && (
                                          <button
                                            onClick={() => setRebookModal({ isOpen: true, booking })}
                                            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 border border-indigo-500/20 shadow-sm`}
                                          >
                                            Rebook
                                          </button>
                                        )}
                                        {(booking.rideStatus === 'Pending' || booking.rideStatus === 'Confirmed' || booking.rideStatus === 'Assigned') && (
                                          <button
                                            onClick={() => {
                                              const refundInfo = calculateRefund(booking.rideDate, parseFloat(booking.fareAmount || '0'), booking.numberOfDays, booking.paymentStatus);
                                              setCancelModal({ isOpen: true, booking, refundInfo });
                                            }}
                                            className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all bg-red-500/10 text-red-500 hover:bg-red-500/20 border border-red-500/20 shadow-sm`}
                                          >
                                            Cancel Ride
                                          </button>
                                        )}
                                      </div>
                                      {cancelMessage && cancelMessage.id === booking.id && (
                                        <p className={`text-xs max-w-[200px] text-right ${cancelMessage.type === 'error' ? 'text-red-400' : 'text-emerald-400'}`}>
                                          {cancelMessage.text}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
              </div>
            </div>

            {/* Right Floating Feature Stack (Desktop XL) */}
            <div className="pointer-events-auto hidden xl:flex flex-col gap-4 w-56 shrink-0">
              <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-lg shadow-blue-950/10 border border-white flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-blue-600 text-white flex items-center justify-center flex-shrink-0 shadow-md shadow-blue-500/25">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="leading-tight">
                  <p className="text-sm font-bold text-slate-900">Safe &amp; Secure</p>
                  <p className="text-xs font-medium text-slate-500">Travel</p>
                </div>
              </div>

              <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-lg shadow-blue-950/10 border border-white flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-blue-600 text-white flex items-center justify-center flex-shrink-0 shadow-md shadow-blue-500/25">
                  <Headphones className="w-5 h-5" />
                </div>
                <div className="leading-tight">
                  <p className="text-sm font-bold text-slate-900">24/7 Customer</p>
                  <p className="text-xs font-medium text-slate-500">Support</p>
                </div>
              </div>

              <div className="bg-white/95 backdrop-blur-md rounded-2xl p-4 shadow-lg shadow-blue-950/10 border border-white flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-blue-600 text-white flex items-center justify-center flex-shrink-0 shadow-md shadow-blue-500/25">
                  <Tag className="w-5 h-5" />
                </div>
                <div className="leading-tight">
                  <p className="text-sm font-bold text-slate-900">Best Prices</p>
                  <p className="text-xs font-medium text-slate-500">Always</p>
                </div>
              </div>
            </div>
          </div>
        </main>

    {/* Cancel Modal */}
      <AnimatePresence>
        {cancelModal.isOpen && cancelModal.booking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060608]/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.3, type: "spring", bounce: 0.4 }}
              className={`rounded-3xl shadow-2xl max-w-md w-full overflow-hidden bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50`}
            >
              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className={`text-xl font-bold text-gray-900 dark:text-white tracking-tight`}>Cancel Ride</h3>
                  <button 
                    onClick={() => setCancelModal({ isOpen: false, booking: null, refundInfo: null })}
                    className={`text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/10`}
                  >
                    <span className="sr-only">Close</span>
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                
                <div className={`mb-6 p-4 rounded-xl bg-gray-50 dark:bg-[#ffffff]/5 border border-gray-200 dark:border-[#ffffff]/10`}>
                  <div className="space-y-3">
                    <div>
                      <span className={`block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5`}>Route</span>
                      <p className={`text-sm font-medium text-gray-900 dark:text-white leading-snug`}>
                        {cancelModal.booking.tripType === 'Car Renting' ? `Car Rental: ${cancelModal.booking.numberOfDays} days, ${cancelModal.booking.numberOfCars} cars` : cancelModal.booking.tripType === 'Tour' ? `${cancelModal.booking.fromLocation} \u2192 ${Array.isArray(cancelModal.booking.destinations) ? cancelModal.booking.destinations.join(', ') : cancelModal.booking.destinations}` : `${cancelModal.booking.fromLocation} \u2192 ${cancelModal.booking.toLocation}`}
                      </p>
                    </div>
                    <div>
                      <span className={`block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5`}>Departure</span>
                      <p className={`text-sm font-medium text-gray-900 dark:text-white`}>
                        {cancelModal.booking.rideDate}
                      </p>
                    </div>
                    <div>
                      <span className={`block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5`}>Fare</span>
                      <p className={`text-sm font-medium text-gray-900 dark:text-white`}>
                        ₹{cancelModal.booking.fareAmount}
                      </p>
                    </div>
                  </div>
                </div>

                {cancelModal.refundInfo && (
                  <div className={`mb-6 p-4 rounded-xl border ${cancelModal.refundInfo.refundPercent > 0 ? ('bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30') : ('bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30')}`}>
                    <h4 className={`text-xs font-bold uppercase tracking-wider mb-1.5 ${cancelModal.refundInfo.refundPercent > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>Cancellation Policy</h4>
                    <p className={`text-xs mb-3 leading-relaxed ${cancelModal.refundInfo.refundPercent > 0 ? 'text-emerald-800 dark:text-emerald-300' : 'text-red-800 dark:text-red-300'}`}>{cancelModal.refundInfo.message}</p>
                    <div className={`flex justify-between items-center font-bold text-sm pt-3 border-t ${cancelModal.refundInfo.refundPercent > 0 ? 'border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300' : 'border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-300'}`}>
                      <span>Estimated Refund:</span>
                      <span>₹{cancelModal.refundInfo.refundAmount.toFixed(2)}</span>
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => setCancelModal({ isOpen: false, booking: null, refundInfo: null })}
                    className={`flex-1 px-4 py-2 text-sm font-bold rounded-lg transition-all text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white bg-white dark:bg-transparent border border-gray-300 dark:border-[#ffffff]/20 hover:bg-gray-50 dark:hover:bg-[#ffffff]/5`}
                  >
                    Keep Ride
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (cancelModal.booking) {
                        handleCancel(cancelModal.booking.id, cancelModal.refundInfo);
                        setCancelModal({ isOpen: false, booking: null, refundInfo: null });
                      }
                    }}
                    className={`flex-1 px-4 py-2 text-sm font-bold text-[#ffffff] rounded-lg transition-all bg-red-600 hover:bg-red-700 border border-transparent shadow-sm`}
                  >
                    Confirm Cancellation
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Rebook Modal */}
      <AnimatePresence>
        {rebookModal.isOpen && rebookModal.booking && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060608]/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.3, type: "spring", bounce: 0.4 }}
              className={`rounded-3xl shadow-2xl max-w-md w-full overflow-hidden bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50`}
            >
              <div className="p-5 sm:p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className={`text-xl font-bold text-gray-900 tracking-tight`}>Rebook Ride</h3>
                  <button 
                    onClick={() => setRebookModal({ isOpen: false, booking: null })}
                    className={`text-gray-400 hover:text-gray-900 transition-colors p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/10`}
                  >
                    <span className="sr-only">Close</span>
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                
                <div className={`mb-6 p-4 rounded-xl bg-gray-50 dark:bg-[#ffffff]/5 border border-gray-200 dark:border-[#ffffff]/10`}>
                  <div className="space-y-3">
                    <div>
                      <span className={`block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5`}>Route</span>
                      <p className={`text-sm font-medium text-gray-900 dark:text-white leading-snug`}>
                        {rebookModal.booking.tripType === 'Car Renting' ? `Car Rental: ${rebookModal.booking.numberOfDays} days, ${rebookModal.booking.numberOfCars} cars` : rebookModal.booking.tripType === 'Tour' ? `${rebookModal.booking.fromLocation} \u2192 ${Array.isArray(rebookModal.booking.destinations) ? rebookModal.booking.destinations.join(', ') : rebookModal.booking.destinations}` : `${rebookModal.booking.fromLocation} \u2192 ${rebookModal.booking.toLocation}`}
                      </p>
                    </div>
                    <div>
                      <span className={`block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-0.5`}>Vehicle</span>
                      <p className={`text-sm font-medium text-gray-900 dark:text-white`}>
                        {rebookModal.booking.suggestedVehicle} {rebookModal.booking.isAC === 'Yes' ? '(AC)' : '(Non-AC)'}
                      </p>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleRebookSubmit} className="space-y-5">
                  
                  <div>
                    <label className={`block text-[10px] font-bold mb-1.5 text-gray-500 dark:text-gray-400 tracking-wider uppercase`}>Select New Date</label>
                    <input
                      type="date"
                      id="rebookDate"
                      required
                      value={rebookDate}
                      onChange={(e) => setRebookDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      onFocus={(e) => {
                        handleInputFocus(e as any);
                      }}
                      onClick={(e) => {
                        try {
                          if ('showPicker' in e.target) (e.target as any).showPicker();
                        } catch {}
                      }}
                      className={`block w-full border border-gray-200 dark:border-[#ffffff]/20 bg-white dark:bg-[#ffffff]/5 text-gray-900 dark:text-white rounded-lg shadow-sm py-2 px-3 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 sm:text-sm transition-all dark:[color-scheme:dark]`}
                    />
                  </div>
                  
                  <div>
                    <label className={`block text-[10px] font-bold mb-1.5 text-gray-500 dark:text-gray-400 tracking-wider uppercase`}>Select New Time</label>
                    <div className="flex gap-2 items-center">
                      <select
                        value={rebookTimeHour}
                        onChange={(e) => setRebookTimeHour(e.target.value)}
                        className={`block w-full flex-1 border border-gray-200 dark:border-[#ffffff]/20 bg-white dark:bg-[#ffffff]/5 text-gray-900 dark:text-white rounded-lg shadow-sm py-2 px-3 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 sm:text-sm transition-all appearance-none`}
                      >
                        {Array.from({ length: 12 }, (_, i) => i + 1).map(h => (
                          <option key={h} value={h.toString().padStart(2, '0')} className="bg-white dark:bg-[#060608] text-gray-900 dark:text-white">{h.toString().padStart(2, '0')}</option>
                        ))}
                      </select>
                      <span className={`flex items-center font-bold text-gray-500 dark:text-gray-400`}>:</span>
                      <select
                        value={rebookTimeMinute}
                        onChange={(e) => setRebookTimeMinute(e.target.value)}
                        className={`block w-full flex-1 border border-gray-200 dark:border-[#ffffff]/20 bg-white dark:bg-[#ffffff]/5 text-gray-900 dark:text-white rounded-lg shadow-sm py-2 px-3 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 sm:text-sm transition-all appearance-none`}
                      >
                        {['00', '15', '30', '45'].map(m => (
                          <option key={m} value={m} className="bg-white dark:bg-[#060608] text-gray-900 dark:text-white">{m}</option>
                        ))}
                      </select>
                      <select
                        value={rebookTimeAmPm}
                        onChange={(e) => setRebookTimeAmPm(e.target.value)}
                        className={`block w-full flex-1 border border-gray-200 dark:border-[#ffffff]/20 bg-white dark:bg-[#ffffff]/5 text-gray-900 dark:text-white rounded-lg shadow-sm py-2 px-3 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 sm:text-sm transition-all appearance-none`}
                      >
                        <option value="AM" className="bg-white dark:bg-[#060608] text-gray-900 dark:text-white">AM</option>
                        <option value="PM" className="bg-white dark:bg-[#060608] text-gray-900 dark:text-white">PM</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="pt-2 flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={() => setRebookModal({ isOpen: false, booking: null })}
                      className={`flex-1 px-4 py-2 rounded-lg text-sm font-bold transition-all text-gray-700 hover:text-gray-900 bg-white dark:bg-transparent border border-gray-300 dark:border-[#ffffff]/20 hover:bg-gray-50 dark:hover:bg-[#ffffff]/5`}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={rebookLoading || !rebookDate}
                      className={`flex-1 sm:flex-[2] px-4 py-2 rounded-lg border border-transparent shadow-sm text-sm font-bold text-[#ffffff] disabled:opacity-50 disabled:cursor-not-allowed flex justify-center items-center transition-all bg-indigo-600 hover:bg-indigo-700`}
                    >
                      {rebookLoading ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        'Confirm Schedule'
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Booking Success Modal */}
      <AnimatePresence>
        {bookingSuccessData && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060608]/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.4, type: "spring", bounce: 0.5 }}
              className={`rounded-3xl shadow-2xl max-w-md w-full overflow-hidden bg-white dark:bg-[#ffffff]/5 border border-gray-200 border-opacity-50 max-h-[90dvh] flex flex-col`}
            >
              <div className="p-6 text-center overflow-y-auto flex-1 relative">
                <div className="relative mx-auto w-20 h-20 mb-4 flex items-center justify-center">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 200, damping: 20 }}
                    className={`relative z-10 w-16 h-16 rounded-full flex items-center justify-center bg-emerald-500 shadow-[0_0_30px_rgba(16,185,129,0.3)] border border-emerald-400/50`}
                  >
                    <motion.div
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                    >
                      <CheckCircle className="w-8 h-8 text-white" />
                    </motion.div>
                  </motion.div>
                  <motion.div 
                    animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.6, 0.3] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className={`absolute inset-0 rounded-full blur-xl bg-emerald-500/30`}
                  />
                </div>
                
                <h2 className={`text-2xl font-bold mb-6 text-gray-900 tracking-tight`}>Booking Confirmed</h2>

                <div className={`rounded-2xl p-4 text-left border mb-6 bg-white dark:bg-[#ffffff]/5 border-gray-200 border-opacity-50 shadow-sm`}>
                  <div className="space-y-3 text-sm">
                    <div className="flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4">
                      <span className={'text-gray-900/50 uppercase tracking-wider text-[11px] font-semibold whitespace-nowrap'}>Route</span>
                      <span className={`font-medium text-left sm:text-right text-gray-900 break-words`}>
                        {bookingSuccessData.tripType === 'Car Renting'
                          ? `Car Rental: ${bookingSuccessData.numberOfDays} days, ${bookingSuccessData.numberOfCars} cars`
                          : bookingSuccessData.tripType === 'Tour' 
                          ? `${bookingSuccessData.fromLocation} \u2192 ${bookingSuccessData.destinations}`
                          : `${bookingSuccessData.fromLocation} \u2192 ${bookingSuccessData.toLocation}`}
                      </span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4 pt-3 border-t border-gray-200 border-opacity-50">
                      <span className={'text-gray-900/50 uppercase tracking-wider text-[11px] font-semibold whitespace-nowrap'}>Departure</span>
                      <span className={`font-medium text-left sm:text-right text-gray-900`}>
                        {safeFormatDate(bookingSuccessData.rideDate, 'dd/MM/yyyy hh:mm a')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-6 mb-2 bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 rounded-xl p-4">
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start gap-3">
                      <Info className="w-5 h-5 text-indigo-600 dark:text-indigo-400 flex-shrink-0 mt-0.5" />
                      <p className="text-sm font-medium text-indigo-900 dark:text-indigo-200 leading-relaxed text-left">
                        We will contact you shortly.
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <Info className="w-5 h-5 text-indigo-600 dark:text-indigo-400 flex-shrink-0 mt-0.5" />
                      <p className="text-sm font-medium text-indigo-900 dark:text-indigo-200 leading-relaxed text-left">
                        You will receive an Email with driver and vehicle information once assigned.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="p-6 pt-0 border-t border-gray-200 border-opacity-50 bg-white dark:bg-[#ffffff]/5">
                <div className="flex flex-col sm:flex-row gap-4 w-full mt-6">
                  <button
                    onClick={() => {
                      setActiveTab('bookings');
                      setBookingSuccessData(null);
                      setBookingStep(1);
                    }}
                    className={`flex-1 justify-center py-3 px-6 rounded-xl shadow-[0_0_20px_rgba(99,102,241,0.3)] text-sm font-medium text-white dark:text-[#ffffff] transition-all bg-indigo-600 hover:bg-indigo-500 border border-indigo-400/30 transform active:scale-95`}
                  >
                    Go to My Bookings
                  </button>
                  <button
                    onClick={() => {
                      setBookingSuccessData(null);
                      setBookingStep(1);
                      setIsSheetExpanded(false);
                    }}
                    className={`flex-1 justify-center py-3 px-6 rounded-xl text-sm font-medium transition-all border text-gray-900/80 bg-white/5 hover:bg-white/10 hover:text-gray-900 border-gray-200 border-opacity-50 transform active:scale-95`}
                  >
                    Book Another
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      </motion.div>

      {/* Mobile Bottom Navigation */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-xl border-t border-blue-100 flex justify-around items-center p-2.5 z-50 overflow-hidden shadow-[0_-4px_20px_rgba(37,99,235,0.08)]">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center justify-center w-20 h-12 rounded-xl transition-all ${
            activeTab === 'dashboard' ? 'text-blue-600 font-bold bg-blue-50' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Home className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-wide">Book</span>
        </button>

        <button
          onClick={() => setActiveTab('bookings')}
          className={`flex flex-col items-center justify-center w-20 h-12 rounded-xl transition-all ${
            activeTab === 'bookings' ? 'text-blue-600 font-bold bg-blue-50' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <List className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-wide">My Bookings</span>
        </button>

        <button
          onClick={() => setActiveTab('profile')}
          className={`flex flex-col items-center justify-center w-20 h-12 rounded-xl transition-all ${
            activeTab === 'profile' ? 'text-blue-600 font-bold bg-blue-50' : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <User className="w-5 h-5 mb-0.5" />
          <span className="text-[10px] tracking-wide">Profile</span>
        </button>
      </div>
    </>
  );
}
