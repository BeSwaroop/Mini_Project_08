/**
 * GRAPH AND SHORTEST PATH ENGINE (DIJKSTRA'S ALGORITHM)
 * Engine: E2 — DSA Engine
 * Module: Graph Engine
 *
 * Description:
 * Models the KLE Technological University bus transport network as a directed,
 * weighted graph using an Adjacency List representation.
 * - Vertices: Campus and city bus stops.
 * - Edges: Physical road connections between consecutive stops on published routes.
 * - Weights: Non-negative real-world road distances (in km) and travel times (in min).
 *
 * Shortest Path:
 * Implements Dijkstra's Single-Source Shortest Path Algorithm using an indexed
 * priority queue (Min-Heap). Finds the optimal path between any two stops
 * across the 8 university routes.
 *
 * Complexity Analysis:
 * - Graph Construction: O(V + E)
 * - Dijkstra with Min-Heap: O((V + E) log V)
 * - Space Complexity: O(V + E) for adjacency list and distance map
 */

class MinHeap {
  constructor() {
    this.heap = [];
  }

  _swap(i, j) {
    const temp = this.heap[i];
    this.heap[i] = this.heap[j];
    this.heap[j] = temp;
  }

  enqueue(node, distance) {
    this.heap.push({ node, distance });
    let i = this.heap.length - 1;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.heap[i].distance < this.heap[parent].distance) {
        this._swap(i, parent);
        i = parent;
      } else {
        break;
      }
    }
  }

  dequeue() {
    if (this.heap.length === 0) return null;
    if (this.heap.length === 1) return this.heap.pop();

    const min = this.heap[0];
    this.heap[0] = this.heap.pop();
    let i = 0;
    const n = this.heap.length;

    while (true) {
      let smallest = i;
      const left = 2 * i + 1;
      const right = 2 * i + 2;

      if (left < n && this.heap[left].distance < this.heap[smallest].distance) {
        smallest = left;
      }
      if (right < n && this.heap[right].distance < this.heap[smallest].distance) {
        smallest = right;
      }

      if (smallest !== i) {
        this._swap(i, smallest);
        i = smallest;
      } else {
        break;
      }
    }

    return min;
  }

  isEmpty() {
    return this.heap.length === 0;
  }
}

export class RouteGraph {
  constructor() {
    this.vertices = new Map();      // stopId -> stopData
    this.adjacencyList = new Map(); // stopId -> Array of { to, distanceKm, timeMin, routeCode }
  }

  /**
   * Adds a stop vertex to the graph.
   * @param {number|string} stopId
   * @param {object} stopData
   */
  addVertex(stopId, stopData = {}) {
    const id = Number(stopId);
    if (!this.vertices.has(id)) {
      this.vertices.set(id, { id, ...stopData });
      this.adjacencyList.set(id, []);
    } else if (Object.keys(stopData).length > 0) {
      const existing = this.vertices.get(id);
      this.vertices.set(id, { ...existing, ...stopData });
    }
  }

  /**
   * Adds a directed, weighted edge between two stops.
   * Rejects negative weights.
   *
   * @param {number|string} fromStopId
   * @param {number|string} toStopId
   * @param {number} distanceKm - Road distance in km
   * @param {number} timeMin - Estimated travel time in minutes
   * @param {string} routeCode - Route identifier (e.g. 'R1')
   */
  addEdge(fromStopId, toStopId, distanceKm, timeMin, routeCode = 'BUS') {
    const from = Number(fromStopId);
    const to = Number(toStopId);
    const dist = Number(distanceKm);
    const time = Number(timeMin);

    if (dist < 0 || time < 0) {
      throw new Error('Graph edges cannot have negative weights.');
    }

    // Ensure vertices exist
    if (!this.vertices.has(from)) this.addVertex(from);
    if (!this.vertices.has(to)) this.addVertex(to);

    const edges = this.adjacencyList.get(from);
    edges.push({
      to,
      distanceKm: dist,
      timeMin: time,
      routeCode,
    });
  }

