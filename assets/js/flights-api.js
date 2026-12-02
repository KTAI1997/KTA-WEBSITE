// Flight catalogue stored in Supabase (public read, staff-only write via RLS).
// Schedule metadata is stored with each catalogue flight.
function flightFromRow(r) {
  return {
    id: r.id, flightNo: r.flight_no, airline: r.airline,
    from: r.origin, to: r.destination,
    depTime: r.departure_time || "", arrTime: r.arrival_time || "",
    duration: r.duration || "", stops: r.stops, cabin: r.cabin || "Economy",
    priceUSD: Number(r.price_usd), seats: r.seats,
    isActive: r.is_active !== false,
    scheduleType: r.schedule_type || (r.service_date ? "single" : ""),
    serviceDate: r.service_date || "",
    serviceStartDate: r.service_start_date || "",
    serviceEndDate: r.service_end_date || "",
    operatingDays: Array.isArray(r.operating_days) ? r.operating_days : []
  };
}
function flightToRow(f) {
  const recurring = f.scheduleType === "recurring";
  return {
    id: f.id, flight_no: f.flightNo, airline: f.airline,
    origin: f.from, destination: f.to,
    departure_time: f.depTime, arrival_time: f.arrTime, duration: f.duration,
    stops: f.stops, cabin: f.cabin, price_usd: f.priceUSD, seats: f.seats,
    is_active: f.isActive !== false,
    schedule_type: f.scheduleType || "single",
    service_date: recurring ? null : (f.serviceDate || null),
    service_start_date: recurring ? (f.serviceStartDate || null) : null,
    service_end_date: recurring ? (f.serviceEndDate || null) : null,
    operating_days: recurring ? (f.operatingDays || []) : []
  };
}
async function loadRemoteFlights() {
  if (!window.ktaSupabase) {
    throw new Error("Supabase client is not initialized. Check the Supabase SDK and browser connection.");
  }
  const { data, error } = await window.ktaSupabase.from("flights").select("*")
    .eq("is_active", true).order("created_at", { ascending: true });
  if (error) {
    console.error("Unable to load flights:", error);
    throw new Error("Flight catalogue query failed: " + (error.message || "Unknown database error"));
  }
  state.flights = (data || []).map(flightFromRow);
  return true;
}
// Per-date inventory loaded for the currently selected departure date.
window.ktaFlightInventoryByFlightId = window.ktaFlightInventoryByFlightId || Object.create(null);
window.ktaFlightInventoryDate = "";

async function loadFlightInventoryForDate(serviceDate) {
  const client = window.ktaSupabase;
  if (!client) throw new Error("Supabase is not connected.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(serviceDate || ""))) {
    throw new Error("Please select a valid departure date.");
  }
  const { data, error } = await client
    .from("flight_instances")
    .select("id, flight_id, service_date, seats_total, seats_available, cabin_capacity")
    .eq("service_date", serviceDate)
    .eq("is_active", true);
  if (error) throw new Error(error.message);
  const inventory = Object.create(null);
  (data || []).forEach(row => { inventory[row.flight_id] = row; });
  window.ktaFlightInventoryByFlightId = inventory;
  window.ktaFlightInventoryDate = serviceDate;
  return inventory;
}

function getFlightInventory(flightId, serviceDate) {
  if (window.ktaFlightInventoryDate !== serviceDate) return null;
  return window.ktaFlightInventoryByFlightId?.[flightId] || null;
}

async function saveRemoteFlights(flights) {
  if (!window.ktaSupabase) throw new Error("Supabase is not connected.");
  const { error } = await window.ktaSupabase.from("flights")
    .upsert(flights.map(flightToRow), { onConflict: "flight_no" });
  if (error) throw new Error(error.message);
}
async function refreshFlights() {
  const ok = await loadRemoteFlights();
  if (ok) { renderDestinations(); renderVistaMareCards(); renderFlightResults(); updateAdminStats(); }
}
