/**
 * TRIP SEARCH ENGINE IMPLEMENTATION
 * Engine: E2 — DSA Engine
 * Module: Search Engine
 *
 * Description:
 * Reusable search and filtering engine for campus bus trips.
 * Given a master set of trip records (retrieved from the DBMS), this module
 * executes candidate filtering across multiple dimensions:
 * 1. Geographical feasibility: Stop sequence (Source order < Destination order).
 * 2. Temporal feasibility: Day of week matching (Mon-Fri vs Saturday Only).
 * 3. Directional matching: Morning pickup to campus vs Evening drop from campus.
 * 4. Time filtering: Departure times matching user preference.
 * 5. Category-wise seat calculation: Female vs Male seat availability on the target date.
 */

/**
 * Determines day of week flag for a given ISO date (YYYY-MM-DD).
 * @param {string} dateString
 * @returns {'Sunday'|'Saturday'|'Weekday'}
 */
export function getDayType(dateString) {
  if (!dateString) return 'Weekday';
  const d = new Date(dateString + 'T00:00:00');
  const day = d.getDay();
  if (day === 0) return 'Sunday';
  if (day === 6) return 'Saturday';
  return 'Weekday';
}

/**
 * Checks whether a trip operates on a given day type.
 * @param {string} operatingDays - e.g., 'Mon-Fri', 'Saturday Only', 'Mon-Sat'
 * @param {string} dayType - 'Weekday', 'Saturday', or 'Sunday'
 * @returns {boolean}
 */
export function isTripOperatingOnDay(operatingDays, dayType) {
  if (dayType === 'Sunday') return false; // Campus buses do not operate on Sundays
  const daysLower = (operatingDays || '').toLowerCase();

  if (dayType === 'Saturday') {
    // Must explicitly include Saturday
    return daysLower.includes('sat') || daysLower.includes('all');
  }

  // Weekdays (Mon-Fri)
  if (daysLower.includes('saturday only')) {
    return false;
  }
  return true;
}

/**
 * Searches and filters trip records against requested criteria.
 *
 * @param {object[]} allTrips - Master list of trips with associated route stops
 * @param {object} criteria - Search parameters
 * @param {number|string} [criteria.source_stop_id]
 * @param {number|string} [criteria.destination_stop_id]
 * @param {number|string} [criteria.route_id]
 * @param {string} [criteria.route_code]
 * @param {string} [criteria.travel_date] - YYYY-MM-DD
 * @param {string} [criteria.journey_direction] - 'morning_pickup' | 'regular_return' | 'saturday_return'
 * @param {string} [criteria.departure_after] - 'HH:MM:SS'
 * @param {object[]} [activeBookings=[]] - Confirmed bookings for the target date to calculate remaining capacity
 * @returns {object[]} Filtered trips with calculated category availability
 */
