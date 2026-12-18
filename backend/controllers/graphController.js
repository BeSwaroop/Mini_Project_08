import pool from '../config/db.js';
import { RouteGraph } from '../engines/dsa/index.js';

/**
 * Builds and returns the transit graph from actual MySQL route_stops data.
 */
async function buildCurrentGraph() {
  const [rows] = await pool.query(
    `SELECT rs.route_id, rs.stop_id, rs.stop_order, rs.scheduled_pickup_time,
            rs.distance_to_next_km, rs.time_to_next_min,
            r.route_code, r.route_name,
            s.stop_name, s.landmark, s.latitude, s.longitude
     FROM route_stops rs
     JOIN routes r ON rs.route_id = r.id
     JOIN stops s ON rs.stop_id = s.id
     ORDER BY rs.route_id ASC, rs.stop_order ASC`
  );

  return RouteGraph.buildFromRouteStops(rows);
}

/**
 * Returns graph topology (vertices & adjacency list) for UI visualization.
 */
export async function getGraphTopology(req, res) {
  try {
    const graph = await buildCurrentGraph();

    const vertices = Array.from(graph.vertices.values());
    const adjacency = {};
    for (const [stopId, edges] of graph.adjacencyList.entries()) {
      adjacency[stopId] = edges;
    }

    return res.status(200).json({
      success: true,
      dsa: {
        engine: 'E2 — Route Graph Engine',
        representation: 'Adjacency List',
        totalVertices: vertices.length,
        totalEdges: Object.values(adjacency).reduce((acc, e) => acc + e.length, 0),
      },
      data: {
        vertices,
        adjacencyList: adjacency,
      },
    });
  } catch (error) {
    console.error('getGraphTopology error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to construct graph topology.',
      error: error.message,
    });
  }
}

/**
 * Calculates Dijkstra Shortest Path between two stops.
 */
export async function calculateShortestPath(req, res) {
  try {
    const sourceParam =
      req.body?.source_stop_id ??
      req.body?.source ??
      req.body?.from ??
      req.body?.sourceId ??
      req.query?.source_stop_id ??
      req.query?.source ??
      req.query?.from ??
      req.query?.sourceId;

    const destParam =
      req.body?.destination_stop_id ??
      req.body?.destination ??
      req.body?.to ??
      req.body?.destId ??
      req.body?.destinationId ??
      req.query?.destination_stop_id ??
      req.query?.destination ??
      req.query?.to ??
      req.query?.destId ??
      req.query?.destinationId;

    const weight_type = req.body?.weight_type || req.query?.weight_type;
    const metric = req.body?.metric || req.query?.metric;

    const sourceId = Number(sourceParam);
    const destId = Number(destParam);

    if (!sourceId || !destId) {
      return res.status(400).json({
        success: false,
        message: 'Source Stop ID and Destination Stop ID are required.',
      });
    }

    const graph = await buildCurrentGraph();
    const chosenWeight = (metric === 'travel_time_min' || weight_type === 'time') ? 'time' : 'distance';
    const result = graph.dijkstra(sourceId, destId, chosenWeight);

    const sourceVertex = graph.vertices.get(sourceId) || {};
    const destVertex = graph.vertices.get(destId) || {};

    const formattedStops = (result.path || []).map((node) => ({
      id: node.id || node.stop_id,
      stop_id: node.id || node.stop_id,
      name: node.name || node.stop_name || `Stop ${node.id}`,
      stop_name: node.stop_name || node.name || `Stop ${node.id}`,
      landmark: node.landmark || '',
      latitude: node.latitude,
      longitude: node.longitude,
    }));

    const responsePayload = {
      success: true,
      source: sourceVertex.name || sourceVertex.stop_name || `Stop ${sourceId}`,
      destination: destVertex.name || destVertex.stop_name || `Stop ${destId}`,
      totalDistanceKm: result.totalDistanceKm,
      totalTimeMinutes: result.totalTimeMin,
      totalTimeMin: result.totalTimeMin,
      unreachable: result.unreachable,
      reason: result.reason,
      stops: formattedStops,
      path: formattedStops,
      result: {
        ...result,
        source: sourceVertex.name || sourceVertex.stop_name || `Stop ${sourceId}`,
        destination: destVertex.name || destVertex.stop_name || `Stop ${destId}`,
        totalDistanceKm: result.totalDistanceKm,
        totalTimeMinutes: result.totalTimeMin,
        stops: formattedStops,
      },
      dsa: {
        algorithm: "Dijkstra's Shortest Path Algorithm (Min-Heap)",
        weightType: chosenWeight === 'time' ? 'Estimated Travel Time (Minutes)' : 'Road Distance (Kilometers)',
        complexity: 'O((V + E) log V)',
      },
    };

    return res.status(200).json(responsePayload);
  } catch (error) {
    console.error('calculateShortestPath error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to compute shortest path.',
      error: error.message,
    });
  }
}

