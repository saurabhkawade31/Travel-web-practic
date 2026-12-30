import dotenv from 'dotenv';
import { initSheets, getDoc } from './sheets.ts';
import { getDefaultPricingRules } from '../src/lib/vehicleRates.ts';

dotenv.config();

const CUSTOMER_SEED = [
  { name: 'Aarav Sharma', email: 'aarav.sharma@gmail.com', phone: '9823011001' },
  { name: 'Priya Kulkarni', email: 'priya.kulkarni@gmail.com', phone: '9823011002' },
  { name: 'Rohan Deshmukh', email: 'rohan.deshmukh@gmail.com', phone: '9823011003' },
  { name: 'Sneha Patil', email: 'sneha.patil@gmail.com', phone: '9823011004' },
  { name: 'Vikram Joshi', email: 'vikram.joshi@gmail.com', phone: '9823011005' },
  { name: 'Neha Verma', email: 'neha.verma@gmail.com', phone: '9823011006' },
  { name: 'Aditya Tiwari', email: 'aditya.tiwari@gmail.com', phone: '9823011007' },
  { name: 'Pooja Thakur', email: 'pooja.thakur@gmail.com', phone: '9823011008' },
  { name: 'Karan Rajput', email: 'karan.rajput@gmail.com', phone: '9823011009' },
  { name: 'Tanvi Bhosale', email: 'tanvi.bhosale@gmail.com', phone: '9823011010' },
];

const DRIVER_SEED = [
  { name: 'Rajesh Yadav', email: 'rajesh.driver@yuvrajtravels.com', phone: '9765012001' },
  { name: 'Suresh Pawar', email: 'suresh.driver@yuvrajtravels.com', phone: '9765012002' },
  { name: 'Mahesh Shinde', email: 'mahesh.driver@yuvrajtravels.com', phone: '9765012003' },
  { name: 'Ganesh Jadhav', email: 'ganesh.driver@yuvrajtravels.com', phone: '9765012004' },
  { name: 'Ramesh Chavan', email: 'ramesh.driver@yuvrajtravels.com', phone: '9765012005' },
  { name: 'DineshMore', email: 'dinesh.driver@yuvrajtravels.com', phone: '9765012006' },
  { name: 'Santosh Kale', email: 'santosh.driver@yuvrajtravels.com', phone: '9765012007' },
  { name: 'Prakash Rathod', email: 'prakash.driver@yuvrajtravels.com', phone: '9765012008' },
  { name: 'Nilesh Gaikwad', email: 'nilesh.driver@yuvrajtravels.com', phone: '9765012009' },
  { name: 'Vijay Solanki', email: 'vijay.driver@yuvrajtravels.com', phone: '9765012010' },
].map((d) => ({ ...d, name: d.name === 'DineshMore' ? 'Dinesh More' : d.name }));

