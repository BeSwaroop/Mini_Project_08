import pool from '../config/db.js';
import {
  mergeSort,
  quickSort,
  sortTrips,
  FIFOQueue,
  PriorityQueue,
  RouteGraph,
  searchTrips,
} from '../engines/dsa/index.js';

/**
 * Runs a complete live execution of all 5 E2 DSA modules with real metrics.
 */
export async function runDsaDemonstration(req, res) {
  try {
    // 1. Fetch real trips from database
    const [trips] = await pool.query(
      `SELECT bt.*, r.route_code, r.route_name, b.total_seats, b.bus_number
       FROM bus_trips bt
       JOIN routes r ON bt.route_id = r.id
       LEFT JOIN buses b ON bt.bus_id = b.id`
    );

    // 2. Fetch sequenced stops
    const [routeStops] = await pool.query(
      `SELECT rs.*, r.route_code, r.route_name, s.stop_name, s.landmark
       FROM route_stops rs
       JOIN routes r ON rs.route_id = r.id
       JOIN stops s ON rs.stop_id = s.id
       ORDER BY rs.route_id, rs.stop_order`
    );

    // Module 1: Search Demonstration
    const searchSample = searchTrips(trips, { journey_direction: 'morning_pickup' });

    // Module 2: Sorting Demonstration (Merge Sort vs Quick Sort)
    const mergeResult = sortTrips(trips, 'merge_sort', 'departure_time', 'asc');
    const quickResult = sortTrips(trips, 'quick_sort', 'departure_time', 'desc');

    // Module 3: FIFO Queue Demonstration
    const fifoDemo = new FIFOQueue();
    const studentsToQueue = ['02FE24BCS001 (Aarav)', '02FE24BCS019 (Swaroop)', '02FE24BCS045 (Ananya)'];
    studentsToQueue.forEach((s) => fifoDemo.enqueue(s));

    const fifoSteps = [
      { action: 'Initial Queue Size', value: fifoDemo.size() },
      { action: 'Peek Front Item', value: fifoDemo.peek() },
      { action: 'Dequeue Item', value: fifoDemo.dequeue() },
      { action: 'New Front Item', value: fifoDemo.peek() },
      { action: 'Remaining Queue Array', value: fifoDemo.toArray() },
    ];

    // Module 4: Priority Queue Demonstration (Staff / Urgent priority promotion)
    const pqDemo = new PriorityQueue();
    pqDemo.enqueue('Regular Student (Aarav)', 0);
    pqDemo.enqueue('Urgent Faculty Pass (Prof. Patil)', 10);
    pqDemo.enqueue('Regular Student (Swaroop)', 0);
    pqDemo.enqueue('Campus Exam Staff Pass', 15);

    const pqOrder = pqDemo.toArray().map((item, idx) => ({
      rank: idx + 1,
      ticket: item.data,
      priority: item.priority,
    }));

    // Module 5: Graph & Dijkstra Demonstration
    const graph = RouteGraph.buildFromRouteStops(routeStops);
    // Shortest path from Indal Main Gate (Stop 1) to Campus (Stop 28)
    const dijkstraDist = graph.dijkstra(1, 28, 'distance');
    const dijkstraTime = graph.dijkstra(1, 28, 'time');

    return res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      modules: {
        search: {
          name: 'Module 1: Trip Search Engine',
          inputDirection: 'morning_pickup',
          matchesCount: searchSample.length,
          sampleResult: searchSample.slice(0, 2),
        },
        sorting: {
          name: 'Module 2: Sorting Engine',
          mergeSort: {
            algorithm: 'Merge Sort',
            timeComplexity: 'O(N log N) Stable',
            spaceComplexity: 'O(N)',
            metrics: mergeResult.metrics,
            output: mergeResult.sorted.map((t) => `${t.trip_code} (${t.departure_time})`),
          },
          quickSort: {
            algorithm: 'Quick Sort (Middle Pivot)',
            timeComplexity: 'O(N log N) Average',
            spaceComplexity: 'O(log N)',
            metrics: quickResult.metrics,
            output: quickResult.sorted.map((t) => `${t.trip_code} (${t.departure_time})`),
          },
        },
        fifoQueue: {
          name: 'Module 3: FIFO Waitlist Queue',
          dataStructure: 'Singly Linked List with Head & Tail Pointers',
          complexity: 'Enqueue: O(1), Dequeue: O(1)',
          executionSteps: fifoSteps,
        },
        priorityQueue: {
          name: 'Module 4: Priority Queue (Staff / Urgent Access)',
          dataStructure: 'Binary Max-Heap with Monotonic Sequence Tie-Breaker',
          complexity: 'Enqueue: O(log N), Dequeue: O(log N)',
          processedOrder: pqOrder,
        },
        graph: {
          name: 'Module 5: Route Graph & Dijkstra Engine',
          representation: 'Adjacency List',
          totalVertices: graph.vertices.size,
          dijkstraShortestDistance: dijkstraDist,
          dijkstraShortestTime: dijkstraTime,
        },
      },
    });
  } catch (error) {
    console.error('runDsaDemonstration error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to run DSA demonstration.',
      error: error.message,
    });
  }
}