  /**
   * Calculates the shortest path between startStopId and endStopId using Dijkstra's algorithm.
   *
   * @param {number|string} startStopId
   * @param {number|string} endStopId
   * @param {'distance'|'time'} [weightType='distance']
   * @returns {{ path: object[], totalDistanceKm: number, totalTimeMin: number, unreachable: boolean }}
   */
  dijkstra(startStopId, endStopId, weightType = 'distance') {
    const start = Number(startStopId);
    const end = Number(endStopId);

    if (!this.vertices.has(start) || !this.vertices.has(end)) {
      return {
        path: [],
        totalDistanceKm: 0,
        totalTimeMin: 0,
        unreachable: true,
        reason: 'Start or destination stop does not exist in graph.',
      };
    }

    if (start === end) {
      const vertex = this.vertices.get(start);
      return {
        path: [vertex],
        totalDistanceKm: 0,
        totalTimeMin: 0,
        unreachable: false,
      };
    }

    const distances = new Map();
    const previous = new Map();
    const edgeUsed = new Map();
    const minHeap = new MinHeap();

    for (const vId of this.vertices.keys()) {
      distances.set(vId, Infinity);
    }

    distances.set(start, 0);
    minHeap.enqueue(start, 0);

    const visited = new Set();

    while (!minHeap.isEmpty()) {
      const { node: current, distance: currentDist } = minHeap.dequeue();

      if (visited.has(current)) continue;
      visited.add(current);

      if (current === end) {
        break; // Found shortest path to target
      }

      const neighbors = this.adjacencyList.get(current) || [];
      for (const edge of neighbors) {
        if (visited.has(edge.to)) continue;

        const weight = weightType === 'time' ? edge.timeMin : edge.distanceKm;
        const newDist = currentDist + weight;

        if (newDist < distances.get(edge.to)) {
          distances.set(edge.to, newDist);
          previous.set(edge.to, current);
          edgeUsed.set(edge.to, edge);
          minHeap.enqueue(edge.to, newDist);
        }
      }
    }

    // Check reachability
    if (distances.get(end) === Infinity) {
      return {
        path: [],
        totalDistanceKm: 0,
        totalTimeMin: 0,
        unreachable: true,
        reason: 'No connected transit route path exists between selected stops.',
      };
    }

    // Reconstruct path
    const pathNodes = [];
    let curr = end;
    let totalDist = 0;
    let totalTime = 0;

    while (curr !== undefined) {
      pathNodes.unshift(this.vertices.get(curr));
      const edge = edgeUsed.get(curr);
      if (edge) {
        totalDist += edge.distanceKm;
        totalTime += edge.timeMin;
      }
      curr = previous.get(curr);
    }

    return {
      path: pathNodes,
      totalDistanceKm: Number(totalDist.toFixed(2)),
      totalTimeMin: Math.round(totalTime),
      unreachable: false,
    };
  }

  /**
   * Helper to build graph from structured route_stops list.
   * @param {object[]} routeStopsWithDetails - Ordered stops per route with verified distance/times
   * @returns {RouteGraph}
   */
  static buildFromRouteStops(routeStopsWithDetails) {
    const graph = new RouteGraph();

    // 1. Pre-register all vertices with complete landmark & coordinate details
    for (const s of routeStopsWithDetails) {
      graph.addVertex(s.stop_id, {
        id: Number(s.stop_id),
        stop_id: Number(s.stop_id),
        name: s.stop_name,
        stop_name: s.stop_name,
        landmark: s.landmark,
        latitude: s.latitude,
        longitude: s.longitude,
      });
    }

    // 2. Group stops by route
    const routesMap = new Map();
    for (const row of routeStopsWithDetails) {
      if (!routesMap.has(row.route_id)) {
        routesMap.set(row.route_id, []);
      }
      routesMap.get(row.route_id).push(row);
    }

    // 3. For each route, sort by stop_order and add bidirectional edges
    // (Buses traverse routes to campus in the morning and return from campus in the evening)
    for (const [routeId, stops] of routesMap.entries()) {
      stops.sort((a, b) => a.stop_order - b.stop_order);

      for (let i = 0; i < stops.length - 1; i++) {
        const s = stops[i];
        const next = stops[i + 1];
        const dist = Number(s.distance_to_next_km) || 1.8;
        const time = Number(s.time_to_next_min) || 5;
        const routeCode = s.route_code || `R${routeId}`;

        // Forward connection (Morning pickup towards campus)
        graph.addEdge(s.stop_id, next.stop_id, dist, time, routeCode);
        // Reverse connection (Evening return from campus)
        graph.addEdge(next.stop_id, s.stop_id, dist, time, routeCode);
      }
    }

    return graph;
  }
}

export default RouteGraph;

