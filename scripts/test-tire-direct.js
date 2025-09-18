const { PrismaClient } = require('../prisma/generated/client');
const simplePrismaService = require('../src/services/simplePrismaService');

async function testTireDirectly() {
  const prisma = new PrismaClient();
  
  try {
    console.log('Testing getTruckTires function directly...');
    
    // Get a truck ID to test with
    const truck = await prisma.truck.findFirst({
      select: { id: true, name: true }
    });
    
    if (!truck) {
      console.log('❌ No trucks found in database');
      return;
    }
    
    console.log(`Testing with truck: ${truck.name} (ID: ${truck.id})`);
    
    // Test the getTruckTires function directly
    const result = await simplePrismaService.getTruckTires(truck.id);
    
    console.log('✅ getTruckTires function executed successfully!');
    console.log('Result:', JSON.stringify(result, null, 2));
    
    // Verify result structure
    if (result.truckId && result.truckNumber && result.tirePressures) {
      console.log('✅ Response structure is correct');
      console.log(`Truck: ${result.truckNumber}, Tire count: ${result.tirePressures.length}`);
      
      if (result.tirePressures.length > 0) {
        console.log('Sample tire data:', result.tirePressures[0]);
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

testTireDirectly();
