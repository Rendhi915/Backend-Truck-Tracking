# Fleet Management API Documentation

Base URL: `http://localhost:3001`

## Authentication

Most endpoints require JWT authentication. Include the token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

Exceptions (no auth required):
- `POST /api/sensors/tpdata`
- `POST /api/sensors/hubdata`
- `POST /api/sensors/device`
- `POST /api/sensors/state`
- `POST /api/sensors/raw`

### Get JWT Token
```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

---

## Truck Management Endpoints

### 1. Get All Trucks
```http
GET /api/trucks
Authorization: Bearer <token>
```

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50)
- `search` (optional): Search by truck name or model
- `vendor` (optional): Filter by vendor name (e.g., `Vendor-03`)
- `vendorId` (optional): Filter by vendor (fleet_group) UUID

Notes:
- If both `vendor` and `vendorId` are provided, `vendorId` takes precedence.
- Each truck item includes latest sensor snapshots under `sensors`:
  - `fuelPercent` (from `fuel_level_event`)
  - `hubTemperature` (from `hub_temperature_event`)
  - `tires` array with `pressure`, `temperature`, `battery`, `status`, `lastUpdated`
  - `batteryAvg` (average battery across tires)

**Example:**
```http
GET /api/trucks?page=1&limit=10&search=Truck-001
```

**Filter by vendor name:**
```http
GET /api/trucks?vendor=Vendor-03&limit=20
```

**Filter by vendor UUID:**
```http
GET /api/trucks?vendorId=3f1c1c57-8c2e-4a9e-9d0b-3f7c5dd2a7b1&limit=20
```

### 2. Get Real-time Truck Locations (GeoJSON)
```http
GET /api/trucks/realtime/locations
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "type": "FeatureCollection",
    "features": [
      {
        "type": "Feature",
        "properties": {
          "id": "truck-uuid",
          "truckNumber": "Truck-001",
          "name": "Truck-001",
          "model": "Liebherr T282C",
          "status": "active",
          "speed": 45,
          "heading": 180,
          "fuel": 75,
          "payload": 0,
          "driver": null,
          "lastUpdate": "2024-01-08T10:30:00Z",
          "alertCount": 2
        },
        "geometry": {
          "type": "Point",
          "coordinates": [107.6191, -6.9175]
        }
      }
    ]
  }
}
```

### 3. Get Truck Location History by Name
```http
GET /api/trucks/{truckName}/locations
Authorization: Bearer <token>
```

**Query Parameters:**
- `timeRange` (optional): 1h, 6h, 12h, 24h, 7d (default: 24h)
- `limit` (optional): Max number of locations (default: 200)
- `minSpeed` (optional): Minimum speed filter (default: 0)

**Example:**
```http
GET /api/trucks/Truck-001/locations?timeRange=6h&limit=100&minSpeed=5
```

### 4. Get Specific Truck Details
```http
GET /api/trucks/{truckId}
Authorization: Bearer <token>
```

**Example:**
```http
GET /api/trucks/db5bae8e-af2d-4531-9eba-cf30cde1a6e6
```

### 5. Get Truck Tire Pressures
```http
GET /api/trucks/{truckId}/tires
Authorization: Bearer <token>
```

### 6. Get Truck Location History (by ID)
```http
GET /api/trucks/{truckId}/history
Authorization: Bearer <token>
```

### 7. Get Truck Alerts
```http
GET /api/trucks/{truckId}/alerts
Authorization: Bearer <token>
```

### 8. Update Truck Status
```http
PUT /api/trucks/{truckId}/status
Authorization: Bearer <token>
Content-Type: application/json

