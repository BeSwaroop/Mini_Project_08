import db from './config/db.js';

async function inspect() {
  const [tables] = await db.query('SHOW TABLES');
  console.log('TABLES IN DB:', tables.map(t => Object.values(t)[0]));

  const [users] = await db.query('SELECT u.id, u.full_name, u.email, u.role, d.id as driver_id, d.license_number FROM users u LEFT JOIN drivers d ON u.id = d.user_id WHERE u.role = "driver"');
  console.log('EXISTING DRIVERS:', users);

  const [driversTable] = await db.query('DESCRIBE drivers');
  console.log('DRIVERS COLS:', driversTable.map(c => c.Field + ' (' + c.Type + ')'));

  const [tripsTable] = await db.query('DESCRIBE bus_trips');
  console.log('BUS_TRIPS COLS:', tripsTable.map(c => c.Field + ' (' + c.Type + ')'));

  const [trips] = await db.query('SELECT id, trip_code, route_id, bus_id, driver_id FROM bus_trips');
  console.log('BUS_TRIPS ROWS:', trips);

  const [bookingsTable] = await db.query('DESCRIBE bookings');
  console.log('BOOKINGS COLS:', bookingsTable.map(c => c.Field + ' (' + c.Type + ')'));

  const [routes] = await db.query('SELECT id, route_code, route_name FROM routes');
  console.log('ROUTES:', routes);

  process.exit(0);
}

inspect().catch(err => {
  console.error(err);
  process.exit(1);
});