const VEHICLE_SEED = [
  { vehicleId: 'V1001', vehicleName: 'Swift Dzire', vehicleNumber: 'MH20AB1001', vehicleType: 'Sedan', seatingCapacity: 4, status: 'Available', nextServiceDate: '2027-03-15' },
  { vehicleId: 'V1002', vehicleName: 'Swift Dzire', vehicleNumber: 'MH20AB1002', vehicleType: 'Sedan', seatingCapacity: 4, status: 'Available', nextServiceDate: '2027-04-02' },
  { vehicleId: 'V1003', vehicleName: 'Swift Dzire', vehicleNumber: 'MP22CA1003', vehicleType: 'Sedan', seatingCapacity: 4, status: 'Available', nextServiceDate: '2027-03-28' },
  { vehicleId: 'V1004', vehicleName: 'Swift Dzire', vehicleNumber: 'MH20AB1004', vehicleType: 'Sedan', seatingCapacity: 4, status: 'Available', nextServiceDate: '2027-04-12' },
  { vehicleId: 'V1005', vehicleName: 'Swift Dzire', vehicleNumber: 'MH14XY1005', vehicleType: 'Sedan', seatingCapacity: 4, status: 'Available', nextServiceDate: '2027-05-04' },
  { vehicleId: 'V1006', vehicleName: 'Ertiga', vehicleNumber: 'MH20CD2006', vehicleType: 'SUV', seatingCapacity: 7, status: 'Available', nextServiceDate: '2027-04-10' },
  { vehicleId: 'V1007', vehicleName: 'Ertiga', vehicleNumber: 'MH20CD2007', vehicleType: 'SUV', seatingCapacity: 7, status: 'Available', nextServiceDate: '2027-05-01' },
  { vehicleId: 'V1008', vehicleName: 'Ertiga', vehicleNumber: 'MP22CB2008', vehicleType: 'SUV', seatingCapacity: 7, status: 'Available', nextServiceDate: '2027-04-20' },
  { vehicleId: 'V1009', vehicleName: 'Ertiga', vehicleNumber: 'MH17NY2009', vehicleType: 'SUV', seatingCapacity: 7, status: 'Available', nextServiceDate: '2027-05-18' },
  { vehicleId: 'V1010', vehicleName: 'Ertiga', vehicleNumber: 'MH20HH2010', vehicleType: 'SUV', seatingCapacity: 7, status: 'Available', nextServiceDate: '2027-05-25' },
  { vehicleId: 'V1011', vehicleName: 'Innova Crysta', vehicleNumber: 'MH20EF3011', vehicleType: 'MPV', seatingCapacity: 7, status: 'Available', nextServiceDate: '2027-05-12' },
  { vehicleId: 'V1012', vehicleName: 'Innova Crysta', vehicleNumber: 'MH20EF3012', vehicleType: 'MPV', seatingCapacity: 7, status: 'Maintenance', nextServiceDate: '2027-01-15' },
  { vehicleId: 'V1013', vehicleName: 'Innova Crysta', vehicleNumber: 'MH12PQ3013', vehicleType: 'MPV', seatingCapacity: 7, status: 'Available', nextServiceDate: '2027-06-02' },
  { vehicleId: 'V1014', vehicleName: 'Innova Crysta', vehicleNumber: 'MH20RS3014', vehicleType: 'MPV', seatingCapacity: 7, status: 'Available', nextServiceDate: '2027-06-10' },
  { vehicleId: 'V1015', vehicleName: 'Force Traveller (18 Seater)', vehicleNumber: 'MH20GH4015', vehicleType: 'Traveller', seatingCapacity: 18, status: 'Available', nextServiceDate: '2027-06-01' },
  { vehicleId: 'V1016', vehicleName: 'Force Traveller (18 Seater)', vehicleNumber: 'MH20GH4016', vehicleType: 'Traveller', seatingCapacity: 18, status: 'Available', nextServiceDate: '2027-06-08' },
  { vehicleId: 'V1017', vehicleName: 'Force Traveller (18 Seater)', vehicleNumber: 'MP22TR4017', vehicleType: 'Traveller', seatingCapacity: 18, status: 'Available', nextServiceDate: '2027-06-20' },
  { vehicleId: 'V1018', vehicleName: 'Force Traveller (22 Seater)', vehicleNumber: 'MH20GH4018', vehicleType: 'Traveller', seatingCapacity: 22, status: 'Available', nextServiceDate: '2027-06-15' },
  { vehicleId: 'V1019', vehicleName: 'Force Traveller (22 Seater)', vehicleNumber: 'MH20KL4019', vehicleType: 'Traveller', seatingCapacity: 22, status: 'Available', nextServiceDate: '2027-06-28' },
  { vehicleId: 'V1020', vehicleName: 'Force Traveller (22 Seater)', vehicleNumber: 'MH12UV4020', vehicleType: 'Traveller', seatingCapacity: 22, status: 'Available', nextServiceDate: '2027-07-05' },
].map((v) => ({
  ...v,
  pricingRules: JSON.stringify(getDefaultPricingRules(v.vehicleName)),
}));