{
  "status": "active"
}
```

---

## Dashboard Endpoints

### 1. Get Dashboard Statistics
```http
GET /api/dashboard/stats
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "totalTrucks": 100,
    "activeTrucks": 85,
    "totalAlerts": 12,
    "criticalAlerts": 3,
    "averageSpeed": 42.5,
    "fuelEfficiency": 8.2
  }
}
```

### 2. Get Fleet Summary
```http
GET /api/dashboard/fleet-summary
Authorization: Bearer <token>
```

### 3. Get Alert Summary
```http
GET /api/dashboard/alerts
Authorization: Bearer <token>
```

### 4. Get Fuel Report
```http
GET /api/dashboard/fuel
Authorization: Bearer <token>
```

### 5. Get Maintenance Report
```http
GET /api/dashboard/maintenance
Authorization: Bearer <token>
```

---

## Sensor Data Endpoints

These endpoints accept JSON payloads. No authentication required.

### 1) Tire Pressure Data Ingestion (tpdata)
```http
POST /api/sensors/tpdata
Content-Type: application/json
```

You must provide EITHER a device serial number OR a truck identifier.

- Option A: Using device serial number (recommended if known)
```json
{
  "sn": "DEVAB123CD4E",
  "data": {
    "tireNo": 1,
    "pressureKpa": 720,
    "tempCelsius": 36,
    "bat": 90
  }
}
```

- Option B: Using truck identifier (controller will resolve device or create a virtual SN)
```json
{
  "truckName": "Truck-001",
  "data": {
    "tireNo": 2,
    "pressure": 700,
    "tempValue": 35,
    "bat": 88
  }
}
```

Accepted data fields (any): `tiprValue`, `pressureKpa`, or `pressure` for pressure; `tempValue` or `tempCelsius` for temperature; `bat` for battery.

Notes:
- `cmd` is optional; if provided, it must be `"tpdata"`.
- If no device is linked to the truck, the backend queues data with a virtual SN like `virtual-Truck-001`.

### 2) Hub Temperature Data Ingestion (hubdata)
```http
POST /api/sensors/hubdata
Content-Type: application/json
```

```json
{
  "sn": "DEVAB123CD4E",
  "cmd": "hubdata",
  "data": {
    "tireNo": 1,
    "tempValue": 85,
    "bat": 90
  }
}
```

### 3) GPS & Device Status Data Ingestion (device)
```http
POST /api/sensors/device
Content-Type: application/json
```

```json
{
  "sn": "DEVAB123CD4E",
  "cmd": "device",
  "data": {
    "lng": 107.6191,
    "lat": -6.9175,
    "bat1": 90,
    "bat2": 80,
    "bat3": 75,
    "lock": 0
  }
}
```

### 4) Lock State Data Ingestion (state)
```http
POST /api/sensors/state
Content-Type: application/json
```

```json
{
  "sn": "DEVAB123CD4E",
  "cmd": "state",
  "data": {
    "is_lock": 1
  }
}
```

### 5) Generic Raw Sensor Data (any type)
```http
POST /api/sensors/raw
Content-Type: application/json
```

```json
{
  "deviceSn": "DEVAB123CD4E",
  "cmdType": "custom_type",
  "data": {
    "any": "payload"
  }
}
```

### 6. Get Queue Statistics
```http
GET /api/sensors/queue/stats
Authorization: Bearer <token>
```

### 7. Trigger Queue Processing
```http
POST /api/sensors/queue/process
Authorization: Bearer <token>
```

---

## Vendor/Fleet Group Endpoints

### 1. Get All Vendors
```http
GET /api/vendors
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "vendor-uuid",
      "name": "Vendor-01",
      "description": "Fleet Group 1",
      "created_at": "2024-01-08T10:30:00Z",
      "updated_at": "2024-01-08T10:30:00Z",
      "truck_count": 25
    }
  ]
}
```

### 2. Get Specific Vendor Details
```http
GET /api/vendors/{vendorId}
Authorization: Bearer <token>
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "vendor-uuid",
    "name": "Vendor-01",
    "description": "Fleet Group 1",
    "created_at": "2024-01-08T10:30:00Z",
    "updated_at": "2024-01-08T10:30:00Z",
    "truck_count": 25,
    "trucks": [
      {
        "id": "truck-uuid",
        "name": "Truck-001",
        "code": "TRK-001",
        "model": "Liebherr T282C",
        "status": "active",
        "created_at": "2024-01-08T10:30:00Z"
      }
    ]
  }
}
```

### 3. Get Trucks for Specific Vendor
```http
GET /api/vendors/{vendorId}/trucks
Authorization: Bearer <token>
```

**Query Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50)

**Example:**
```http
GET /api/vendors/3f1c1c57-8c2e-4a9e-9d0b-3f7c5dd2a7b1/trucks?page=1&limit=20
```

---

## Driver Management Endpoints

### 1. Get All Drivers
```http
GET /api/drivers
Authorization: Bearer <token>
```

Query Parameters:
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 50)
- `status` (optional): Filter by status (`aktif`, `nonaktif`, `cuti`)
- `vendor_id` (optional): Filter by vendor ID

**Example:**
```http
GET /api/drivers?page=1&limit=50&status=aktif
```

**Response:**
```json
{
  "success": true,
  "data": {
    "drivers": [
      {
        "id": 1,
        "name": "Ahmad Supardi",
        "phone": "08123456789",
        "email": "ahmad@email.com",
        "address": "Jl. Mawar No. 1",
        "license_number": "SIM123456",
        "license_type": "SIM B2",
        "license_expiry": "2025-12-31T00:00:00.000Z",
        "id_card_number": "3201234567890001",
        "vendor_id": 1,
        "status": "aktif",
        "created_at": "2025-09-10T08:00:06.334Z",
        "updated_at": "2025-09-10T08:00:06.334Z",
        "vendor": { "id": 1, "nama_vendor": "PT Vendor Satu" }
      }
    ],
    "pagination": { "page": 1, "limit": 50, "total": 10, "totalPages": 1, "hasNext": false, "hasPrev": false }
  },
  "message": "Drivers retrieved successfully"
}
```

### 2. Get Specific Driver
```http
GET /api/drivers/{driverId}
Authorization: Bearer <token>
```

### 3. Create New Driver
```http
POST /api/drivers
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Driver Name",
  "phone": "08123456789",
  "email": "driver@email.com",
  "address": "Driver Address",
  "license_number": "SIM123456",
  "license_type": "SIM B2",
  "license_expiry": "2025-12-31",
  "id_card_number": "1234567890123456",
  "vendor_id": 1,
  "status": "aktif"
}
```

### 4. Update Driver
```http
PUT /api/drivers/{driverId}
Authorization: Bearer <token>
Content-Type: application/json
```

### 5. Deactivate (Soft Delete) Driver
```http
DELETE /api/drivers/{driverId}
Authorization: Bearer <token>
```

### 6. Get Drivers with Expiring Licenses
```http
GET /api/drivers/expiring-licenses?days=30
Authorization: Bearer <token>
```

---

## Mining Area Endpoints

### 1. Get All Mining Areas (GeoJSON)
```http
GET /api/mining-area
Authorization: Bearer <token>
```

### 2. Get Trucks in Specific Zone
```http
GET /api/mining-area/{zoneName}/trucks
Authorization: Bearer <token>
```

### 3. Get Zone Statistics
```http
GET /api/mining-area/statistics
Authorization: Bearer <token>
```

### 4. Get Zone Activity Report
```http
GET /api/mining-area/activity
Authorization: Bearer <token>
```

### 5. Check Truck in Zones
```http
GET /api/mining-area/trucks/{truckId}/zones
Authorization: Bearer <token>
```

### 6. Get Nearby Trucks
```http
GET /api/mining-area/nearby
Authorization: Bearer <token>
```

**Query Parameters:**
- `latitude` or `lat` (optional): Latitude coordinate (default: -3.55)
- `longitude` or `lng` or `lon` (optional): Longitude coordinate (default: 115.60)
- `radius` (optional): Search radius in meters (default: 1000)

**Alternative Parameter Formats:**
- `x` and `y`: Where x=longitude, y=latitude
- `center`: Format "lat,lng" (e.g., `center=-3.55,115.60`)
- `coordinates`: Array format `[lng,lat]` or string `"lng,lat"`

**Examples:**
```http
GET /api/mining-area/nearby?lat=-3.284&lng=115.214&radius=1500
GET /api/mining-area/nearby?x=115.214&y=-3.284
GET /api/mining-area/nearby?center=-3.284,115.214
GET /api/mining-area/nearby (uses default center)
```

**Response:**
```json
{
  "success": true,
  "data": {
    "searchCenter": {
      "latitude": -3.284,
      "longitude": 115.214
    },
    "radiusMeters": 1500,
    "trucks": [
      {
        "id": "truck-uuid",
        "truckNumber": "Truck-001",
        "model": "Liebherr T282C",
        "location": {
          "latitude": -3.285,
          "longitude": 115.215
        },
        "distance": 150
      }
    ],
    "count": 1
  },
  "message": "Found 1 trucks within 1500m radius"
}
```

### 7. Create Mining Zone
```http
POST /api/mining-area
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Zone A",
  "type": "mining",
  "coordinates": [[[107.6, -6.9], [107.7, -6.9], [107.7, -6.8], [107.6, -6.8], [107.6, -6.9]]]
}
```

**Alternative Body Formats:**
```json
{
  "name": "Zone A",
  "zoneType": "mining",
  "boundary": {
    "type": "Polygon",
    "coordinates": [[[107.6, -6.9], [107.7, -6.9], [107.7, -6.8], [107.6, -6.8], [107.6, -6.9]]]
  }
}
```

**Response (Success):**
```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "Zone A",
    "zoneType": "mining",
    "isActive": true,
    "createdAt": "2024-01-08T10:30:00Z"
  },
  "message": "Mining zone created successfully"
}
```

**Response (Table Not Configured):**
```json
{
  "success": false,
  "message": "Mining zone storage is not configured (table mining_zones is missing)",
  "hint": "This environment uses static GeoJSON for mining areas. To enable create/update/delete, create table mining_zones or switch to a persistence layer."
}
```

### 8. Update Mining Zone
```http
PUT /api/mining-area/{zoneId}
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Updated Zone A",
  "active": true
}
```

### 9. Delete Mining Zone
```http
DELETE /api/mining-area/{zoneId}
Authorization: Bearer <token>
```

---

## Legacy Compatibility Endpoints

### 1. Location History (Legacy)
```http
GET /api/location-history/{truckName}
Authorization: Bearer <token>
```

### 2. Get Tracking Data (Legacy)
```http
GET /api/tracking/{truckName}/history
Authorization: Bearer <token>
```

### 3. Additional Compatibility
```http
GET /api/fleet/locations
Authorization: Bearer <token>
```

---

## WebSocket Endpoints

Connect to WebSocket for real-time updates:
```
ws://localhost:3001/ws
```

**Subscribe to a channel:**
```json
{
  "type": "subscribe",
  "data": { "channel": "truck_updates" }
}
```

**Available channels:**
- `truck_updates` — Real-time truck locations and status
- `alerts` — New alerts broadcast
- `dashboard` — Dashboard statistics updates

**Sample server messages:**
```json
{
  "type": "truck_locations_update",
  "data": { "type": "FeatureCollection", "features": [] },
  "timestamp": "2025-09-11T03:43:00.000Z"
}
```

```json
{
  "type": "new_alerts",
  "data": [
    { "id": "alert-uuid", "type": "HIGH_TEMP", "severity": 5, "truckName": "Truck-001", "occurredAt": "2025-09-11T03:42:15.000Z" }
  ],
  "timestamp": "2025-09-11T03:43:00.000Z"
}
```

```json
{
  "type": "dashboard_update",
  "data": { "fleet": { "total": 100, "active": 85, "inactive": 15 }, "alerts": { "unresolved": 12 }, "maintenance": { "recentCount": 0 } },
  "timestamp": "2025-09-11T03:43:00.000Z"
}
```

---

## Error Responses

All endpoints return consistent error format:
```json
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error information"
}
```

**Common HTTP Status Codes:**
- `200` - Success
- `400` - Bad Request
- `401` - Unauthorized (missing/invalid token)
- `403` - Forbidden
- `404` - Not Found
- `500` - Internal Server Error

---

## Testing Notes

1. **Authentication Required**: All endpoints except `/api/auth/login` require JWT token
2. **Truck Identification**: Use truck `name` (e.g., "Truck-001") for name-based endpoints, `id` (UUID) for ID-based endpoints
3. **Rate Limiting**: WebSocket broadcasts every 30 seconds for locations, 15 seconds for alerts, and every 60 seconds for dashboard
4. **Data Format**: All timestamps in ISO 8601 format, coordinates in [longitude, latitude] order
5. **PostGIS**: Geographic data uses PostGIS format for spatial queries

## Sample Truck Names for Testing
- Truck-001 through Truck-100
- Use these names for testing truck-specific endpoints
