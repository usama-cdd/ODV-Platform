/**
 * MockDataService.js
 * Provides mock data for development and testing
 */

// Mock vehicle data for the GSEATer screen
export const mockParkedVehicles = [
  {
    id: '3',
    status: 'parked',
    vehicle: 'E-Class',
    licensePlate: 'DEF456',
    customerName: 'Robert Johnson',
    waitTime: '03:13',
    vehicleMake: 'Mercedes',
    vehicleLogo: 'mercedes',
    colorIndicator: 'blue',
  },
  {
    id: '4',
    status: 'parked',
    vehicle: 'Q5',
    licensePlate: 'GHI789',
    customerName: 'Sarah Williams',
    waitTime: '04:13',
    vehicleMake: 'Audi',
    vehicleLogo: 'audi',
    colorIndicator: 'blue',
  },
  {
    id: '5',
    status: 'parked',
    vehicle: 'RX',
    licensePlate: 'JKL012',
    customerName: 'Michael Brown',
    waitTime: '05:13',
    vehicleMake: 'Lexus',
    vehicleLogo: 'lexus',
    colorIndicator: 'red',
  },
  {
    id: '6',
    status: 'parked',
    vehicle: '911',
    licensePlate: 'MNO345',
    customerName: 'Emily Davis',
    waitTime: '06:13',
    vehicleMake: 'Porsche',
    vehicleLogo: 'porsche',
    colorIndicator: 'yellow',
  },
  {
    id: '7',
    status: 'parked',
    vehicle: 'Range Rover Sport',
    licensePlate: 'PQR678',
    customerName: 'David Wilson',
    waitTime: '07:13',
    vehicleMake: 'Land Rover',
    vehicleLogo: 'land-rover',
    colorIndicator: 'green',
  },
];

// Mock assignment data for the Assignments screen
export const mockAssignments = [
  {
    id: '1',
    type: 'Valet Parking',
    priority: 'MEDIUM',
    location: 'Bellagio Hotel, Las Vegas Strip',
    time: '6:00 PM - 10:00 PM',
    vehicles: 'Multiple vehicles',
    client: 'Bellagio Events',
    rate: '$120',
    status: 'offered',
  },
  {
    id: '2',
    type: 'Valet Service',
    priority: 'HIGH',
    location: 'Caesars Palace, Las Vegas Strip',
    time: '7:00 PM - 11:00 PM',
    vehicles: 'High-end vehicles, VIP',
    client: 'Caesars Entertainment',
    rate: '$140',
    status: 'active',
  },
  {
    id: '3',
    type: 'Event Parking',
    priority: 'LOW',
    location: 'Wynn Las Vegas, Las Vegas Strip',
    time: '5:00 PM - 9:00 PM',
    vehicles: 'Corporate event, 50+',
    client: 'Wynn Resorts',
    rate: '$130',
    status: 'offered',
  },
];

// Mock user profile data
export const mockUserProfile = {
  id: 'user123',
  name: 'Doug Smith',
  role: 'Apprentice',
  level: 7,
  xp: 12485,
  badges: [
    {id: 'badge1', name: 'Speed Demon', count: 5},
    {id: 'badge2', name: 'Customer Favorite', count: 3},
    {id: 'badge3', name: 'Perfect Parking', count: 8},
  ],
  stats: {
    parked: 5,
    messages: 0,
    requested: 1,
    ready: 0,
  },
};

// Mock functions to simulate Firebase service calls
export const getParkedVehicles = () => {
  return Promise.resolve(mockParkedVehicles);
};

export const getAssignments = (status = 'offered') => {
  return Promise.resolve(mockAssignments.filter(a => a.status === status));
};

export const getUserProfile = () => {
  return Promise.resolve(mockUserProfile);
};

// Mock function to update ticket status
export const updateTicketStatus = (ticketId, newStatus) => {
  logger.debug(`Mock: Updated ticket ${ticketId} to ${newStatus}`);
  return Promise.resolve({success: true});
};

// Mock function to get returning guests
export const getReturningGuests = () => {
  return Promise.resolve([]);
};

// Export mock data as a fallback for Firebase services
export default {
  getParkedVehicles,
  getAssignments,
  getUserProfile,
  updateTicketStatus,
  getReturningGuests,
  mockParkedVehicles,
  mockAssignments,
  mockUserProfile,
};