const ROUTES = [
  { from: 'Seoni, Madhya Pradesh, India', to: 'Nagpur, Maharashtra, India', km: 135, fare: 3800 },
  { from: 'Seoni, Madhya Pradesh, India', to: 'Chhindwara, Madhya Pradesh, India', km: 72, fare: 2200 },
  { from: 'Seoni, Madhya Pradesh, India', to: 'Jabalpur, Madhya Pradesh, India', km: 155, fare: 4300 },
  { from: 'Kannad, Maharashtra, India', to: 'Chhatrapati Sambhajinagar, Maharashtra, India', km: 62, fare: 1800 },
  { from: 'Chhatrapati Sambhajinagar, Maharashtra, India', to: 'Pune, Maharashtra, India', km: 235, fare: 6400 },
  { from: 'Chhatrapati Sambhajinagar, Maharashtra, India', to: 'Shirdi, Maharashtra, India', km: 112, fare: 3200 },
  { from: 'Chhatrapati Sambhajinagar, Maharashtra, India', to: 'Nashik, Maharashtra, India', km: 185, fare: 5100 },
  { from: 'Nagpur, Maharashtra, India', to: 'Pune, Maharashtra, India', km: 710, fare: 18500 },
  { from: 'Pune, Maharashtra, India', to: 'Mumbai, Maharashtra, India', km: 150, fare: 4200 },
  { from: 'Jabalpur, Madhya Pradesh, India', to: 'Bhopal, Madhya Pradesh, India', km: 320, fare: 8800 },
];

const STATUS_PLAN: string[] = [
  ...Array(10).fill('Pending'),
  ...Array(8).fill('Confirmed'),
  ...Array(10).fill('Assigned'),
  ...Array(6).fill('Ongoing'),
  ...Array(12).fill('Completed'),
  ...Array(4).fill('Cancelled'),
];