export function searchTrips(allTrips, criteria = {}, activeBookings = []) {
  if (!Array.isArray(allTrips)) {
    return [];
  }

  const {
    source_stop_id,
    destination_stop_id,
    route_id,
    route_code,
    travel_date,
    journey_direction,
    departure_after,
  } = criteria;

  const dayType = travel_date ? getDayType(travel_date) : 'Weekday';

  return allTrips.filter((trip) => {
    // 1. Day of week compatibility
    if (travel_date && !isTripOperatingOnDay(trip.operating_days, dayType)) {
      return false;
    }

    // 2. Journey direction filter
    if (journey_direction && journey_direction !== 'all' && journey_direction !== '') {
      const normalizedDir = journey_direction.toLowerCase();
      const isMorning = normalizedDir === 'morning_pickup' || normalizedDir === 'to_campus' || normalizedDir.includes('morning');
      const isEvening = normalizedDir === 'regular_return' || normalizedDir === 'from_campus' || normalizedDir.includes('evening') || normalizedDir === 'return';
      const isSaturdayReturn = normalizedDir === 'saturday_return';

      if (isSaturdayReturn) {
        if (trip.trip_type !== 'saturday_return') return false;
      } else if (isMorning) {
        if (trip.trip_type !== 'morning_pickup') return false;
      } else if (isEvening) {
        if (trip.trip_type !== 'regular_return' && trip.trip_type !== 'saturday_return') return false;
      } else if (trip.trip_type !== journey_direction) {
        return false;
      }
    }

    // 3. Route ID / Route Code filter
    if (route_id && Number(route_id) > 0 && Number(trip.route_id) !== Number(route_id)) {
      return false;
    }
    if (route_code && route_code.trim() !== '' && trip.route_code?.toUpperCase() !== route_code.trim().toUpperCase()) {
      return false;
    }

    // 4. Departure time filter
    if (departure_after && departure_after.trim() !== '' && trip.departure_time < departure_after) {
      return false;
    }

    // 5. Source and Destination Stops sequential check
    const sourceId = source_stop_id && Number(source_stop_id) > 0 ? Number(source_stop_id) : null;
    const destId = destination_stop_id && Number(destination_stop_id) > 0 ? Number(destination_stop_id) : null;

    if (sourceId || destId) {
      const stops = trip.stops || [];
      if (stops.length > 0) {
        let sourceOrder = -1;
        let destOrder = -1;

        for (const s of stops) {
          if (sourceId && Number(s.stop_id) === sourceId) {
            sourceOrder = s.stop_order;
          }
          if (destId && Number(s.stop_id) === destId) {
            destOrder = s.stop_order;
          }
        }

        // If source specified, it must exist on route
        if (sourceId && sourceOrder === -1) return false;

        // If destination specified, it must exist on route
        if (destId && destOrder === -1) return false;

        // If both specified, source must appear before destination
        if (sourceId && destId && sourceOrder >= destOrder) {
          return false;
        }
      }
    }

    return true;
  }).map((trip) => {
    // 6. Calculate category-wise capacity and remaining seats (female + male + faculty = total)
    const totalSeats = Number(trip.total_seats) || 50;
    const facultyCapacity = trip.faculty_seats !== undefined && trip.faculty_seats !== null ? Number(trip.faculty_seats) : 5;
    const femaleCapacity = trip.female_seats !== undefined && trip.female_seats !== null
      ? Number(trip.female_seats)
      : Math.floor(Math.max(0, totalSeats - facultyCapacity) * 0.4);
    const maleCapacity = trip.male_seats !== undefined && trip.male_seats !== null
      ? Number(trip.male_seats)
      : Math.max(0, totalSeats - facultyCapacity - femaleCapacity);

    // Count existing confirmed bookings for this trip on this date
    const tripBookings = activeBookings.filter(
      (b) => Number(b.trip_id) === Number(trip.id || trip.trip_id) && b.status === 'confirmed'
    );

    const bookedFemale = tripBookings.filter((b) => b.category === 'female').length;
    const bookedMale = tripBookings.filter((b) => b.category === 'male').length;
    const bookedFaculty = tripBookings.filter((b) => b.category === 'faculty').length;

    const availableFemale = Math.max(0, femaleCapacity - bookedFemale);
    const availableMale = Math.max(0, maleCapacity - bookedMale);
    const availableFaculty = Math.max(0, facultyCapacity - bookedFaculty);
    const availableStudentTotal = availableFemale + availableMale;
    const availableTotal = availableStudentTotal + availableFaculty;

    return {
      ...trip,
      remaining_female_seats: availableFemale,
      remaining_male_seats: availableMale,
      remaining_faculty_seats: availableFaculty,
      available_seats: availableTotal,
      available_student_seats: availableStudentTotal,
      available_female_seats: availableFemale,
      available_male_seats: availableMale,
      available_faculty_seats: availableFaculty,
      total_booked: bookedFemale + bookedMale + bookedFaculty,
      booked_female_seats: bookedFemale,
      booked_male_seats: bookedMale,
      booked_faculty_seats: bookedFaculty,
      capacity: {
        total: totalSeats,
        female: femaleCapacity,
        male: maleCapacity,
        faculty: facultyCapacity,
      },
      available: {
        total: availableTotal,
        student_total: availableStudentTotal,
        female: availableFemale,
        male: availableMale,
        faculty: availableFaculty,
      },
      booked: {
        female: bookedFemale,
        male: bookedMale,
        faculty: bookedFaculty,
      },
    };
  });
}

export default searchTrips;

