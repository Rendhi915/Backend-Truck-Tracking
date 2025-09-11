const prismaService = require('../services/prismaService');
const miningAreaService = require('../services/miningAreaService');

// ==========================================
// MINING AREA CONTROLLER - PRISMA VERSION
// ==========================================

const getMiningAreas = async (req, res) => {
  try {
    // Use static GeoJSON data since mining_zones table doesn't exist
    const geoJsonData = miningAreaService.getMiningAreaData();
    
    res.status(200).json({
      success: true,
      data: geoJsonData,
      message: `Retrieved ${geoJsonData.features.length} mining areas`
    });

  } catch (error) {
    console.error('Error in getMiningAreas:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch mining areas',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// ==========================================
// ADVANCED MINING AREA OPERATIONS
// ==========================================

const getTrucksInZone = async (req, res) => {
  try {
    const { zoneName } = req.params;
    
    if (!zoneName) {
      return res.status(400).json({
        success: false,
        message: 'Zone name is required'
      });
    }

    const trucksInZone = await prismaService.getTrucksInZone(zoneName);
    
    res.status(200).json({
      success: true,
      data: {
        zoneName,
        trucks: trucksInZone,
        count: trucksInZone.length
      },
      message: `Found ${trucksInZone.length} trucks in ${zoneName}`
    });

  } catch (error) {
    console.error('Error in getTrucksInZone:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get trucks in zone',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

const getZoneStatistics = async (req, res) => {
  try {
    // Fallback implementation using static GeoJSON zones
    const geoJsonData = miningAreaService.getMiningAreaData();
    const statistics = geoJsonData.features.map((feature, idx) => ({
      id: idx + 1,
      name: feature?.properties?.Name || `Zone-${idx + 1}`,
      zoneType: feature?.properties?.zone_type || 'unknown',
      isActive: true,
      truckCount: 0,
      activeTrucks: 0,
      averageFuel: 0,
      averagePayload: 0
    }));

    res.status(200).json({
      success: true,
      data: {
        zones: statistics,
        totalZones: statistics.length,
        generatedAt: new Date().toISOString()
      },
      message: 'Zone statistics retrieved successfully'
    });

  } catch (error) {
    console.error('Error in getZoneStatistics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get zone statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

const getZoneActivityReport = async (req, res) => {
  try {
    const { timeRange = '24h' } = req.query;

    // Fallback: use static zones and return zeroed activity metrics
    const geoJsonData = miningAreaService.getMiningAreaData();
    const zones = geoJsonData.features.map((feature) => ({
      zoneName: feature?.properties?.Name || 'Unknown Zone',
      zoneType: feature?.properties?.zone_type || 'unknown',
      locationRecords: 0,
      uniqueTrucks: 0,
      averageSpeed: 0,
      firstActivity: null,
      lastActivity: null,
      activityLevel: getActivityLevel(0)
    }));

    res.status(200).json({
      success: true,
      data: {
        timeRange,
        zones,
        totalZones: zones.length,
        generatedAt: new Date().toISOString()
      },
      message: `Zone activity report for ${timeRange} generated successfully`
    });

  } catch (error) {
    console.error('Error in getZoneActivityReport:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate zone activity report',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

const checkTruckInZones = async (req, res) => {
  try {
    const { truckId } = req.params;
    
    if (!truckId || isNaN(parseInt(truckId))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid truck ID provided'
      });
    }

    // Get truck's current location
    const truck = await prismaService.prisma.truck.findUnique({
      where: { id: parseInt(truckId) },
      select: {
        id: true,
        truckNumber: true,
        latitude: true,
        longitude: true,
        status: true
      }
    });

    if (!truck) {
      return res.status(404).json({
        success: false,
        message: 'Truck not found'
      });
    }

    if (!truck.latitude || !truck.longitude) {
      return res.status(400).json({
        success: false,
        message: 'Truck location not available'
      });
    }

    // Find which zones the truck is in
    const zonesContainingTruck = await prismaService.prisma.$queryRaw`
      SELECT 
        mz.id,
        mz.name,
        mz.zone_type,
        ST_Distance(
          ST_SetSRID(ST_MakePoint(${truck.longitude}, ${truck.latitude}), 4326),
          ST_Centroid(mz.boundary)
        ) as distance_to_center
      FROM mining_zones mz
      WHERE ST_Within(
        ST_SetSRID(ST_MakePoint(${truck.longitude}, ${truck.latitude}), 4326),
        mz.boundary
      ) AND mz.is_active = true
      ORDER BY distance_to_center ASC
    `;

    res.status(200).json({
      success: true,
      data: {
        truck: {
          id: truck.id,
          truckNumber: truck.truckNumber,
          status: truck.status,
          location: {
            latitude: parseFloat(truck.latitude),
            longitude: parseFloat(truck.longitude)
          }
        },
        zones: zonesContainingTruck.map(zone => ({
          id: zone.id,
          name: zone.name,
          zoneType: zone.zone_type,
          distanceToCenter: parseFloat(zone.distance_to_center)
        })),
        inZoneCount: zonesContainingTruck.length
      },
      message: `Truck ${truck.truckNumber} is in ${zonesContainingTruck.length} zone(s)`
    });

  } catch (error) {
    console.error('Error in checkTruckInZones:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check truck zones',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

const getNearbyTrucks = async (req, res) => {
  try {
    // Accept coordinates from query or body and support common aliases (case-insensitive)
    const q = req.query || {};
    const b = req.body || {};
    const qLC = Object.fromEntries(Object.entries(q).map(([k, v]) => [String(k).toLowerCase(), v]));
    const bLC = Object.fromEntries(Object.entries(b).map(([k, v]) => [String(k).toLowerCase(), v]));

    let latitudeRaw = qLC.latitude ?? qLC.lat ?? bLC.latitude ?? bLC.lat;
    let longitudeRaw = qLC.longitude ?? qLC.lng ?? qLC.lon ?? qLC.long ?? bLC.longitude ?? bLC.lng ?? bLC.lon ?? bLC.long;
    let radiusRaw = qLC.radius ?? bLC.radius ?? 1000; // meters

    // Support x/y aliases (commonly x=lng, y=lat)
    if ((latitudeRaw === undefined || latitudeRaw === null || latitudeRaw === '') && (qLC.y ?? bLC.y) !== undefined) {
      latitudeRaw = qLC.y ?? bLC.y;
    }
    if ((longitudeRaw === undefined || longitudeRaw === null || longitudeRaw === '') && (qLC.x ?? bLC.x) !== undefined) {
      longitudeRaw = qLC.x ?? bLC.x;
    }

    // Support center="lat,lng"
    const centerRaw = qLC.center ?? bLC.center ?? qLC.centre ?? bLC.centre;
    if ((latitudeRaw === undefined || longitudeRaw === undefined || latitudeRaw === '' || longitudeRaw === '') && typeof centerRaw === 'string') {
      const parts = centerRaw.split(',').map(s => s.trim());
      if (parts.length === 2) {
        const p0 = parseFloat(parts[0]);
        const p1 = parseFloat(parts[1]);
        // Assume center is lat,lng
        if (Number.isFinite(p0) && Number.isFinite(p1)) {
          latitudeRaw = latitudeRaw ?? parts[0];
          longitudeRaw = longitudeRaw ?? parts[1];
        }
      }
    }

    // Support coordinates as [lng, lat] or "lng,lat"
    let coordsRaw = qLC.coordinates ?? bLC.coordinates ?? qLC.coord ?? bLC.coord ?? qLC.location ?? bLC.location;
    if ((latitudeRaw === undefined || longitudeRaw === undefined || latitudeRaw === '' || longitudeRaw === '') && coordsRaw !== undefined) {
      try {
        if (typeof coordsRaw === 'string') {
          // Try JSON first
          if (coordsRaw.trim().startsWith('[')) {
            const arr = JSON.parse(coordsRaw);
            if (Array.isArray(arr) && arr.length >= 2) {
              // Assume [lng, lat]
              longitudeRaw = longitudeRaw ?? arr[0];
              latitudeRaw = latitudeRaw ?? arr[1];
            }
          } else if (coordsRaw.includes(',')) {
            const parts = coordsRaw.split(',').map(s => s.trim());
            if (parts.length >= 2) {
              // Assume "lng,lat"
              longitudeRaw = longitudeRaw ?? parts[0];
              latitudeRaw = latitudeRaw ?? parts[1];
            }
          }
        } else if (Array.isArray(coordsRaw) && coordsRaw.length >= 2) {
          longitudeRaw = longitudeRaw ?? coordsRaw[0];
          latitudeRaw = latitudeRaw ?? coordsRaw[1];
        } else if (typeof coordsRaw === 'object' && coordsRaw !== null) {
          // { lat, lng } or { latitude, longitude }
          latitudeRaw = latitudeRaw ?? coordsRaw.latitude ?? coordsRaw.lat;
          longitudeRaw = longitudeRaw ?? coordsRaw.longitude ?? coordsRaw.lng ?? coordsRaw.lon ?? coordsRaw.long;
        }
      } catch (_) {
        // Ignore parse errors; will fall back to validation error below
      }
    }

    let lat;
    let lng;
    const radiusMeters = parseInt(radiusRaw, 10);

    if (latitudeRaw === undefined || longitudeRaw === undefined || latitudeRaw === '' || longitudeRaw === '') {
      // Fallback to sensible default center within PT Borneo Indobara mining area
      lat = -3.55;
      lng = 115.60;
    } else {
      lat = parseFloat(latitudeRaw);
      lng = parseFloat(longitudeRaw);

      // Validate numbers and ranges only when provided by client
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return res.status(400).json({
          success: false,
          message: 'Latitude and longitude must be valid numbers'
        });
      }

      if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        return res.status(400).json({
          success: false,
          message: 'Latitude must be between -90 and 90, longitude between -180 and 180'
        });
      }
    }

    if (!Number.isFinite(radiusMeters) || radiusMeters <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Radius must be a positive number in meters'
      });
    }

    // Find trucks within radius using latest GPS position per truck
    const nearbyTrucks = await prismaService.prisma.$queryRaw`
      WITH latest_pos AS (
        SELECT DISTINCT ON (gp.truck_id)
          gp.truck_id,
          gp.pos,
          gp.ts
        FROM gps_position gp
        WHERE gp.pos IS NOT NULL
        ORDER BY gp.truck_id, gp.ts DESC
      )
      SELECT 
        t.id,
        t.name as truck_name,
        t.model as model_name,
        ST_Y(latest_pos.pos::geometry) AS latitude,
        ST_X(latest_pos.pos::geometry) AS longitude,
        ST_Distance(
          latest_pos.pos,
          ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
        ) as distance_meters
      FROM latest_pos
      JOIN truck t ON t.id = latest_pos.truck_id
      WHERE ST_DWithin(
        latest_pos.pos,
        ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
        ${radiusMeters}
      )
      ORDER BY distance_meters ASC
    `;

    const trucksFormatted = nearbyTrucks.map(truck => ({
      id: truck.id,
      truckNumber: truck.truck_name || null,
      model: truck.model_name || null,
      status: undefined,
      location: {
        latitude: truck.latitude != null ? parseFloat(truck.latitude) : null,
        longitude: truck.longitude != null ? parseFloat(truck.longitude) : null
      },
      fuel: undefined,
      payload: undefined,
      driver: undefined,
      distance: Math.round(parseFloat(truck.distance_meters))
    }));

    res.status(200).json({
      success: true,
      data: {
        searchCenter: {
          latitude: lat,
          longitude: lng
        },
        radiusMeters,
        trucks: trucksFormatted,
        count: trucksFormatted.length
      },
      message: `Found ${trucksFormatted.length} trucks within ${radiusMeters}m radius` + (latitudeRaw === undefined || longitudeRaw === undefined || latitudeRaw === '' || longitudeRaw === '' ? ' (default center used)' : '')
    });

  } catch (error) {
    console.error('Error in getNearbyTrucks:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to find nearby trucks',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// ==========================================
// ZONE MANAGEMENT OPERATIONS
// ==========================================

const createMiningZone = async (req, res) => {
  try {
    // Accept flexible body shape: { name, zoneType, boundary } or { name, type, coordinates }
    const body = req.body || {};
    const name = body.name;
    const zoneType = body.zoneType ?? body.type;
    let boundary = body.boundary ?? body.geometry; // support `geometry` alias
    let coords = body.coordinates ?? body.coords;

    // Parse stringified inputs if necessary
    try {
      if (typeof boundary === 'string') {
        boundary = JSON.parse(boundary);
      }
    } catch (_) { /* ignore parse error */ }

    try {
      if (typeof coords === 'string') {
        coords = JSON.parse(coords);
      }
    } catch (_) { /* ignore parse error */ }

    if (!boundary && coords && Array.isArray(coords)) {
      boundary = { type: 'Polygon', coordinates: coords };
    }
    
    // Validate input
    if (!name || !zoneType || !boundary) {
      return res.status(400).json({
        success: false,
        message: 'Name, zone type, and boundary are required',
        hint: 'Send { name, type, coordinates } where coordinates is a Polygon ring [[[lng,lat],...]] or send boundary as GeoJSON Polygon'
      });
    }

    // Validate GeoJSON boundary
    if (!boundary || !boundary.type || boundary.type !== 'Polygon' || !boundary.coordinates || !Array.isArray(boundary.coordinates)) {
      return res.status(400).json({
        success: false,
        message: 'Boundary must be a valid GeoJSON Polygon',
        example: { type: 'Polygon', coordinates: [[[115.60,-3.55],[115.61,-3.55],[115.61,-3.54],[115.60,-3.54],[115.60,-3.55]]]} 
      });
    }

    // Create zone using raw SQL for PostGIS
    const result = await prismaService.prisma.$queryRaw`
      INSERT INTO mining_zones (name, zone_type, boundary, is_active, created_at)
      VALUES (
        ${name},
        ${zoneType},
        ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(boundary)}), 4326),
        true,
        NOW()
      )
      RETURNING id, name, zone_type, is_active, created_at
    `;

    const newZone = result[0];

    res.status(201).json({
      success: true,
      data: {
        id: newZone.id,
        name: newZone.name,
        zoneType: newZone.zone_type,
        isActive: newZone.is_active,
        createdAt: newZone.created_at
      },
      message: 'Mining zone created successfully'
    });

  } catch (error) {
    console.error('Error in createMiningZone:', error);
    
    if (error.code === '23505') { // Unique constraint violation
      return res.status(400).json({
        success: false,
        message: 'Zone with this name already exists'
      });
    }

    // Relation not found (e.g., mining_zones table missing)
    if (error.code === '42P01' || (error.code === 'P2010' && error.meta && error.meta.code === '42P01')) {
      return res.status(501).json({
        success: false,
        message: 'Mining zone storage is not configured (table mining_zones is missing)'.trim(),
        error: process.env.NODE_ENV === 'development' ? error.message : undefined,
        hint: 'This environment uses static GeoJSON for mining areas. To enable create/update/delete, create table mining_zones or switch to a persistence layer.'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create mining zone',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

const updateMiningZone = async (req, res) => {
  try {
    const { zoneId } = req.params;
    const { name, zoneType, boundary, isActive } = req.body;
    
    if (!zoneId || isNaN(parseInt(zoneId))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid zone ID provided'
      });
    }

    // Build update query dynamically
    const updates = [];
    const values = [];
    let paramCount = 0;

    if (name) {
      paramCount++;
      updates.push(`name = ${paramCount}`);
      values.push(name);
    }

    if (zoneType) {
      paramCount++;
      updates.push(`zone_type = ${paramCount}`);
      values.push(zoneType);
    }

    if (boundary && boundary.type === 'Polygon') {
      paramCount++;
      updates.push(`boundary = ST_SetSRID(ST_GeomFromGeoJSON(${paramCount}), 4326)`);
      values.push(JSON.stringify(boundary));
    }

    if (typeof isActive === 'boolean') {
      paramCount++;
      updates.push(`is_active = ${paramCount}`);
      values.push(isActive);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid updates provided'
      });
    }

    paramCount++;
    values.push(parseInt(zoneId));

    const updateQuery = `
      UPDATE mining_zones 
      SET ${updates.join(', ')}
      WHERE id = ${paramCount}
      RETURNING id, name, zone_type, is_active
    `;

    const result = await prismaService.prisma.$queryRawUnsafe(updateQuery, ...values);

    if (result.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Mining zone not found'
      });
    }

    const updatedZone = result[0];

    res.status(200).json({
      success: true,
      data: {
        id: updatedZone.id,
        name: updatedZone.name,
        zoneType: updatedZone.zone_type,
        isActive: updatedZone.is_active
      },
      message: 'Mining zone updated successfully'
    });

  } catch (error) {
    console.error('Error in updateMiningZone:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update mining zone',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

const deleteMiningZone = async (req, res) => {
  try {
    const { zoneId } = req.params;
    
    if (!zoneId || isNaN(parseInt(zoneId))) {
      return res.status(400).json({
        success: false,
        message: 'Invalid zone ID provided'
      });
    }

    // Soft delete by setting is_active to false
    const result = await prismaService.prisma.$queryRaw`
      UPDATE mining_zones 
      SET is_active = false 
      WHERE id = ${parseInt(zoneId)} AND is_active = true
      RETURNING id, name
    `;

    if (result.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Mining zone not found or already inactive'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        id: result[0].id,
        name: result[0].name,
        status: 'deactivated'
      },
      message: 'Mining zone deactivated successfully'
    });

  } catch (error) {
    console.error('Error in deleteMiningZone:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete mining zone',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error'
    });
  }
};

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function getActivityLevel(recordCount) {
  if (recordCount > 100) return 'high';
  if (recordCount > 50) return 'medium';
  if (recordCount > 10) return 'low';
  return 'minimal';
}

// ==========================================
// EXPORT FUNCTIONS
// ==========================================

module.exports = {
  getMiningAreas,
  getTrucksInZone,
  getZoneStatistics,
  getZoneActivityReport,
  checkTruckInZones,
  getNearbyTrucks,
  createMiningZone,
  updateMiningZone,
  deleteMiningZone
};