/**
 * AUTOMATED TESTS FOR E2 DSA ENGINE
 * KLE Technological University — Bus Booking System
 * Dr. M. S. Sheshgiri Campus, Belagavi
 */

import assert from 'assert';
import {
  mergeSort,
  quickSort,
  sortTrips,
  FIFOQueue,
  PriorityQueue,
  RouteGraph,
  searchTrips,
  getDayType,
  isTripOperatingOnDay,
  checkActiveBookingRestriction,
} from '../engines/dsa/index.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

console.log('\n======================================================');
console.log('  RUNNING UNIT & INTEGRATION TESTS: E2 DSA ENGINE');
console.log('======================================================\n');

// ----------------------------------------------------
// 1. SORTING TESTS (Merge Sort & Quick Sort)
// ----------------------------------------------------
console.log('[1/5] Testing Sorting Engine (Merge Sort & Quick Sort)...');

test('Merge Sort handles empty array', () => {
  const res = mergeSort([], (a, b) => a - b);
  assert.deepStrictEqual(res, []);
});

test('Merge Sort handles single element array', () => {
  const res = mergeSort([42], (a, b) => a - b);
  assert.deepStrictEqual(res, [42]);
});

test('Merge Sort sorts numbers correctly', () => {
  const input = [5, 2, 9, 1, 5, 6];
  const sorted = mergeSort(input, (a, b) => a - b);
  assert.deepStrictEqual(sorted, [1, 2, 5, 5, 6, 9]);
  // Verify non-mutation of input
  assert.deepStrictEqual(input, [5, 2, 9, 1, 5, 6]);
});

test('Merge Sort is stable on equal elements', () => {
  const items = [
    { id: 1, val: 10, origOrder: 'first' },
    { id: 2, val: 5, origOrder: 'a' },
    { id: 3, val: 10, origOrder: 'second' },
  ];
  const sorted = mergeSort(items, (a, b) => a.val - b.val);
  assert.strictEqual(sorted[1].origOrder, 'first');
  assert.strictEqual(sorted[2].origOrder, 'second');
});

test('Quick Sort handles empty array', () => {
  const res = quickSort([], (a, b) => a - b);
  assert.deepStrictEqual(res, []);
});

test('Quick Sort handles single element array', () => {
  const res = quickSort([100], (a, b) => a - b);
  assert.deepStrictEqual(res, [100]);
});

test('Quick Sort sorts numbers correctly with duplicate values', () => {
  const input = [8, 3, 7, 3, 1, 9, 2];
  const sorted = quickSort(input, (a, b) => a - b);
  assert.deepStrictEqual(sorted, [1, 2, 3, 3, 7, 8, 9]);
});

test('sortTrips helper supports earliest departure and latest departure', () => {
  const sampleTrips = [
    { trip_code: 'TRIP_02', departure_time: '08:15:00', total_seats: 50 },
    { trip_code: 'TRIP_01', departure_time: '07:45:00', total_seats: 52 },
    { trip_code: 'TRIP_03', departure_time: '16:30:00', total_seats: 48 },
  ];

  const earliest = sortTrips(sampleTrips, 'merge_sort', 'departure_time', 'asc');
  assert.strictEqual(earliest.sorted[0].trip_code, 'TRIP_01');
  assert.strictEqual(earliest.sorted[2].trip_code, 'TRIP_03');

  const latest = sortTrips(sampleTrips, 'quick_sort', 'departure_time', 'desc');
  assert.strictEqual(latest.sorted[0].trip_code, 'TRIP_03');
  assert.strictEqual(latest.sorted[2].trip_code, 'TRIP_01');
});

// ----------------------------------------------------
// 2. FIFO QUEUE TESTS
// ----------------------------------------------------
console.log('\n[2/5] Testing FIFO Queue Engine...');

