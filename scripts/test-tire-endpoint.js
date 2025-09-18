const axios = require('axios');

async function testGetTruckTires() {
  try {
    console.log('Testing getTruckTires endpoint...');
    
    // Use a test JWT token with correct secret
    const jwt = require('jsonwebtoken');
    const token = jwt.sign({ userId: 'test-user', username: 'admin' }, 'your-secret-key-fleet-management-2024', { expiresIn: '1h' });
    console.log('✅ Test token generated');
    
    // Set up headers with token
    const headers = { Authorization: `Bearer ${token}` };
    
    // First get a truck name to test with
    const trucksResponse = await axios.get('http://localhost:3001/api/trucks?limit=1', { headers });
    const truck = trucksResponse.data.data[0];
    console.log(`Testing with truck: ${truck.name} (ID: ${truck.id})`);
    
    // Test the getTruckTires endpoint
    const tiresResponse = await axios.get(`http://localhost:3001/api/trucks/${truck.name}/tires`, { headers });
    console.log('✅ Tire data response received successfully!');
    console.log('Response data:', JSON.stringify(tiresResponse.data, null, 2));
    
    // Verify the response structure
    const data = tiresResponse.data;
    if (data.truckId && data.truckNumber && data.tirePressures) {
      console.log('✅ Response structure is correct');
      console.log(`Truck: ${data.truckNumber}, Tire count: ${data.tirePressures.length}`);
    } else {
      console.log('❌ Response structure is incorrect');
    }
    
  } catch (error) {
    if (error.response) {
      console.error('❌ API Error:', error.response.status, error.response.data);
    } else {
      console.error('❌ Network Error:', error.message);
    }
  }
}

testGetTruckTires();
