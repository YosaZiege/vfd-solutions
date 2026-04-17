// create-content-items.js - Script to create sample content items in the database
// Usage: node create-content-items.js [adminUserId]
// If adminUserId is provided, it will be set as the created_by and approved_by user

const path = require('path');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

// Get admin user ID from command line arguments (optional)
const adminUserId = process.argv[2];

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

// Sample content items
const contentItems = [
  {
    title: 'VFD Troubleshooting Guide',
    description: 'A comprehensive guide for troubleshooting Variable Frequency Drives.',
    content: `
# Variable Frequency Drive Troubleshooting

## Common Issues

### Overheating
- Check ambient temperature
- Inspect cooling fans
- Clean heat sinks
- Verify proper ventilation

### Communication Errors
- Check connections
- Verify protocol settings
- Test communication cables
- Restart communications

### Motor Not Starting
- Check power supply
- Verify parameter settings
- Test motor connections
- Check for fault codes

## Maintenance Tips
Regular maintenance can prevent many common issues with VFDs.

1. Clean cooling fans and heat sinks monthly
2. Check terminal connections quarterly
3. Monitor operating temperatures
4. Keep environment clean and dry
`,
    content_type: 'manufacturer_doc',
    file_url: 'https://www.soundczech.cz/temp/lorem-ipsum.pdf',
    status: 'published'
  },
  {
    title: 'PLC Programming Basics',
    description: 'Introduction to ladder logic and PLC programming concepts for beginners.',
    content: `
# PLC Programming Fundamentals

## Ladder Logic Basics

Ladder logic is the primary programming language used for PLCs. It resembles electrical relay logic diagrams.

### Key Elements
- **Inputs**: Physical devices like switches and sensors
- **Outputs**: Physical devices like motors and lights
- **Instructions**: Program operations
- **Rungs**: Individual horizontal sections of code

## Common Instructions

### Contacts
- Normally Open (NO)
- Normally Closed (NC)

### Coils
- Output Coil
- Latch/Unlatch Coils
- Timer Coils
- Counter Coils

## Example Program

A simple motor start/stop circuit:

1. Start pushbutton (normally open)
2. Stop pushbutton (normally closed)
3. Motor contactor output
4. Self-maintaining contact

## Best Practices

1. Use descriptive tags
2. Comment your code
3. Use subroutines for repeated functions
4. Test thoroughly before deployment
`,
    content_type: 'manufacturer_doc',
    file_url: 'https://www.soundczech.cz/temp/lorem-ipsum.pdf',
    status: 'published'
  },
  {
    title: 'Quick Fix for ABB VFD Error E0012',
    description: 'A field solution for handling the common overcurrent error on ABB VFDs.',
    content: `
# Quick Fix for ABB VFD Error E0012

## Error Description
Error code E0012 indicates an overcurrent condition detected by the drive. This occurs when the output current exceeds the internal trip level.

## Root Causes
1. Acceleration time too short
2. High inertia load
3. Brake resistor failure
4. Motor short circuit
5. Incorrect motor parameters

## Field Solution
In most cases, this error can be resolved by:

1. Increase the acceleration time parameter 2202 from default value to at least 30 seconds.
2. Check motor connections for any shorts or ground faults.
3. Verify that motor nameplate values match drive parameters.
4. If the problem persists after these steps, perform an autotune procedure.

## Prevention
To prevent this error from recurring:
- Regularly inspect motor connections
- Keep acceleration ramps reasonable
- Implement proper maintenance schedule
`,
    content_type: 'field_solution',
    status: 'published'
  },
  {
    title: 'Siemens S7-1200 PLC Connection Fix',
    description: 'How to resolve common connectivity issues with Siemens S7-1200 PLCs.',
    content: `
# Siemens S7-1200 PLC Connection Fix

## Problem Description
Unable to establish communication between programming software (TIA Portal) and S7-1200 PLC via Ethernet.

## Diagnosis Steps
1. Verify physical connections
2. Check IP address settings
3. Test network connectivity
4. Review firewall settings
5. Examine PG/PC interface settings

## Solution
In most field cases, the issue is related to IP address configuration. Follow these steps:

1. Use the primary Ethernet port (X1)
2. Set your PC IP address to 192.168.0.xxx (where xxx is not 1)
3. Set subnet mask to 255.255.255.0
4. Connect directly to the PLC with an Ethernet cable
5. Use TIA Portal's "Go Online" function with "PN/IE" selected
6. Select the correct network adapter
7. If prompted, use the "Show accessible devices" function

If this doesn't work, try factory resetting the PLC:
1. Power down the PLC
2. Set the mode switch to STOP
3. Hold the reset button while powering up
4. Release when LEDs flash
5. Default IP address will be 192.168.0.1
`,
    content_type: 'field_solution',
    status: 'published'
  },
  {
    title: 'Motor Control Center Maintenance Checklist',
    description: 'Comprehensive maintenance checklist for industrial motor control centers.',
    content: `
# Motor Control Center Maintenance Checklist

## Monthly Checks
- Inspect for unusual noises or vibrations
- Check ambient temperature and humidity
- Clean exterior surfaces
- Verify indicator lights are functional
- Inspect for moisture intrusion

## Quarterly Checks
- Check terminal connections for tightness
- Clean ventilation openings
- Inspect contactors for wear
- Test control circuits
- Check overload relay settings

## Annual Maintenance
- Infrared scan of all connections
- Clean interior components
- Torque all power connections
- Test circuit breakers
- Lubricate moving parts
- Verify proper grounding
- Test insulation resistance
- Clean or replace air filters
- Check for obsolete components

## Safety Procedures
1. Always de-energize before maintenance
2. Use appropriate PPE
3. Follow lockout/tagout procedures
4. Document all maintenance activities
5. Verify operation before returning to service
`,
    content_type: 'manufacturer_doc',
    file_url: 'https://www.soundczech.cz/temp/lorem-ipsum.pdf',
    status: 'published'
  }
];