test('FIFOQueue enqueues and dequeues in exact FIFO order', () => {
  const q = new FIFOQueue();
  assert.strictEqual(q.isEmpty(), true);
  assert.strictEqual(q.size(), 0);

  q.enqueue('Student_Aarav');
  q.enqueue('Student_Swaroop');
  q.enqueue('Student_Ananya');

  assert.strictEqual(q.size(), 3);
  assert.strictEqual(q.peek(), 'Student_Aarav');

  assert.strictEqual(q.dequeue(), 'Student_Aarav');
  assert.strictEqual(q.dequeue(), 'Student_Swaroop');
  assert.strictEqual(q.peek(), 'Student_Ananya');
  assert.strictEqual(q.size(), 1);
  assert.strictEqual(q.dequeue(), 'Student_Ananya');

  assert.strictEqual(q.isEmpty(), true);
  assert.strictEqual(q.dequeue(), null);
});

test('FIFOQueue converts to and from array', () => {
  const arr = ['A', 'B', 'C'];
  const q = FIFOQueue.fromArray(arr);
  assert.strictEqual(q.size(), 3);
  assert.deepStrictEqual(q.toArray(), ['A', 'B', 'C']);
});

// ----------------------------------------------------
// 3. PRIORITY QUEUE TESTS
// ----------------------------------------------------
console.log('\n[3/5] Testing Priority Queue Engine (Max-Heap + FIFO Tie-Breaker)...');

test('PriorityQueue dequeues higher priority items first', () => {
  const pq = new PriorityQueue();
  pq.enqueue('Regular_Student_1', 0);
  pq.enqueue('Staff_Faculty_Pass', 10);
  pq.enqueue('Emergency_Pass', 20);
  pq.enqueue('Regular_Student_2', 0);

  assert.strictEqual(pq.dequeue(), 'Emergency_Pass');
  assert.strictEqual(pq.dequeue(), 'Staff_Faculty_Pass');
});

test('PriorityQueue preserves FIFO order for equal priority entries', () => {
  const pq = new PriorityQueue();
  pq.enqueue('Student_1_First', 5);
  pq.enqueue('Student_2_Second', 5);
  pq.enqueue('Student_3_Third', 5);

  assert.strictEqual(pq.dequeue(), 'Student_1_First');
  assert.strictEqual(pq.dequeue(), 'Student_2_Second');
  assert.strictEqual(pq.dequeue(), 'Student_3_Third');
});

// ----------------------------------------------------
// 4. GRAPH & DIJKSTRA TESTS
// ----------------------------------------------------
console.log('\n[4/5] Testing Graph & Shortest-Path Engine (Dijkstra)...');

test('Graph constructs vertices and edges correctly', () => {
  const g = new RouteGraph();
  g.addVertex(1, { stop_name: 'Indal Main Gate' });
  g.addVertex(2, { stop_name: 'Nehru Nagar' });
  g.addEdge(1, 2, 1.8, 5, 'R1');

  assert.strictEqual(g.vertices.has(1), true);
  assert.strictEqual(g.adjacencyList.get(1).length, 1);
  assert.strictEqual(g.adjacencyList.get(1)[0].distanceKm, 1.8);
});

test('Graph rejects invalid negative weights', () => {
  const g = new RouteGraph();
  assert.throws(() => {
    g.addEdge(1, 2, -5, 10, 'R1');
  }, /negative weights/);
});

test('Dijkstra finds shortest path and total distance correctly', () => {
  const g = new RouteGraph();
  // 1 -> 2 (2km), 2 -> 4 (4km) [Total: 6km]
  // 1 -> 3 (1km), 3 -> 4 (2km) [Total: 3km - Shortest!]
  g.addVertex(1, { stop_name: 'Start' });
  g.addVertex(2, { stop_name: 'StopB' });
  g.addVertex(3, { stop_name: 'StopC' });
  g.addVertex(4, { stop_name: 'Campus' });

  g.addEdge(1, 2, 2.0, 5, 'R1');
  g.addEdge(2, 4, 4.0, 10, 'R1');
  g.addEdge(1, 3, 1.0, 3, 'R2');
  g.addEdge(3, 4, 2.0, 5, 'R2');

  const result = g.dijkstra(1, 4, 'distance');
  assert.strictEqual(result.unreachable, false);
  assert.strictEqual(result.totalDistanceKm, 3.0);
  assert.strictEqual(result.path.map((n) => n.id).join('->'), '1->3->4');
});

