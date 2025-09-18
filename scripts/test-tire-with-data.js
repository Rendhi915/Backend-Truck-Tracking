const { PrismaClient } = require('../prisma/generated/client');
const simplePrismaService = require('../src/services/simplePrismaService');

async function testTireWithData() {
  const prisma = new PrismaClient();
  
  try {
    console.log('Testing getTruckTires with a truck that has tire data...');
    
    // Find a truck that has tire pressure data
    const truckWithTires = await prisma.truck.findFirst({
      where: {
        tire_pressure_event: {
          some: {}
        }
      },
      select: { id: true, name: true }
    });
    
    if (!truckWithTires) {
      console.log('❌ No trucks with tire data found');
      return;
    }
    
    console.log(`Testing with truck: ${truckWithTires.name} (ID: ${truckWithTires.id})`);
    
    // Test the getTruckTires function directly
    const result = await simplePrismaService.getTruckTires(truckWithTires.id);
    
    console.log('✅ getTruckTires function executed successfully!');
    console.log('Result:', JSON.stringify(result, null, 2));
    
    // Verify result structure
    if (result.truckId && result.truckNumber && result.tirePressures) {
      console.log('✅ Response structure is correct');
      console.log(`Truck: ${result.truckNumber}, Tire count: ${result.tirePressures.length}`);
      
      if (result.tirePressures.length > 0) {
        console.log('✅ Tire data found!');
        console.log('Sample tire data:', result.tirePressures[0]);
        
        // Check if all expected fields are present
        const sampleTire = result.tirePressures[0];
        const expectedFields = ['position', 'tireNumber', 'pressure', 'status', 'temperature', 'lastUpdated'];
        const missingFields = expectedFields.filter(field => !(field in sampleTire));
        
        if (missingFields.length === 0) {
          console.log('✅ All expected tire fields are present');
        } else {
          console.log('❌ Missing fields:', missingFields);
        }
      } else {
        console.log('❌ No tire data returned');
      }
    } else {
      console.log('❌ Response structure is incorrect');
    }
    
  } catch (error) {
    console.error('❌ Error testing getTruckTires:', error.message);
    console.error('Error details:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testTireWithData();