async function createContentItems() {
  try {
    console.log('Starting to create content items...');
    
    let categoryIds = {};
    
    // Fetch existing categories to link content to them
    console.log('Fetching existing categories...');
    const { data: categories, error: categoryError } = await supabase
      .from('categories')
      .select('id, name, type');
      
    if (categoryError) {
      console.error('Error fetching categories:', categoryError.message);
      return;
    }
    
    if (!categories || categories.length === 0) {
      console.error('No categories found. Please run create-categories.js first.');
      return;
    }
    
    // Organize categories by type and name for easier reference
    categories.forEach(category => {
      if (!categoryIds[category.type]) {
        categoryIds[category.type] = {};
      }
      categoryIds[category.type][category.name] = category.id;
    });
    
    console.log(`Found ${categories.length} categories`);
    
    // Create each content item
    for (const item of contentItems) {
      console.log(`Creating content item: ${item.title}`);
      
      const contentData = {
        ...item,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        created_by: adminUserId || null,
        approved_by: adminUserId || null
      };
      
      // Insert the content item
      const { data: contentItem, error: contentError } = await supabase
        .from('content_items')
        .insert(contentData)
        .select('id')
        .single();
      
      if (contentError) {
        console.error(`Error creating content item "${item.title}":`, contentError.message);
        continue;
      }
      
      console.log(`Created content item with ID: ${contentItem.id}`);
      
      // Associate content with relevant categories based on title
      try {
        let categoriesToLink = [];
        
        // Check title against known categories to make associations
        // This is a simple association logic - production would need more sophisticated mapping
        if (item.title.includes('VFD')) {
          if (categoryIds.equipment_type['Variable Frequency Drive']) {
            categoriesToLink.push({
              content_id: contentItem.id,
              category_id: categoryIds.equipment_type['Variable Frequency Drive']
            });
          }
          
          if (item.title.includes('ABB') && categoryIds.manufacturer['ABB']) {
            categoriesToLink.push({
              content_id: contentItem.id,
              category_id: categoryIds.manufacturer['ABB']
            });
          }
        }
        
        if (item.title.includes('PLC')) {
          if (categoryIds.equipment_type['Programmable Logic Controller']) {
            categoriesToLink.push({
              content_id: contentItem.id,
              category_id: categoryIds.equipment_type['Programmable Logic Controller']
            });
          }
          
          if (item.title.includes('Siemens') && categoryIds.manufacturer['Siemens']) {
            categoriesToLink.push({
              content_id: contentItem.id,
              category_id: categoryIds.manufacturer['Siemens']
            });
          }
        }
        
        if (item.title.includes('Motor Control')) {
          if (categoryIds.equipment_type['Motor Control Center']) {
            categoriesToLink.push({
              content_id: contentItem.id,
              category_id: categoryIds.equipment_type['Motor Control Center']
            });
          }
        }
        
        // Add error severity category if it's a field solution
        if (item.content_type === 'field_solution' && categoryIds.error_severity) {
          // Assign medium severity by default for sample data
          if (categoryIds.error_severity['Medium']) {
            categoriesToLink.push({
              content_id: contentItem.id,
              category_id: categoryIds.error_severity['Medium']
            });
          }
        }
        
        // Insert category associations if any were found
        if (categoriesToLink.length > 0) {
          const { error: linkError } = await supabase
            .from('content_categories')
            .insert(categoriesToLink);
            
          if (linkError) {
            console.error(`Error linking categories for "${item.title}":`, linkError.message);
          } else {
            console.log(`Linked content to ${categoriesToLink.length} categories`);
          }
        } else {
          console.log('No categories matched for automatic linking');
        }
        
      } catch (error) {
        console.error(`Error processing categories for "${item.title}":`, error.message);
      }
    }
    
    console.log('\nContent item creation completed!');
    
  } catch (error) {
    console.error('Error creating content items:', error.message);
  }
}

// Execute
createContentItems();