test('Dijkstra detects disconnected / unreachable vertices', () => {
  const g = new RouteGraph();
  g.addVertex(1, { stop_name: 'Stop1' });
  g.addVertex(2, { stop_name: 'IsolatedStop' });

  const result = g.dijkstra(1, 2, 'distance');
  assert.strictEqual(result.unreachable, true);
});

// ----------------------------------------------------
// 5. TRIP SEARCH & BOOKING RESTRICTION TESTS
// ----------------------------------------------------
console.log('\n[5/5] Testing Search Engine & Booking Restrictions...');

test('Trip search filters by day type accurately (Saturday vs Weekday)', () => {
  const sampleTrips = [
    { id: 1, trip_code: 'TRIP_01', operating_days: 'Mon-Sat', trip_type: 'morning_pickup' },
    { id: 3, trip_code: 'TRIP_03', operating_days: 'Mon-Fri', trip_type: 'regular_return' },
    { id: 5, trip_code: 'TRIP_05', operating_days: 'Saturday Only', trip_type: 'saturday_return' },
  ];

  // Saturday: 2026-11-07 is Saturday
  const satTrips = searchTrips(sampleTrips, { travel_date: '2026-11-07' });
  assert.strictEqual(satTrips.some((t) => t.trip_code === 'TRIP_05'), true);
  assert.strictEqual(satTrips.some((t) => t.trip_code === 'TRIP_03'), false); // TRIP_03 is Mon-Fri

  // Weekday: 2026-11-09 is Monday
  const weekdayTrips = searchTrips(sampleTrips, { travel_date: '2026-11-09' });
  assert.strictEqual(weekdayTrips.some((t) => t.trip_code === 'TRIP_05'), false); // TRIP_05 excluded on Monday
  assert.strictEqual(weekdayTrips.some((t) => t.trip_code === 'TRIP_03'), true);
});

test('Trip search filters sequential source and destination stops', () => {
  const trip = {
    id: 1,
    trip_code: 'TRIP_01',
    operating_days: 'Mon-Sat',
    trip_type: 'morning_pickup',
    stops: [
      { stop_id: 1, stop_order: 1 }, // Indal
      { stop_id: 2, stop_order: 2 }, // Nehru Nagar
      { stop_id: 28, stop_order: 6 }, // Campus
    ],
  };

  // Valid: Stop 1 -> Stop 28
  const valid = searchTrips([trip], { source_stop_id: 1, destination_stop_id: 28 });
  assert.strictEqual(valid.length, 1);

  // Invalid: Stop 28 -> Stop 1 (Reverse direction)
  const invalid = searchTrips([trip], { source_stop_id: 28, destination_stop_id: 1 });
  assert.strictEqual(invalid.length, 0);
});

test('Booking restriction prevents duplicate active booking for same date and direction', () => {
  const existingBookings = [
    { student_id: 4, travel_date: '2026-11-10', journey_direction: 'morning_pickup', status: 'confirmed', trip_code: 'TRIP_01' },
  ];

  // Attempting another morning booking on 2026-11-10
  const sameDirection = checkActiveBookingRestriction(existingBookings, [], '2026-11-10', 'morning_pickup');
  assert.strictEqual(sameDirection.allowed, false);

  // Attempting return booking on same date (allowed)
  const returnJourney = checkActiveBookingRestriction(existingBookings, [], '2026-11-10', 'regular_return');
  assert.strictEqual(returnJourney.allowed, true);

  // Attempting booking on different date (allowed)
  const diffDate = checkActiveBookingRestriction(existingBookings, [], '2026-11-11', 'morning_pickup');
  assert.strictEqual(diffDate.allowed, true);
});

console.log('\n======================================================');
console.log(`  TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
console.log('======================================================\n');

if (failed > 0) {
  process.exit(1);
}

