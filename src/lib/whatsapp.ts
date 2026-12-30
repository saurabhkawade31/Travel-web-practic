import { toast } from 'sonner';
import { safeFormatDate } from './validation';

/**
 * Formats an Indian or international phone number cleanly for WhatsApp wa.me links.
 */
export function formatWhatsAppPhone(phone?: string): string | null {
  if (!phone) return null;
  let digits = String(phone).replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = '91' + digits.slice(1);
  } else if (digits.length === 10) {
    digits = '91' + digits;
  }
  return digits.length >= 10 ? digits : null;
}

/**
 * Opens WhatsApp with a pre-filled booking confirmation/update message for the customer.
 */
export function openWhatsAppBookingNotification(booking: any): void {
  const targetPhone = formatWhatsAppPhone(booking?.userPhone);
  if (!targetPhone) {
    toast.error('Customer WhatsApp/phone number is missing for this booking.');
    return;
  }

  const routeText =
    booking.tripType === 'Car Renting'
      ? `Car Rental (${booking.numberOfDays || 1} days, ${booking.numberOfCars || 1} cars)`
      : booking.tripType === 'Tour'
      ? `${booking.fromLocation || ''} -> ${Array.isArray(booking.destinations) ? booking.destinations.join(', ') : booking.destinations || ''}`
      : `${booking.fromLocation || ''} -> ${booking.toLocation || ''}`;

  const dateText = safeFormatDate(booking.rideDate, 'dd MMM yyyy, h:mm a');
  const fareText = (parseFloat(booking.fareAmount || '0') || 0).toFixed(2);
  const statusLabel = booking.rideStatus || 'Confirmed';

  const lines: string[] = [
    `*YuvRaj Tour & Travelers*`,
    `Hello ${booking.userName || 'Customer'},`,
    '',
    statusLabel === 'Confirmed'
      ? `Your ride booking *#${booking.id}* is *Confirmed*!`
      : statusLabel === 'Assigned'
      ? `Your driver & vehicle have been assigned for booking *#${booking.id}*!`
      : `Booking Update (*#${booking.id}*): *${statusLabel}*`,
    `Trip: ${booking.tripType || 'One-way'}`,
    `Route: ${routeText}`,
    `Departure: ${dateText}`,
    `Vehicle: ${booking.suggestedVehicle || 'Sedan'} (${booking.isAC === 'Yes' ? 'AC' : 'Non-AC'})`,
    `Estimated Fare: Rs. ${fareText} (${booking.paymentStatus || 'Not Paid'})`,
  ];

  if (Array.isArray(booking.assignments) && booking.assignments.length > 0) {
    lines.push('', '*Assigned Fleet Details:*');
    booking.assignments.forEach((a: any, idx: number) => {
      const driverName = a.driverDetails?.name || a.driverEmail || 'Driver';
      const driverPhone = a.driverDetails?.phone ? ` (${a.driverDetails.phone})` : '';
      const vehicleInfo = a.vehicleDetails
        ? `${a.vehicleDetails.name} - ${a.vehicleDetails.number}`
        : a.vehicleId || '';
      lines.push(
        `${booking.assignments.length > 1 ? `Car ${idx + 1}: ` : ''}${driverName}${driverPhone}${vehicleInfo ? ` | ${vehicleInfo}` : ''}`
      );
    });
  } else if (booking.driverDetails || booking.vehicleDetails) {
    lines.push(
      '',
      `Driver: ${booking.driverDetails?.name || 'Assigned'}${booking.driverDetails?.phone ? ` (${booking.driverDetails.phone})` : ''}`,
      ...(booking.vehicleDetails
        ? [`Vehicle No: ${booking.vehicleDetails.name} (${booking.vehicleDetails.number})`]
        : [])
    );
  }

  lines.push('', 'Thank you for choosing YuvRaj Tour & Travelers!');

  const message = encodeURIComponent(lines.join('\n'));
  window.open(`https://wa.me/${targetPhone}?text=${message}`, '_blank', 'noopener,noreferrer');
}
