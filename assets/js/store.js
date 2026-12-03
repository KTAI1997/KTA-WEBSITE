// App state + localStorage persistence + audit log

let state = {
  currency: "USD",
  currentUser: null,
  users: loadUsers(),
  flights: loadFlights(),
  adminFlights: [],
  bookings: loadBookings(),
  tranzilla: loadTranzillaConfig(),
  auditLogs: ["System booted with Tranzilla PCI-DSS & XSS sanitizer active."],
  failedLoginAttempts: 0,
  lockoutUntil: 0,
  pax: { adults: 1, kids: 0, infants: 0 },
  selectedFlight: null,
  selectedReturnFlight: null,
  tripType: "oneway",
  searchLeg: "outbound",
  currentSeatLeg: "outbound",
  selectedSeats: [],
  selectedReturnSeats: [],
  occupiedSeats: [],
  occupiedReturnSeats: [],
  reservedSeatCount: 0,
  reservedReturnSeatCount: 0,
  selectableSeatNumbers: [],
  selectedVistaMare: null, // { unitId, nights, transfer }
  passengers: [],
  contact: { email: "", phone: "" },
  discountRate: 0
};

function logSecurityEvent(msg) {
  const ts = new Date().toLocaleTimeString();
  state.auditLogs.unshift(`[${ts}] ${msg}`);
  if (state.auditLogs.length > 25) state.auditLogs.pop();
  const box = document.getElementById("securityAuditList");
  if (box) {
    box.innerHTML = state.auditLogs.map(l => `<div>${escapeHTML(l)}</div>`).join("");
  }
}

function loadTranzillaConfig() {
  // Real payment settings live in Supabase secrets (Edge Functions), never in the browser.
  localStorage.removeItem("kta_tranzilla");
  return { terminal: "tranz", mode: "HOSTED_IFRAME", endpoint: "" };
}

function loadUsers() {
  // Remove legacy browser-stored passwords; Supabase Auth is the sole identity provider.
  localStorage.removeItem("kta_users");
  return [];
}

function saveUsers() {
  // User identities and roles are managed by Supabase, never localStorage.
}

function loadFlights() {
  // Flights live in Supabase (see flights-api.js). Defaults are only a fallback.
  localStorage.removeItem("kta_flights");
  return [...DEFAULT_FLIGHTS];
}

function saveFlights() {
  // Flight catalogue is stored in Supabase, never in localStorage.
}

function loadBookings() {
  // Bookings live in Supabase (see bookings-api.js), never in localStorage.
  localStorage.removeItem("kta_bookings");
  return [];
}

function saveBookings() {
  // Stored in Supabase.
}
