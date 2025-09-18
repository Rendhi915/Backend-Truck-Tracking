const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
});

async function testDatabaseConnection() {
  console.log('🔄 Testing database connection...');
  console.log(`📍 Host: ${process.env.DB_HOST || 'localhost'}`);
  console.log(`📍 Port: ${process.env.DB_PORT || '5432'}`);
  console.log(`📍 Database: ${process.env.DB_NAME || 'fleet_management'}`);
  console.log(`📍 User: ${process.env.DB_USER || 'postgres'}`);
  
  try {
    // Test basic connection
    console.log('\n1️⃣ Testing basic connection...');
    await prisma.$connect();
    console.log('✅ Database connected successfully');

    // Test query execution
    console.log('\n2️⃣ Testing query execution...');
    const result = await prisma.$queryRaw`SELECT NOW() as current_time, version() as db_version`;
    console.log('✅ Query executed successfully');
    console.log(`⏰ Current time: ${result[0].current_time}`);
    console.log(`🗄️ Database version: ${result[0].db_version.substring(0, 50)}...`);

    // Test truck table
    console.log('\n3️⃣ Testing truck table...');
    const truckCount = await prisma.truck.count();
    console.log(`✅ Found ${truckCount} trucks in database`);

    // Test alert_event table
    console.log('\n4️⃣ Testing alert_event table...');
    const alertCount = await prisma.alert_event.count();
    console.log(`✅ Found ${alertCount} alerts in database`);

    // Test gps_position table
    console.log('\n5️⃣ Testing gps_position table...');
    const gpsCount = await prisma.gps_position.count();
    console.log(`✅ Found ${gpsCount} GPS positions in database`);

    // Test PostGIS functionality
    console.log('\n6️⃣ Testing PostGIS functionality...');
    const postgisVersion = await prisma.$queryRaw`SELECT PostGIS_Version() as postgis_version`;
    console.log(`✅ PostGIS version: ${postgisVersion[0].postgis_version}`);

    console.log('\n🎉 All database tests passed successfully!');
    
  } catch (error) {
    console.error('\n❌ Database connection test failed:');
    console.error(`Error code: ${error.code}`);
    console.error(`Error message: ${error.message}`);
    
    if (error.code === 'P1001') {
      console.error('\n💡 Troubleshooting tips:');
      console.error('1. Check if the database server is running');
      console.error('2. Verify the connection details in .env file');
      console.error('3. Check firewall settings');
      console.error('4. Ensure the database exists');
    }
    
    process.exit(1);
  } finally {
    await prisma.$disconnect();
    console.log('\n🔌 Database connection closed');
  }
}

// Run the test
testDatabaseConnection();
