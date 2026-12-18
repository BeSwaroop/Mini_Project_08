/**
 * E2 — TRIP SEARCH AND FIFO WAITLIST ENGINE
 * Central Module Facade
 * KLE Technological University Bus Seat & Slot Booking System
 * Dr. M. S. Sheshgiri Campus, Belagavi
 */

import { searchTrips, getDayType, isTripOperatingOnDay } from './search/tripSearch.js';
import { mergeSort } from './sorting/mergeSort.js';
import { quickSort } from './sorting/quickSort.js';
import { FIFOQueue } from './queue/fifoQueue.js';
import { PriorityQueue } from './priorityQueue/priorityQueue.js';
import { RouteGraph } from './graph/routeGraph.js';

/**
 * Executes a chosen DSA sorting algorithm (Merge Sort or Quick Sort)
 * on a collection of trip objects.
 *
 * Supported sort keys:
 * 1. 'departure_time' (Earliest / Latest)
 * 2. 'available_seats' (Highest / Lowest remaining capacity)
 * 3. 'route_code' (R1 to R8 identifier)
 *
 * @param {object[]} trips
 * @param {'merge_sort'|'quick_sort'} [algorithm='merge_sort']
 * @param {'departure_time'|'available_seats'|'route_code'} [sortBy='departure_time']
 * @param {'asc'|'desc'} [sortOrder='asc']
 * @returns {{ sorted: object[], algorithm: string, metrics: { count: number, executionTimeMs: number } }}
 */
export function sortTrips(trips = [], algorithm = 'merge_sort', sortBy = 'departure_time', sortOrder = 'asc') {
  if (!Array.isArray(trips)) return { sorted: [], algorithm, metrics: { count: 0, executionTimeMs: 0 } };

  const startPerf = performance.now();

  const comparator = (a, b) => {
    let diff = 0;

    switch (sortBy) {
      case 'departure_time': {
        const timeA = a.departure_time || '00:00:00';
        const timeB = b.departure_time || '00:00:00';
        diff = timeA.localeCompare(timeB);
        break;
      }
      case 'available_seats': {
        const seatsA = a.available?.total ?? a.total_seats ?? 0;
        const seatsB = b.available?.total ?? b.total_seats ?? 0;
        diff = seatsA - seatsB;
        break;
      }
      case 'route_code': {
        const codeA = a.route_code || '';
        const codeB = b.route_code || '';
        diff = codeA.localeCompare(codeB);
        break;
      }
      default: {
        diff = (a.departure_time || '').localeCompare(b.departure_time || '');
      }
    }

    return sortOrder === 'desc' ? -diff : diff;
  };

  let sorted;
  if (algorithm === 'quick_sort') {
    sorted = quickSort(trips, comparator);
  } else {
    // Default to stable Merge Sort
    sorted = mergeSort(trips, comparator);
  }

  const endPerf = performance.now();

  return {
    sorted,
    algorithm: algorithm === 'quick_sort' ? 'Quick Sort (DSA)' : 'Merge Sort (DSA)',
    metrics: {
      count: sorted.length,
      sortBy,
      sortOrder,
      executionTimeMs: Number((endPerf - startPerf).toFixed(3)),
    },
  };
}

/**
 * Formats any Date object, timestamp, or date string into a consistent 'YYYY-MM-DD' string
 * in the local calendar date without timezone shift artifacts.
 *
 * @param {Date|string|number} val
 * @returns {string} YYYY-MM-DD
 */
export function formatDateOnly(val) {
  if (!val) return '';
  if (typeof val === 'string') {
    if (/^\d{4}-\d{2}-\d{2}/.test(val)) {
      return val.substring(0, 10);
    }
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      const pad = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    }
    return val;
  }
  if (val instanceof Date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${val.getFullYear()}-${pad(val.getMonth() + 1)}-${pad(val.getDate())}`;
  }
  return String(val);
}

/**
 * Validates the project's single-active-booking restriction:
 * A student may have only ONE active booking (or active waitlist entry)
 * for the same travel date and journey direction.
 *
 * @param {object[]} existingBookings - Student's past and current bookings
 * @param {object[]} existingWaitlists - Student's active waitlists
 * @param {string} travelDate - YYYY-MM-DD
 * @param {string} journeyDirection - 'morning_pickup' | 'regular_return' | 'saturday_return'
 * @returns {{ allowed: boolean, reason?: string }}
 */
export function checkActiveBookingRestriction(existingBookings = [], existingWaitlists = [], travelDate, journeyDirection) {
  const normTargetDate = formatDateOnly(travelDate);

  // Check active confirmed bookings
  const activeBooking = existingBookings.find(
    (b) =>
      formatDateOnly(b.travel_date) === normTargetDate &&
      b.journey_direction === journeyDirection &&
      b.status === 'confirmed'
  );

  if (activeBooking) {
    return {
      allowed: false,
      reason: `You already hold a confirmed booking (Trip ${activeBooking.trip_code || activeBooking.trip_id}) for ${normTargetDate} in the ${journeyDirection.replace('_', ' ')} direction.`,
    };
  }

  // Check active waitlist entries
  const activeWaitlist = existingWaitlists.find(
    (w) =>
      formatDateOnly(w.travel_date) === normTargetDate &&
      w.journey_direction === journeyDirection &&
      w.status === 'waiting'
  );

  if (activeWaitlist) {
    return {
      allowed: false,
      reason: `You are already enrolled on a waitlist for ${normTargetDate} in the ${journeyDirection.replace('_', ' ')} direction.`,
    };
  }

  return { allowed: true };
}

export {
  searchTrips,
  getDayType,
  isTripOperatingOnDay,
  mergeSort,
  quickSort,
  FIFOQueue,
  PriorityQueue,
  RouteGraph,
};

