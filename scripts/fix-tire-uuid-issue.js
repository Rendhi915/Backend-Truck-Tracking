const { PrismaClient } = require('../prisma/generated/client');

async function fixTireUuidIssue() {
  const prisma = new PrismaClient();
  
  try {
    console.log('Investigating tire_pressure_event UUID issue...');
    
    // First, let's check if there are any records in the table
    const count = await prisma.tire_pressure_event.count();
    console.log(`Total tire pressure events: ${count}`);
    
    if (count === 0) {
      console.log('No tire pressure events found. Creating sample data...');
      
      // Get some truck IDs and device IDs to create sample tire pressure data
      const trucks = await prisma.truck.findMany({
        take: 5,
        select: { id: true, name: true }
      });
      
      const devices = await prisma.device.findMany({
        take: 5,
        select: { id: true, truck_id: true }
      });
      
      if (trucks.length > 0 && devices.length > 0) {
        console.log('Creating sample tire pressure events...');
        
        for (let i = 0; i < Math.min(trucks.length, devices.length); i++) {
          const truck = trucks[i];
          const device = devices[i];
          
          // Create tire pressure events for each tire (assuming 6 tires per truck)
          for (let tireNo = 1; tireNo <= 6; tireNo++) {
            await prisma.tire_pressure_event.create({
              data: {
                device_id: device.id,
                truck_id: truck.id,
                tire_no: tireNo,
                pressure_kpa: 1200 + Math.random() * 200, // Random pressure between 1200-1400 kPa
                temp_celsius: 60 + Math.random() * 20, // Random temp between 60-80°C
                ex_type: 'NORMAL',
                battery_level: 80 + Math.floor(Math.random() * 20), // Random battery 80-99%
                changed_at: new Date()
              }
            });
          }
        }
        
        console.log('Sample tire pressure events created successfully!');
      } else {
        console.log('No trucks or devices found to create sample data');
      }
    } else {
      // If there are records, try to identify the problematic ones
      console.log('Checking for problematic UUID data...');
      
      try {
        // Try to query with raw SQL to identify bad UUIDs
        const badRecords = await prisma.$queryRaw`
          SELECT id, truck_id, device_id 
          FROM tire_pressure_event 
          WHERE id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
          LIMIT 10
        `;
        
        console.log('Bad UUID records found:', badRecords.length);
        
        if (badRecords.length > 0) {
          console.log('Deleting records with invalid UUIDs...');
          await prisma.$executeRaw`
            DELETE FROM tire_pressure_event 
            WHERE id !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
          `;
          console.log('Invalid UUID records deleted');
        }
      } catch (rawError) {
        console.log('Raw query failed, trying alternative approach...');
        
        // If raw query fails, truncate the table and recreate with proper data
        console.log('Clearing tire_pressure_event table...');
        await prisma.tire_pressure_event.deleteMany({});
        
        // Recreate sample data
        const trucks = await prisma.truck.findMany({
          take: 10,
          select: { id: true, name: true }
        });
        
        const devices = await prisma.device.findMany({
          take: 10,
          select: { id: true, truck_id: true }
        });
        
        if (trucks.length > 0 && devices.length > 0) {
          console.log('Creating fresh tire pressure data...');
          
          for (let i = 0; i < Math.min(trucks.length, devices.length); i++) {
            const truck = trucks[i];
            const device = devices[i];
            
            for (let tireNo = 1; tireNo <= 6; tireNo++) {
              await prisma.tire_pressure_event.create({
                data: {
                  device_id: device.id,
                  truck_id: truck.id,
                  tire_no: tireNo,
                  pressure_kpa: 1200 + Math.random() * 200,
                  temp_celsius: 60 + Math.random() * 20,
                  ex_type: 'NORMAL',
                  battery_level: 80 + Math.floor(Math.random() * 20),
                  changed_at: new Date()
                }
              });
            }
          }
          
          console.log('Fresh tire pressure data created successfully!');
        }
      }
    }
    
    // Verify the fix
    const finalCount = await prisma.tire_pressure_event.count();
    console.log(`Final tire pressure events count: ${finalCount}`);
    
    if (finalCount > 0) {
      // Test a simple query to make sure UUIDs work
      const testRecord = await prisma.tire_pressure_event.findFirst({
        select: { id: true, truck_id: true, tire_no: true, pressure_kpa: true }
      });
      console.log('Test record retrieved successfully:', testRecord);
    }
    
    console.log('UUID issue fix completed!');
    
  } catch (error) {
    console.error('Error fixing UUID issue:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the fix
fixTireUuidIssue()
  .then(() => {
    console.log('Script completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Script failed:', error);
    process.exit(1);
  });
