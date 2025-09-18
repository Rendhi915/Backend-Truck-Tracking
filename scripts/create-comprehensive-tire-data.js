const { PrismaClient } = require('../prisma/generated/client');

async function createComprehensiveTireData() {
  const prisma = new PrismaClient();
  
  try {
    console.log('Creating comprehensive tire pressure data...');
    
    // Get all trucks and their associated devices
    const trucksWithDevices = await prisma.truck.findMany({
      include: {
        device: {
          take: 1,
          orderBy: { installed_at: 'desc' }
        }
      },
      take: 50 // Limit to first 50 trucks for performance
    });
    
    console.log(`Found ${trucksWithDevices.length} trucks to process`);
    
    let createdCount = 0;
    
    for (const truck of trucksWithDevices) {
      if (truck.device.length === 0) {
        console.log(`Skipping truck ${truck.name} - no device found`);
        continue;
      }
      
      const device = truck.device[0];
      
      // Create tire pressure events for 6 tires per truck
      for (let tireNo = 1; tireNo <= 6; tireNo++) {
        // Create multiple readings for each tire (last 3 days)
        for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
          const baseDate = new Date();
          baseDate.setDate(baseDate.getDate() - dayOffset);
          
          // Create 2-3 readings per day
          const readingsPerDay = 2 + Math.floor(Math.random() * 2);
          
          for (let reading = 0; reading < readingsPerDay; reading++) {
            const readingTime = new Date(baseDate);
            readingTime.setHours(8 + (reading * 6), Math.floor(Math.random() * 60));
            
            await prisma.tire_pressure_event.create({
              data: {
                device_id: device.id,
                truck_id: truck.id,
                tire_no: tireNo,
                pressure_kpa: 1150 + Math.random() * 300, // 1150-1450 kPa
                temp_celsius: 55 + Math.random() * 25, // 55-80°C
                ex_type: Math.random() > 0.1 ? 'NORMAL' : 'WARNING',
                battery_level: 75 + Math.floor(Math.random() * 25), // 75-99%
                changed_at: readingTime
              }
            });
            
            createdCount++;
          }
        }
      }
      
      console.log(`✅ Created tire data for truck ${truck.name}`);
    }
    
    console.log(`🎉 Successfully created ${createdCount} tire pressure events for ${trucksWithDevices.length} trucks`);
    
    // Verify the data
    const totalEvents = await prisma.tire_pressure_event.count();
    console.log(`📊 Total tire pressure events in database: ${totalEvents}`);
    
    // Test with a random truck
    const testTruck = trucksWithDevices[Math.floor(Math.random() * trucksWithDevices.length)];
    const testEvents = await prisma.tire_pressure_event.findMany({
      where: { truck_id: testTruck.id },
      orderBy: { changed_at: 'desc' },
      take: 5
    });
    
    console.log(`🔍 Sample data for truck ${testTruck.name}:`);
    testEvents.forEach(event => {
      console.log(`  Tire ${event.tire_no}: ${event.pressure_kpa.toFixed(1)} kPa, ${event.temp_celsius.toFixed(1)}°C`);
    });
    
  } catch (error) {
    console.error('❌ Error creating tire data:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

createComprehensiveTireData()
  .then(() => {
    console.log('✅ Tire data creation completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Script failed:', error);
    process.exit(1);
  });
