#!/usr/bin/env node

/**
 * ABRUZZI VEHICLE TICKETS SEEDER
 * Seeds 10 different vehicle types for testing in GSEAT Pro
 * Location: Abruzzi Ristorante, Langhorne, PA
 */

// Load environment variables from parent directory
require('dotenv').config({ path: '../.env' });

const { createClient } = require('@supabase/supabase-js');

// Supabase configuration - using service role key for data insertion
const supabaseUrl = 'https://bmmfmmdpphbndezgugtx.supabase.co';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'sb_secret_z57yGN2b8mcTaNB2Cn2aYw_9wahzKuZ';

console.log('🔑 Using Supabase key:', supabaseKey.substring(0, 20) + '...');

const supabase = createClient(supabaseUrl, supabaseKey);

// Constants
const ABRUZZI_LOCATION_ID = '30be6af5-255b-4ded-a2ed-acbc83d06336';
const DOUG_VALET_ID = 'f8877476-d40d-43af-9b1b-47132dc04615';

// 15 Different Vehicle Types with Realistic Data and Diverse Colors
const VEHICLE_TYPES = [
  {
    make: 'Tesla',
    model: 'Model S',
    color: 'Pearl White',
    year: 2023,
    licensePlate: 'TESLA1',
    customerName: 'Sarah Johnson',
    customerPhone: '+1-555-0101',
    parkingSpot: 'Valet Zone A-1'
  },
  {
    make: 'BMW',
    model: 'X5',
    color: 'Jet Black',
    year: 2022,
    licensePlate: 'BMW-X5',
    customerName: 'Michael Chen',
    customerPhone: '+1-555-0102',
    parkingSpot: 'Valet Zone A-2'
  },
  {
    make: 'Mercedes-Benz',
    model: 'E-Class',
    color: 'Silver Metallic',
    year: 2023,
    licensePlate: 'MERC-E',
    customerName: 'Emily Rodriguez',
    customerPhone: '+1-555-0103',
    parkingSpot: 'Valet Zone A-3'
  },
  {
    make: 'Audi',
    model: 'Q7',
    color: 'Glacier White',
    year: 2022,
    licensePlate: 'AUDI-Q7',
    customerName: 'David Thompson',
    customerPhone: '+1-555-0104',
    parkingSpot: 'Valet Zone A-4'
  },
  {
    make: 'Porsche',
    model: '911 Carrera',
    color: 'Guards Red',
    year: 2023,
    licensePlate: 'POR911',
    customerName: 'Jessica Williams',
    customerPhone: '+1-555-0105',
    parkingSpot: 'Valet Zone A-5'
  },
  {
    make: 'Lexus',
    model: 'RX 350',
    color: 'Atomic Silver',
    year: 2022,
    licensePlate: 'LEX-RX',
    customerName: 'Robert Martinez',
    customerPhone: '+1-555-0106',
    parkingSpot: 'Valet Zone A-6'
  },
  {
    make: 'Range Rover',
    model: 'Sport',
    color: 'Santorini Black',
    year: 2023,
    licensePlate: 'RR-SPRT',
    customerName: 'Amanda Davis',
    customerPhone: '+1-555-0107',
    parkingSpot: 'Valet Zone A-7'
  },
  {
    make: 'Cadillac',
    model: 'Escalade',
    color: 'Crystal White',
    year: 2022,
    licensePlate: 'CAD-ESC',
    customerName: 'Christopher Lee',
    customerPhone: '+1-555-0108',
    parkingSpot: 'Valet Zone A-8'
  },
  {
    make: 'Maserati',
    model: 'Levante',
    color: 'Blu Emozione',
    year: 2023,
    licensePlate: 'MASER8',
    customerName: 'Victoria Brown',
    customerPhone: '+1-555-0109',
    parkingSpot: 'Valet Zone A-9'
  },
  {
    make: 'Jaguar',
    model: 'F-PACE',
    color: 'British Racing Green',
    year: 2022,
    licensePlate: 'JAG-FP',
    customerName: 'Alexander Wilson',
    customerPhone: '+1-555-0110',
    parkingSpot: 'Valet Zone A-10'
  },
  {
    make: 'Ferrari',
    model: '488 GTB',
    color: 'Rosso Corsa',
    year: 2023,
    licensePlate: 'FERR488',
    customerName: 'Isabella Romano',
    customerPhone: '+1-555-0111',
    parkingSpot: 'Valet Zone A-11'
  },
  {
    make: 'Lamborghini',
    model: 'Huracan',
    color: 'Arancio Borealis',
    year: 2022,
    licensePlate: 'LAMBO1',
    customerName: 'Marcus Sterling',
    customerPhone: '+1-555-0112',
    parkingSpot: 'Valet Zone A-12'
  },
  {
    make: 'Bentley',
    model: 'Continental GT',
    color: 'Midnight Emerald',
    year: 2023,
    licensePlate: 'BENT-GT',
    customerName: 'Sophia Blackwood',
    customerPhone: '+1-555-0113',
    parkingSpot: 'Valet Zone A-13'
  },
  {
    make: 'McLaren',
    model: '720S',
    color: 'Papaya Spark',
    year: 2022,
    licensePlate: 'MCL720',
    customerName: 'James Hartwell',
    customerPhone: '+1-555-0114',
    parkingSpot: 'Valet Zone A-14'
  },
  {
    make: 'Rolls-Royce',
    model: 'Ghost',
    color: 'Arctic White',
    year: 2023,
    licensePlate: 'RR-GHST',
    customerName: 'Catherine Pemberton',
    customerPhone: '+1-555-0115',
    parkingSpot: 'Valet Zone A-15'
  }
];

