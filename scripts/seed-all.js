// seed-all.js - Main script to run all seed scripts in the correct order
const { execSync } = require('child_process');
const path = require('path');

// Hard-coded user ID for content association
const ADMIN_USER_ID = "24377647-095d-42f5-9fcf-38e9a789369c";

function runScript(scriptName, ...args) {
  const scriptPath = path.join(__dirname, scriptName);
  const argsString = args.length > 0 ? ' ' + args.join(' ') : '';
  
  console.log(`\nRunning ${scriptName}${argsString}...`);
  try {
    execSync(`node ${scriptPath}${argsString}`, { stdio: 'inherit' });
    console.log(`✅ ${scriptName} completed successfully\n`);
    return true;
  } catch (error) {
    console.error(`❌ Error running ${scriptName}:`, error.message);
    return false;
  }
}

async function seedAll() {
  try {
    console.log('🌱 Starting complete database seeding...');
    console.log('=============================================');
    
    // Step 1: Create categories
    console.log('\n📁 Creating categories...');
    if (!runScript('create-categories.js')) {
      return;
    }
    
    // Step 2: Create content items with the hard-coded admin user ID
    console.log('\n📄 Creating content items with admin user ID...');
    if (!runScript('create-content-items.js', ADMIN_USER_ID)) {
      return;
    }
    
    console.log('\n=============================================');
    console.log('✅ All seeding completed successfully! Database now has sample data.');
    console.log('You can now view the data in the Supabase dashboard or in the application.');
    
  } catch (error) {
    console.error('❌ Error during seeding:', error.message);
    process.exit(1);
  }
}

// Run the seeding process
seedAll();