async function seed() {
  console.log('Connecting to Google Sheets...');
  await initSheets();
  const doc = getDoc();
  if (!doc) {
    throw new Error('Google Sheets credentials missing or invalid in environment.');
  }

  const nowIso = new Date().toISOString();

  // 1. Preserve 1 Super User (admin) and replace customers with 10 dummy users
  const usersSheet = doc.sheetsByTitle['Users'];
  await usersSheet.loadHeaderRow();
  const existingUsers = await usersSheet.getRows();
  const existingAdmin = existingUsers.find((r) => r.get('role') === 'admin');

  const superAdmin = existingAdmin
    ? {
        id: existingAdmin.get('id') || 'admin-1',
        name: existingAdmin.get('name') || 'System Admin',
        email: existingAdmin.get('email') || 'admin@yuvrajtravels.com',
        phone: existingAdmin.get('phone') || '9876543210',
        password: existingAdmin.get('password') || 'adminpassword123',
        role: 'admin',
        createdAt: existingAdmin.get('createdAt') || nowIso,
      }
    : {
        id: 'admin-1',
        name: 'System Admin',
        email: 'admin@yuvrajtravels.com',
        phone: '9876543210',
        password: 'adminpassword123',
        role: 'admin',
        createdAt: nowIso,
      };

  const customerRows = CUSTOMER_SEED.map((c, idx) => ({
    id: `U${1001 + idx}`,
    name: c.name,
    email: c.email,
    phone: c.phone,
    password: 'password123',
    role: 'customer',
    createdAt: new Date(Date.now() - (20 - idx) * 86400000).toISOString(),
  }));

  await usersSheet.clearRows();
  await usersSheet.addRows([superAdmin, ...customerRows]);
  console.log(`Seeded Users: 1 super admin (${superAdmin.email}) + ${customerRows.length} customers`);

  // 2. Seed 10 Drivers
  const driversSheet = doc.sheetsByTitle['drivers'];
  await driversSheet.setHeaderRow(['id', 'name', 'email', 'phone', 'assignedVehicleId', 'status', 'password']);
  await driversSheet.clearRows();
  const driverRows = DRIVER_SEED.map((d, idx) => ({
    id: `D${1001 + idx}`,
    name: d.name,
    email: d.email,
    phone: d.phone,
    assignedVehicleId: VEHICLE_SEED[idx].vehicleId,
    status: 'Available',
    password: 'driver123',
  }));
  await driversSheet.addRows(driverRows);
  console.log(`Seeded Drivers: ${driverRows.length}`);

  // 3. Seed 20 Vehicles
  const vehiclesSheet = doc.sheetsByTitle['vehicles'];
  const vehicleHeaders = [
    'vehicleId',
    'vehicleName',
    'vehicleNumber',
    'vehicleType',
    'seatingCapacity',
    'status',
    'nextServiceDate',
    'pricingRules',
  ];
  if (vehiclesSheet.columnCount < vehicleHeaders.length) {
    await vehiclesSheet.resize({ rowCount: vehiclesSheet.rowCount, columnCount: vehicleHeaders.length });
  }
  await vehiclesSheet.setHeaderRow(vehicleHeaders);
  await vehiclesSheet.clearRows();
  await vehiclesSheet.addRows(VEHICLE_SEED);
  console.log(`Seeded Vehicles: ${VEHICLE_SEED.length}`);

  // 4. Seed 50 Bookings
  const bookingsSheet = doc.sheetsByTitle['Bookings'];
  await bookingsSheet.loadHeaderRow();
  await bookingsSheet.clearRows();

  const tripTypes = ['One-way', 'Round-trip', 'Tour', 'Car Renting', 'Wedding'];
  const rideTypes = ['Intercity', 'Airport Transfer', 'Other'];
  const revenueByMonth = new Map<string, { month: string; year: string; amount: number }>();

  const bookingRows = STATUS_PLAN.map((rideStatus, i) => {
    const customer = customerRows[i % customerRows.length];
    const route = ROUTES[i % ROUTES.length];
    const vehicle = VEHICLE_SEED[i % VEHICLE_SEED.length];
    const driver = driverRows[i % driverRows.length];
    const tripType = tripTypes[i % tripTypes.length];
    const rideType = rideTypes[i % rideTypes.length];

    const dayOffset = rideStatus === 'Completed' || rideStatus === 'Cancelled' ? -(i + 1) : (i % 14) + 1;
    const rideDateObj = new Date(Date.now() + dayOffset * 86400000);
    const rideDateStr = rideDateObj.toISOString().slice(0, 10) + `T${String(8 + (i % 10)).padStart(2, '0')}:30:00+05:30`;
    const returnDateStr =
      tripType === 'Round-trip'
        ? new Date(rideDateObj.getTime() + 2 * 86400000).toISOString().slice(0, 10) + 'T18:00:00+05:30'
        : '';

    const createdDateObj = new Date(Date.now() - (50 - i) * 3600000 * 6);
    const baseFare = tripType === 'Round-trip' ? route.fare * 2 : tripType === 'Car Renting' ? 4000 : route.fare;
    const fareAmount = baseFare + (i % 4) * 200;

    const isPaid =
      rideStatus === 'Completed' ||
      (rideStatus === 'Ongoing' && i % 2 === 0) ||
      (rideStatus === 'Confirmed' && i % 3 === 0) ||
      (rideStatus === 'Cancelled' && i % 2 === 0);
    const paymentStatus = isPaid ? 'Paid' : 'Not Paid';

    const hasAssignment = ['Assigned', 'Ongoing', 'Completed'].includes(rideStatus);
    const assignmentsJson = hasAssignment
      ? JSON.stringify([{ driverEmail: driver.email, vehicleId: vehicle.vehicleId }])
      : '';

    let refundStatus = 'No Refund';
    let refundAmount = 0;
    if (rideStatus === 'Cancelled' && isPaid) {
      refundStatus = i % 4 === 0 ? 'Processed' : 'Pending';
      refundAmount = Math.round(fareAmount * 0.5);
    }

    if (paymentStatus === 'Paid') {
      const month = createdDateObj.toLocaleString('en-US', { month: 'short' });
      const year = createdDateObj.getFullYear().toString();
      const key = `${month}-${year}`;
      const net = refundStatus === 'Processed' ? fareAmount - refundAmount : fareAmount;
      const existingRev = revenueByMonth.get(key) || { month, year, amount: 0 };
      existingRev.amount += net;
      revenueByMonth.set(key, existingRev);
    }

    const destinations =
      tripType === 'Tour'
        ? JSON.stringify([route.to, ROUTES[(i + 1) % ROUTES.length].to])
        : '';

    const weddingDetails =
      tripType === 'Wedding'
        ? JSON.stringify({
            eventLocation: route.to,
            vehiclesRequired: '2',
            decorationRequired: i % 2 === 0 ? 'Yes' : 'No',
          })
        : 'N/A';

    return {
      id: `B${10001 + i}`,
      userId: customer.id,
      userName: customer.name,
      userEmail: customer.email,
      fromLocation: tripType === 'Car Renting' ? 'Chhatrapati Sambhajinagar, Maharashtra, India' : route.from,
      toLocation: tripType === 'Car Renting' ? 'Local Rental' : route.to,
      rideDate: rideDateStr,
      rideType,
      numberOfPeople: vehicle.seatingCapacity >= 18 ? 12 + (i % 7) : Math.min(vehicle.seatingCapacity, 2 + (i % 5)),
      rideStatus,
      paymentStatus,
      fareAmount,
      timestamp: createdDateObj.toISOString(),
      tripType,
      returnDate: returnDateStr,
      destinations,
      numberOfDays: tripType === 'Car Renting' ? 2 : 1,
      numberOfCars: tripType === 'Wedding' ? 2 : 1,
      estimatedKM: tripType === 'Car Renting' ? 0 : route.km * (tripType === 'Round-trip' ? 2 : 1),
      suggestedVehicle: vehicle.vehicleName,
      isAC: i % 3 === 0 ? 'No' : 'Yes',
      routeGeometry: '[]',
      weddingDetails,
      intercityDetails: 'N/A',
      airportDetails: 'N/A',
      customRequirements: '',
      assignedDriverEmail: hasAssignment ? driver.email : '',
      assignedVehicleId: hasAssignment ? vehicle.vehicleId : '',
      assignments: assignmentsJson,
      refundStatus,
      refundAmount: refundAmount ? refundAmount.toString() : '',
    };
  });

  await bookingsSheet.addRows(bookingRows);
  console.log(`Seeded Bookings: ${bookingRows.length}`);

  // 5. Sync Revenue Logs
  const revenueSheet = doc.sheetsByTitle['Revenue Logs'];
  await revenueSheet.loadHeaderRow();
  await revenueSheet.clearRows();
  const revRows = Array.from(revenueByMonth.values()).map((r, idx) => ({
    id: `R${1001 + idx}`,
    month: r.month,
    year: r.year,
    amount: r.amount,
    timestamp: nowIso,
  }));
  if (revRows.length > 0) {
    await revenueSheet.addRows(revRows);
  }
  console.log(`Seeded Revenue Logs: ${revRows.length}`);

  // 6. Clear old System Logs so previous data is completely clean
  const systemLogsSheet = doc.sheetsByTitle['System Logs'];
  if (systemLogsSheet) {
    await systemLogsSheet.loadHeaderRow();
    await systemLogsSheet.clearRows();
    console.log('Cleared System Logs');
  }

  console.log('\nDummy data seeding complete!');
  console.log(`Super Admin: ${superAdmin.email} / ${superAdmin.password}`);
  console.log(`Sample Customer: ${customerRows[0].email} / password123`);
  console.log(`Sample Driver (/driver): ${driverRows[0].email} / driver123`);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