// Ticket statuses to vary the data
const TICKET_STATUSES = ['created', 'parked', 'requested', 'retrieving'];

/**
 * Generate a random ticket status
 */
function getRandomStatus() {
  return TICKET_STATUSES[Math.floor(Math.random() * TICKET_STATUSES.length)];
}

/**
 * Generate parking location with some variety
 */
function generateParkingLocation(index) {
  const levels = ['Level 1', 'Level 2', 'Ground Floor'];
  const zones = ['A', 'B', 'C'];
  const level = levels[index % levels.length];
  const zone = zones[Math.floor(index / 3) % zones.length];
  const spot = (index % 20) + 1;
  return `${level} - Zone ${zone} - Spot ${spot}`;
}

/**
 * Create a single ticket
 */
async function createTicket(vehicleData, index) {
  const now = new Date();
  const createdAt = new Date(now.getTime() - (index * 5 * 60 * 1000)); // Stagger by 5 minutes

  const ticketData = {
    location_id: ABRUZZI_LOCATION_ID,
    vehicle_make: vehicleData.make,
    vehicle_model: vehicleData.model,
    vehicle_color: vehicleData.color,
    vehicle: `${vehicleData.color} ${vehicleData.make} ${vehicleData.model}`,
    license_plate: vehicleData.licensePlate,
    customer_name: vehicleData.customerName,
    customer_phone: vehicleData.customerPhone,
    status: getRandomStatus(),
    parking_location: generateParkingLocation(index),
    parking_spot: vehicleData.parkingSpot,
    rate_id: 'standard_valet',
    rate_label: 'Standard Valet Service',
    price_amount: 25.00,
    created_at: createdAt.toISOString(),
    data_source: 'gseat_pro_seeder',
    metadata: {
      seeded: true,
      vehicle_year: vehicleData.year,
      seeder_version: '1.0',
      location_name: 'Abruzzi Ristorante'
    }
  };

  return ticketData;
}

/**
 * Main seeding function
 */
async function seedAbruzziTickets() {
  console.log('🎫 Starting Abruzzi Vehicle Tickets Seeding...');
  console.log(`📍 Location: Abruzzi Ristorante (${ABRUZZI_LOCATION_ID})`);
  console.log(`👤 Valet: Doug English (${DOUG_VALET_ID})`);
  console.log(`🚗 Seeding ${VEHICLE_TYPES.length} different vehicle types\n`);

  const tickets = [];
  const errors = [];

  // Create tickets for each vehicle type
  for (let i = 0; i < VEHICLE_TYPES.length; i++) {
    const vehicle = VEHICLE_TYPES[i];
    console.log(`Creating ticket ${i + 1}/${VEHICLE_TYPES.length}: ${vehicle.color} ${vehicle.make} ${vehicle.model} (${vehicle.licensePlate})`);

    try {
      const ticketData = await createTicket(vehicle, i);

      // Insert ticket into Supabase
      const { data, error } = await supabase
        .from('tickets')
        .insert(ticketData)
        .select()
        .single();

      if (error) {
        console.error(`❌ Error creating ticket for ${vehicle.make} ${vehicle.model}:`, error.message);
        errors.push({ vehicle, error: error.message });
      } else {
        console.log(`✅ Created ticket #${data.id} for ${vehicle.customerName}`);
        tickets.push(data);
      }

      // Small delay to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));

    } catch (err) {
      console.error(`❌ Unexpected error for ${vehicle.make} ${vehicle.model}:`, err.message);
      errors.push({ vehicle, error: err.message });
    }
  }

  // Summary
  console.log('\n📊 SEEDING SUMMARY');
  console.log('==================');
  console.log(`✅ Successfully created: ${tickets.length} tickets`);
  console.log(`❌ Errors encountered: ${errors.length} tickets`);

  if (tickets.length > 0) {
    console.log('\n🎫 Created Tickets:');
    tickets.forEach((ticket, index) => {
      console.log(`   ${index + 1}. ${ticket.vehicle} (${ticket.license_plate}) - Status: ${ticket.status}`);
    });
  }

  if (errors.length > 0) {
    console.log('\n❌ Errors:');
    errors.forEach((error, index) => {
      console.log(`   ${index + 1}. ${error.vehicle.make} ${error.vehicle.model}: ${error.error}`);
    });
  }

  console.log('\n🏁 Seeding completed!');
  console.log('💡 You can now test these tickets in GSEAT Pro at Abruzzi Ristorante');

  return { tickets, errors };
}

/**
 * Run the seeder
 */
if (require.main === module) {
  seedAbruzziTickets()
    .then(({ tickets, errors }) => {
      process.exit(errors.length > 0 ? 1 : 0);
    })
    .catch((error) => {
      console.error('💥 Fatal error during seeding:', error);
      process.exit(1);
    });
}

module.exports = { seedAbruzziTickets, VEHICLE_TYPES };