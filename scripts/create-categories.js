// create-categories.js - Script to create categories in the database
// Usage: node create-categories.js

const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Load environment variables from parent .env file
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ Error: Missing required environment variables');
  console.error('   Make sure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set in .env file');
  process.exit(1);
}

// Initialize Supabase client with service role
const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_KEY
);

// Sample categories
const equipmentTypes = [
  "Motor Control Center",
  "Variable Frequency Drive",
  "Programmable Logic Controller",
  "Circuit Breaker",
  "Transformer",
  "Generator",
  "Relay Protection",
  "Switchgear",
  "UPS System",
  "Power Distribution Unit"
];

const manufacturers = [
  "Siemens",
  "Allen-Bradley",
  "ABB",
  "Schneider Electric",
  "Eaton",
  "Honeywell",
  "General Electric",
  "Mitsubishi Electric",
  "Rockwell Automation",
  "Emerson"
];

const errorSeverities = [
  "Critical",
  "High",
  "Medium",
  "Low",
  "Informational"
];

async function createCategories() {
  try {
    console.log('Starting to create categories...');
    
    // Create equipment type categories
    console.log('Creating equipment type categories...');
    for (const equipmentType of equipmentTypes) {
      const { error } = await supabase
        .from('categories')
        .insert({
          name: equipmentType,
          type: 'equipment_type',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      
      if (error) {
        console.error(`Error creating equipment type category "${equipmentType}":`, error.message);
      } else {
        console.log(`Created equipment type: ${equipmentType}`);
      }
    }
    
    // Create manufacturer categories
    console.log('\nCreating manufacturer categories...');
    for (const manufacturer of manufacturers) {
      const { error } = await supabase
        .from('categories')
        .insert({
          name: manufacturer,
          type: 'manufacturer',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      
      if (error) {
        console.error(`Error creating manufacturer category "${manufacturer}":`, error.message);
      } else {
        console.log(`Created manufacturer: ${manufacturer}`);
      }
    }
    
    // Create error severity categories
    console.log('\nCreating error severity categories...');
    for (const severity of errorSeverities) {
      const { error } = await supabase
        .from('categories')
        .insert({
          name: severity,
          type: 'error_severity',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        });
      
      if (error) {
        console.error(`Error creating error severity category "${severity}":`, error.message);
      } else {
        console.log(`Created error severity: ${severity}`);
      }
    }
    
    console.log('\nCategory creation completed successfully!');
    
  } catch (error) {
    console.error('Error creating categories:', error.message);
  }
}

// Execute
createCategories();
