// Admin console and role-limited staff workspace.
const STAFF_TITLE_LABELS = {
  reservations_specialist: "Reservations Specialist",
  ticketing_officer: "Ticketing Officer",
  flight_operations_officer: "Flight Operations Officer",
  customer_support_specialist: "Customer Support Specialist",
  finance_officer: "Finance Officer",
  sales_representative: "Sales Representative",
  supervisor: "Supervisor",
  administration_officer: "Administration Officer"
};
function formatKtaDate(dateValue) {
  if (!dateValue) return "—";
  const match = String(dateValue).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const parsed = new Date(dateValue);
  return Number.isNaN(parsed.getTime()) ? String(dateValue) : parsed.toLocaleDateString("en-GB");
}
function getStaffPermissions() {
  const user = state.currentUser || {};
  if (user.role === "admin") return { admin: true, tasks: true, bookings: true, confirmBookings: true, flights: true, finance: true };
  const title = user.jobTitle || "";
  return {
    admin: false,
    tasks: true,
    bookings: ["reservations_specialist","ticketing_officer","customer_support_specialist","sales_representative","supervisor"].includes(title),
    confirmBookings: ["reservations_specialist","ticketing_officer"].includes(title),
    flights: ["flight_operations_officer","supervisor"].includes(title),
    finance: ["finance_officer","supervisor"].includes(title)
  };
}
function canAccessStaffTab(tab) {
  const p = getStaffPermissions();
  if (p.admin) return ["excel","users","customers","tasks","bookings","insurance","staffFinance"].includes(tab);
  return (tab === "tasks" && p.tasks) || (tab === "bookings" && p.bookings) || (tab === "staffFinance" && p.finance);
}
function configureStaffWorkspace() {
  const user = state.currentUser;
  if (!user || !["admin","agent"].includes(user.role)) return;
  const p = getStaffPermissions();
  const badge = document.getElementById("adminConsoleBadge");
  const heading = document.getElementById("adminConsoleTitle");
  const description = document.getElementById("adminConsoleDescription");
  const kpis = document.getElementById("adminKpiGrid");
  if (badge) badge.textContent = p.admin ? "ADMIN CONSOLE" : "STAFF WORKSPACE";
  if (heading) heading.textContent = p.admin ? "K.T.A Operations & Bookings" : "K.T.A Staff Workspace";
  if (description) description.textContent = p.admin
    ? "Manage flights, bookings, payments, and staff."
    : (STAFF_TITLE_LABELS[user.jobTitle] || "Staff member") + " · Access is limited to your assigned work areas.";
  if (kpis) kpis.classList.toggle("hidden", !p.admin);
  const visibility = {
    adminTabExcel: p.admin, adminTabUsers: p.admin, adminTabCustomers: p.admin, adminTabTasks: true,
    adminTabBookings: p.admin || p.bookings, adminTabInsurance: p.admin, adminTabStaffFinance: p.finance
  };
  Object.entries(visibility).forEach(([id,show]) => document.getElementById(id)?.classList.toggle("hidden", !show));
  if (!p.admin) {
    document.getElementById("adminPaneExcel")?.classList.add("hidden");
    document.getElementById("adminPaneUsers")?.classList.add("hidden");
    document.getElementById("adminPaneCustomers")?.classList.add("hidden");
    switchAdminTab("tasks");
  }
}

function switchAdminTab(tab) {
  if (!canAccessStaffTab(tab)) return alert("Your job title does not have access to this area.");
  const panes = ["excel", "users", "customers", "tasks", "bookings", "insurance", "staffFinance"];
  panes.forEach(p => {
    const cap = p.charAt(0).toUpperCase() + p.slice(1);
    document.getElementById("adminPane" + cap).classList.toggle("hidden", p !== tab);
    document.getElementById("adminTab" + cap).className = p === tab
      ? "px-3.5 py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 transition"
      : "px-3.5 py-2 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-white transition";
  });
  if (tab === "excel") loadAdminFlights().catch(err => console.error("Unable to load admin flight catalogue:", err));
  if (tab === "users") renderAdminUsers();
  if (tab === "customers") loadAccounts();
  if (tab === "tasks") loadStaffTasks().catch(showStaffTaskError);
  if (tab === "bookings") { renderAdminBookings(); loadBookingChangeRequests(); }
  if (tab === "insurance") loadInsuranceManager().catch(showInsuranceError);
  if (tab === "staffFinance") loadStaffFinance().catch(err => console.error("Unable to load finance summary:", err));
}

function updateAdminStats() {
  document.getElementById("adminFlightCount").textContent = state.flights.length;
  const catalogueCount = Array.isArray(state.adminFlights) && state.adminFlights.length ? state.adminFlights.length : state.flights.length;
  document.getElementById("catalogTotalLabel").textContent = catalogueCount;
  document.getElementById("adminUserCount").textContent = state.users.length;
  const totalRevUSD = state.bookings
    .filter(b => b.status === "confirmed")
    .reduce((sum, b) => sum + (b.totalUSD || 0), 0);
  document.getElementById("adminRevenueTotal").textContent = formatMoney(totalRevUSD);
  const paidEl = document.getElementById("adminPaidWaitingCount");
  if (paidEl) paidEl.textContent = state.bookings.filter(b => b.status === "pending" && b.payment && b.payment.reported).length;
  const pendingEl = document.getElementById("adminPendingCount");
  if (pendingEl) pendingEl.textContent = state.bookings.filter(b => b.status === "pending").length;
  renderAdminFlightsTable();
}

function renderAdminFlightsTable() {
  const tbody = document.getElementById("adminFlightsTableBody");
  const flights = Array.isArray(state.adminFlights) ? state.adminFlights : state.flights;
  tbody.innerHTML = flights.map(f => `
    <tr>
      <td class="py-2 px-3 font-mono font-bold text-sky-300">${escapeHTML(f.flightNo)}</td>
      <td class="py-2 px-3">${escapeHTML(f.airline)}</td>
      <td class="py-2 px-3 font-bold">${escapeHTML(f.from)} → ${escapeHTML(f.to)}</td>
      <td class="py-2 px-3">${escapeHTML(f.depTime)} - ${escapeHTML(f.arrTime)} (${escapeHTML(f.duration)})</td>
      <td class="py-2 px-3 text-xs">${f.scheduleType === "recurring" ? `<strong>${escapeHTML(formatKtaDate(f.serviceStartDate))} → ${escapeHTML(formatKtaDate(f.serviceEndDate))}</strong><div class="text-slate-400">${(f.operatingDays || []).map(n => ["","Mon","Tue","Wed","Thu","Fri","Sat","Sun"][n]).join(", ")}</div>` : escapeHTML(f.serviceDate ? formatKtaDate(f.serviceDate) : "Date not set")}</td>
      <td class="py-2 px-3">${f.stops === 0 ? "Direct" : escapeHTML(f.stops) + " Stop"}</td>
      <td class="py-2 px-3">${escapeHTML(f.cabin)}</td>
      <td class="py-2 px-3 font-bold">$${escapeHTML(f.priceUSD)}</td>
      <td class="py-2 px-3">${escapeHTML(f.seats)}</td>
      <td class="py-2 px-3"><span class="px-2 py-1 rounded-full text-[10px] font-bold ${f.isActive === false ? "bg-slate-500/20 text-slate-300" : "bg-emerald-500/20 text-emerald-300"}">${f.isActive === false ? "INACTIVE" : "ACTIVE"}</span></td>
      <td class="py-2 px-3 text-right whitespace-nowrap">
        <div class="inline-flex gap-1.5">
          <button type="button" onclick="toggleAdminFlightStatus('${escapeHTML(f.flightNo)}')" class="px-2.5 py-1.5 rounded-lg ${f.isActive === false ? "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200" : "bg-amber-500/20 hover:bg-amber-500/30 text-amber-200"} font-bold text-[11px] transition">${f.isActive === false ? "Activate" : "Deactivate"}</button>
          <button type="button" onclick="openFlightDateCapacities('${escapeHTML(f.flightNo)}')" class="px-2.5 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-200 font-bold text-[11px] transition">Date seats</button>
          <button type="button" onclick="openEditAdminFlight('${escapeHTML(f.flightNo)}')" class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 font-bold text-[11px] transition">Edit</button>
          <button type="button" onclick="deleteAdminFlight('${escapeHTML(f.flightNo)}')" class="px-2.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-bold text-[11px] transition">Delete</button>
        </div>
      </td>
    </tr>
  `).join("");
}

async function openFlightDateCapacities(flightNo) {
  const catalogue = Array.isArray(state.adminFlights) ? state.adminFlights : state.flights;
  const flight = catalogue.find(f => String(f.flightNo).trim().toUpperCase() === String(flightNo).trim().toUpperCase());
  if (!flight) return alert("Flight not found. Please refresh and try again.");
  if (state.currentUser?.role !== "admin") return alert("Only administrators can change date-specific seat capacities.");

  let modal = document.getElementById("flightDateCapacityModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "flightDateCapacityModal";
    modal.className = "fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/80 p-4";
    document.body.appendChild(modal);
  }
  modal.innerHTML =
    '<div class="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">' +
      '<div class="flex items-center justify-between gap-4 mb-2"><div>' +
        '<h3 class="text-lg font-extrabold text-white">Seat capacity by date · ' + escapeHTML(flight.flightNo) + '</h3>' +
        '<p class="text-xs text-slate-400 mt-1">' + escapeHTML(flight.from) + ' → ' + escapeHTML(flight.to) + '. Set a separate total capacity for every operating date.</p>' +
      '</div><button type="button" onclick="document.getElementById(\'flightDateCapacityModal\').remove()" class="text-slate-400 hover:text-white text-2xl">×</button></div>' +
      '<div id="flightDateCapacityContent" class="py-4 text-sm text-slate-300">Loading flight dates…</div>' +
      '<div class="flex justify-end"><button type="button" onclick="document.getElementById(\'flightDateCapacityModal\').remove()" class="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-bold">Close</button></div>' +
    '</div>';
  const content = document.getElementById("flightDateCapacityContent");
  try {
    const result = await window.ktaSupabase.from("flight_instances")
      .select("id, service_date, seats_total, seats_available, is_active")
      .eq("flight_id", flight.id).eq("is_active", true)
      .order("service_date", { ascending: true });
    if (result.error) throw result.error;
    const data = result.data || [];
    if (!data.length) {
      content.innerHTML = '<p class="py-6 text-center text-slate-400">No active operating dates found for this flight.</p>';
      return;
    }
    const rows = data.map(row => {
      const sold = Number(row.seats_total) - Number(row.seats_available);
      return '<tr>' +
        '<td class="py-3 pr-3 font-bold text-white whitespace-nowrap">' + escapeHTML(formatKtaDate(row.service_date)) + '</td>' +
        '<td class="py-3 px-2"><input id="capacity-' + escapeHTML(row.id) + '" type="number" min="' + sold + '" step="1" value="' + Number(row.seats_total) + '" class="w-24 rounded-lg border border-white/10 bg-slate-800 px-2.5 py-2 text-white"></td>' +
        '<td class="py-3 px-2 text-slate-300">' + sold + '</td>' +
        '<td class="py-3 px-2 font-bold text-emerald-300">' + Number(row.seats_available) + '</td>' +
        '<td class="py-3 pl-2 text-right"><button type="button" onclick="saveFlightDateCapacity(\'' + escapeHTML(row.id) + '\',\'' + escapeHTML(flight.flightNo) + '\')" class="px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-bold">Save</button></td>' +
      '</tr>';
    }).join("");
    content.innerHTML =
      '<div class="overflow-x-auto"><table class="w-full text-left text-xs">' +
      '<thead><tr class="border-b border-white/10 text-slate-400"><th class="py-2 pr-3">Flight date</th><th class="py-2 px-2">Total seats</th><th class="py-2 px-2">Sold</th><th class="py-2 px-2">Available now</th><th class="py-2 pl-2 text-right">Action</th></tr></thead>' +
      '<tbody class="divide-y divide-white/5">' + rows + '</tbody></table></div>' +
      '<p class="text-[11px] text-slate-400 mt-3">Sold seats are protected. You cannot set a date capacity below the number already sold.</p>';
  } catch (error) {
    content.innerHTML = '<p class="text-rose-300">Could not load date capacities: ' + escapeHTML(error.message || "Unknown error") + '</p>';
  }
}

async function saveFlightDateCapacity(instanceId, flightNo) {
  const input = document.getElementById("capacity-" + instanceId);
  const total = Number(input?.value);
  if (!input || !Number.isInteger(total) || total < 0) return alert("Enter a valid whole number of seats (0 or greater).");
  const button = input.closest("tr")?.querySelector("button");
  if (button) { button.disabled = true; button.textContent = "Saving…"; }
  try {
    const result = await window.ktaSupabase.rpc("admin_set_flight_instance_capacity", {
      p_instance_id: instanceId,
      p_seats_total: total
    });
    if (result.error) throw result.error;
    await openFlightDateCapacities(flightNo);
    logSecurityEvent("Date-specific seat capacity updated for " + flightNo + ": " + total);
  } catch (error) {
    alert("Could not save seat capacity: " + (error.message || "Unknown error"));
    if (button) { button.disabled = false; button.textContent = "Save"; }
  }
}

function openEditAdminFlight(flightNo) {
  const catalogue = Array.isArray(state.adminFlights) ? state.adminFlights : state.flights;
  const flight = catalogue.find(f => String(f.flightNo).trim().toUpperCase() === String(flightNo).trim().toUpperCase());
  if (!flight) {
    alert("Flight not found. Please refresh the page and try again.");
    return;
  }

  let modal = document.getElementById("adminFlightEditModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "adminFlightEditModal";
    modal.className = "fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-4";
    modal.innerHTML = `
      <div class="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-slate-900 p-6 shadow-2xl">
        <div class="flex items-center justify-between gap-4 mb-5">
          <div>
            <h3 class="text-lg font-extrabold text-white">Edit Flight</h3>
            <p class="text-xs text-slate-400 mt-1">Update the flight details and save them to the database.</p>
          </div>
          <button type="button" onclick="closeEditAdminFlight()" class="rounded-lg px-3 py-2 text-slate-300 hover:bg-white/10">✕</button>
        </div>
        <form id="adminFlightEditForm" onsubmit="saveAdminFlightEdit(event)" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label class="text-xs font-semibold text-slate-300">Flight number <input name="flightNo" readonly class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white opacity-70"></label>
          <label class="text-xs font-semibold text-slate-300">Airline <input name="airline" required class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"></label>
          <label class="text-xs font-semibold text-slate-300">From (airport code) <input name="from" required maxlength="3" class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white uppercase"></label>
          <label class="text-xs font-semibold text-slate-300">To (airport code) <input name="to" required maxlength="3" class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white uppercase"></label>
          <label class="text-xs font-semibold text-slate-300">Departure time <input name="depTime" type="time" required class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"></label>
          <label class="text-xs font-semibold text-slate-300">Arrival time <input name="arrTime" type="time" required class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"></label>
          <label class="text-xs font-semibold text-slate-300">Duration <input name="duration" required placeholder="2h 30m" class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"></label>
          <label class="text-xs font-semibold text-slate-300 sm:col-span-2">Schedule type
            <select name="scheduleType" onchange="toggleFlightScheduleFields(this.form)" required class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"><option value="single">One-time flight</option><option value="recurring">Recurring weekly service</option></select>
          </label>
          <label data-schedule-single class="text-xs font-semibold text-slate-300">Flight date <input name="serviceDate" type="date" class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"></label>
          <div data-schedule-recurring class="hidden sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label class="text-xs font-semibold text-slate-300">Series start date <input name="serviceStartDate" type="date" class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"></label>
            <label class="text-xs font-semibold text-slate-300">Series end date <input name="serviceEndDate" type="date" class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"></label>
            <fieldset class="sm:col-span-2"><legend class="text-xs font-semibold text-slate-300 mb-2">Operating days</legend><div class="flex flex-wrap gap-3"><label class="inline-flex items-center gap-1.5 text-xs text-slate-200"><input type="checkbox" name="operatingDays" value="1" class="accent-amber-400"> Monday</label><label class="inline-flex items-center gap-1.5 text-xs text-slate-200"><input type="checkbox" name="operatingDays" value="2" class="accent-amber-400"> Tuesday</label><label class="inline-flex items-center gap-1.5 text-xs text-slate-200"><input type="checkbox" name="operatingDays" value="3" class="accent-amber-400"> Wednesday</label><label class="inline-flex items-center gap-1.5 text-xs text-slate-200"><input type="checkbox" name="operatingDays" value="4" class="accent-amber-400"> Thursday</label><label class="inline-flex items-center gap-1.5 text-xs text-slate-200"><input type="checkbox" name="operatingDays" value="5" class="accent-amber-400"> Friday</label><label class="inline-flex items-center gap-1.5 text-xs text-slate-200"><input type="checkbox" name="operatingDays" value="6" class="accent-amber-400"> Saturday</label><label class="inline-flex items-center gap-1.5 text-xs text-slate-200"><input type="checkbox" name="operatingDays" value="7" class="accent-amber-400"> Sunday</label></div></fieldset>
          </div>
          <label class="text-xs font-semibold text-slate-300">Stops <input name="stops" type="number" min="0" step="1" required class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"></label>
          <label class="text-xs font-semibold text-slate-300">Cabin <select name="cabin" required class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"><option>Economy</option><option>Premium Economy</option><option>Flex</option><option>Business</option><option>First</option></select></label>
          <label class="text-xs font-semibold text-slate-300">Price (USD) <input name="priceUSD" type="number" min="1" step="0.01" required class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"></label>
          <label class="text-xs font-semibold text-slate-300">Available seats <input name="seats" type="number" min="0" step="1" required class="mt-1 w-full rounded-lg border border-white/10 bg-slate-800 px-3 py-2 text-white"></label>
          <div class="sm:col-span-2 flex justify-end gap-2 pt-3">
            <button type="button" onclick="closeEditAdminFlight()" class="rounded-lg bg-white/10 px-4 py-2 text-sm font-bold text-white hover:bg-white/20">Cancel</button>
            <button type="submit" class="rounded-lg bg-amber-400 px-4 py-2 text-sm font-extrabold text-slate-950 hover:bg-amber-300">Save changes</button>
          </div>
        </form>
      </div>`;
    document.body.appendChild(modal);
    modal.addEventListener("click", event => {
      if (event.target === modal) closeEditAdminFlight();
    });
  }

  const form = document.getElementById("adminFlightEditForm");
  form.elements.flightNo.value = flight.flightNo || "";
  form.elements.airline.value = flight.airline || "";
  form.elements.from.value = flight.from || "";
  form.elements.to.value = flight.to || "";
  form.elements.depTime.value = flight.depTime || "";
  form.elements.arrTime.value = flight.arrTime || "";
  form.elements.duration.value = flight.duration || "";
  form.elements.stops.value = Number(flight.stops || 0);
  form.elements.cabin.value = flight.cabin || "Economy";
  form.elements.priceUSD.value = Number(flight.priceUSD || 1);
  form.elements.seats.value = Number(flight.seats || 1);
  form.elements.scheduleType.value = flight.scheduleType || (flight.serviceStartDate ? "recurring" : "single");
  form.elements.serviceDate.value = flight.serviceDate || "";
  form.elements.serviceStartDate.value = flight.serviceStartDate || "";
  form.elements.serviceEndDate.value = flight.serviceEndDate || "";
  Array.from(form.querySelectorAll('input[name="operatingDays"]')).forEach(el => { el.checked = (flight.operatingDays || []).includes(Number(el.value)); });
  toggleFlightScheduleFields(form);
  modal.classList.remove("hidden");
}

function toggleFlightScheduleFields(form) {
  const recurring = form.elements.scheduleType.value === "recurring";
  form.querySelectorAll("[data-schedule-single]").forEach(el => el.classList.toggle("hidden", recurring));
  form.querySelectorAll("[data-schedule-recurring]").forEach(el => el.classList.toggle("hidden", !recurring));
  form.elements.serviceDate.required = !recurring;
  form.elements.serviceStartDate.required = recurring;
  form.elements.serviceEndDate.required = recurring;
  form.querySelectorAll('input[name="operatingDays"]').forEach(el => { el.required = false; });
}

function closeEditAdminFlight() {
  document.getElementById("adminFlightEditModal")?.classList.add("hidden");
}

async function saveAdminFlightEdit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const flightNo = String(values.get("flightNo") || "").trim().toUpperCase();
  const updatedFlight = {
    flightNo,
    airline: String(values.get("airline") || "").trim(),
    from: String(values.get("from") || "").trim().toUpperCase(),
    to: String(values.get("to") || "").trim().toUpperCase(),
    depTime: String(values.get("depTime") || "").trim(),
    arrTime: String(values.get("arrTime") || "").trim(),
    duration: String(values.get("duration") || "").trim(),
    stops: Number(values.get("stops")),
    cabin: String(values.get("cabin") || "").trim(),
    priceUSD: Number(values.get("priceUSD")),
    seats: Number(values.get("seats")),
    scheduleType: String(values.get("scheduleType") || "single"),
    serviceDate: String(values.get("serviceDate") || ""),
    serviceStartDate: String(values.get("serviceStartDate") || ""),
    serviceEndDate: String(values.get("serviceEndDate") || ""),
    operatingDays: values.getAll("operatingDays").map(Number)
  };

  if (!flightNo || !updatedFlight.airline || !updatedFlight.from || !updatedFlight.to ||
      !updatedFlight.depTime || !updatedFlight.arrTime || !updatedFlight.duration ||
      !Number.isInteger(updatedFlight.stops) || updatedFlight.stops < 0 ||
      !Number.isFinite(updatedFlight.priceUSD) || updatedFlight.priceUSD <= 0 ||
      !Number.isInteger(updatedFlight.seats) || updatedFlight.seats < 0 ||
      (updatedFlight.scheduleType === "single" && !updatedFlight.serviceDate) ||
      (updatedFlight.scheduleType === "recurring" && (!updatedFlight.serviceStartDate || !updatedFlight.serviceEndDate ||
        updatedFlight.serviceEndDate < updatedFlight.serviceStartDate || updatedFlight.operatingDays.length === 0))) {
    alert("Please check all flight details. Price must be positive, seats cannot be negative (0 = sold out); stops cannot be negative.");
    return;
  }

  const catalogue = Array.isArray(state.adminFlights) ? state.adminFlights : state.flights;
  const existing = catalogue.find(f => String(f.flightNo).trim().toUpperCase() === flightNo);
  if (!existing) {
    alert("Flight not found. Please refresh the page and try again.");
    return;
  }

  try {
    if (!window.ktaSupabase) throw new Error("Supabase is not connected.");
    updatedFlight.id = existing.id;
    updatedFlight.isActive = existing.isActive !== false;
    await saveRemoteFlights([updatedFlight]);
    state.adminFlights = catalogue.map(f => String(f.flightNo).trim().toUpperCase() === flightNo ? updatedFlight : f);
    state.flights = state.flights.filter(f => String(f.flightNo).trim().toUpperCase() !== flightNo);
    if (updatedFlight.isActive) state.flights.push(updatedFlight);
    updateAdminStats();
    renderFlightResults();
    logSecurityEvent(`Flight updated: ${flightNo}`);
    closeEditAdminFlight();
    alert(`Flight ${flightNo} was updated successfully.`);
  } catch (err) {
    alert("Could not update flight: " + (err.message || "Unknown error"));
  }
}

async function loadAdminFlights() {
  if (!window.ktaSupabase) throw new Error("Supabase is not connected.");
  const { data, error } = await window.ktaSupabase.from("flights").select("*").order("created_at", { ascending: true });
  if (error) throw error;
  state.adminFlights = (data || []).map(flightFromRow);
  renderAdminFlightsTable();
}

async function toggleAdminFlightStatus(flightNo) {
  const normalized = String(flightNo || "").trim().toUpperCase();
  const flight = (state.adminFlights || state.flights).find(f => String(f.flightNo).trim().toUpperCase() === normalized);
  if (!flight) return alert("Flight not found. Please refresh and try again.");
  const nextActive = flight.isActive === false;
  const action = nextActive ? "activate" : "deactivate";
  if (!window.confirm(`Are you sure you want to ${action} flight ${normalized}?`)) return;
  try {
    const { error } = await window.ktaSupabase.from("flights").update({ is_active: nextActive }).eq("flight_no", normalized);
    if (error) throw error;
    flight.isActive = nextActive;
    state.flights = state.flights.filter(f => String(f.flightNo).trim().toUpperCase() !== normalized);
    if (nextActive) state.flights.push(flight);
    updateAdminStats();
    renderFlightResults();
    renderAdminFlightsTable();
    logSecurityEvent(`Flight ${action}d: ${normalized}`);
    alert(`Flight ${normalized} is now ${nextActive ? "active" : "inactive"}.`);
  } catch (err) {
    alert("Could not change flight status: " + (err.message || "Unknown error"));
  }
}

async function deleteAdminFlight(flightNo) {
  const normalizedFlightNo = String(flightNo || "").trim().toUpperCase();
  if (!normalizedFlightNo) return;
  const confirmed = window.confirm(`Delete flight ${normalizedFlightNo} from the system? This cannot be undone.`);
  if (!confirmed) return;
  try {
    if (!window.ktaSupabase) throw new Error("Supabase is not connected.");
    const { error } = await window.ktaSupabase
      .from("flights")
      .delete()
      .eq("flight_no", normalizedFlightNo);
    if (error) throw error;
    state.flights = state.flights.filter(f => String(f.flightNo).trim().toUpperCase() !== normalizedFlightNo);
    if (Array.isArray(state.adminFlights)) state.adminFlights = state.adminFlights.filter(f => String(f.flightNo).trim().toUpperCase() !== normalizedFlightNo);
    updateAdminStats();
    renderFlightResults();
    logSecurityEvent(`Flight deleted: ${normalizedFlightNo}`);
    alert(`Flight ${normalizedFlightNo} was deleted.`);
  } catch (err) {
    alert("Could not delete flight: " + (err.message || "Unknown error"));
  }
}

function downloadSampleExcel() {
  const sampleRows = [
    { FlightNo: "KTA201", Airline: "Aegean Airlines", From: "TLV", To: "LCA", DepTime: "08:00", ArrTime: "09:05", Duration: "1h 05m", Stops: 0, Cabin: "Economy", PriceUSD: 145, Seats: 28, ScheduleType: "recurring", ServiceDate: "", ServiceStartDate: "01/06/2027", ServiceEndDate: "30/09/2027", OperatingDays: "1,3,5" },
    { FlightNo: "KTA202", Airline: "Cyprus Airways", From: "TLV", To: "ATH", DepTime: "14:15", ArrTime: "16:35", Duration: "2h 20m", Stops: 0, Cabin: "Flex", PriceUSD: 195, Seats: 15, ScheduleType: "single", ServiceDate: "15/06/2027", ServiceStartDate: "", ServiceEndDate: "", OperatingDays: "" },
    { FlightNo: "KTA203", Airline: "Aegean Airlines", From: "TLV", To: "SKG", DepTime: "11:00", ArrTime: "15:30", Duration: "4h 30m", Stops: 1, Cabin: "Business", PriceUSD: 390, Seats: 6, ScheduleType: "single", ServiceDate: "10/07/2027", ServiceStartDate: "", ServiceEndDate: "", OperatingDays: "" }
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws["!cols"] = [
    { wch: 13 }, { wch: 22 }, { wch: 10 }, { wch: 10 }, { wch: 11 }, { wch: 11 },
    { wch: 14 }, { wch: 9 }, { wch: 13 }, { wch: 12 }, { wch: 9 }, { wch: 14 },
    { wch: 13 }, { wch: 16 }, { wch: 16 }, { wch: 14 }
  ];
  ws["!autofilter"] = { ref: "A1:P4" };

  const instructions = [
    ["KTA FLIGHT IMPORT TEMPLATE"],
    ["Required columns", "FlightNo, Airline, From, To, DepTime, ArrTime, Duration, Stops, Cabin, PriceUSD, Seats"],
    ["ScheduleType", "single = one specific flight date; recurring = weekly recurring service"],
    ["ServiceDate", "Required for single flights. Use DD/MM/YYYY (example: 15/06/2027). Leave blank for recurring flights."],
    ["ServiceStartDate", "Required for recurring flights. First date of the service period (DD/MM/YYYY, example: 01/06/2027)."],
    ["ServiceEndDate", "Required for recurring flights. Last date of the service period (DD/MM/YYYY, example: 01/06/2027)."],
    ["OperatingDays", "Required for recurring flights. Comma-separated weekdays: 1=Monday, 2=Tuesday, 3=Wednesday, 4=Thursday, 5=Friday, 6=Saturday, 7=Sunday. Example: 1,3,5"],
    ["Important", "Keep the column headings unchanged. Each FlightNo must be unique. Do not enter weekday names; use numbers 1-7."]
  ];
  const help = XLSX.utils.aoa_to_sheet(instructions);
  help["!cols"] = [{ wch: 24 }, { wch: 115 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Flights");
  XLSX.utils.book_append_sheet(wb, help, "Instructions");
  XLSX.writeFile(wb, "KTA_Flights_Template.xlsx");
}

function normalizeExcelDate(value) {
  if (value === null || value === undefined || value === "") return "";
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, "0"), String(value.getDate()).padStart(2, "0")].join("-");
  }
  if (typeof value === "number" && window.XLSX && XLSX.SSF) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return [parsed.y, String(parsed.m).padStart(2, "0"), String(parsed.d).padStart(2, "0")].join("-");
    }
  }
  const input = String(value).trim();
  let match = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (match) return [match[3], match[2].padStart(2, "0"), match[1].padStart(2, "0")].join("-");
  match = input.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) return [match[1], match[2].padStart(2, "0"), match[3].padStart(2, "0")].join("-");
  return input;
}

function handleExcelFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async function(e) {
    try {
      const data = new Uint8Array(e.target.result);
      const workbook = XLSX.read(data, { type: "array" });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

      if (!rows.length) {
        showUploadFeedback("The selected file has no flight rows.", false);
        return;
      }

      const prepared = rows
        .filter(r => r.From && r.To)
        .map(r => ({
          flightNo: String(r.FlightNo || "").trim().toUpperCase(),
          airline: String(r.Airline || "K.T.A Partner").trim(),
          from: String(r.From).trim().toUpperCase(),
          to: String(r.To).trim().toUpperCase(),
          depTime: String(r.DepTime || "09:00").trim(),
          arrTime: String(r.ArrTime || "11:30").trim(),
          duration: String(r.Duration || "2h 30m").trim(),
          stops: Math.max(0, Number(r.Stops || 0) || 0),
          cabin: String(r.Cabin || "Economy").trim(),
          priceUSD: Math.max(1, Number(r.PriceUSD || 199) || 199),
          seats: Math.max(1, Number(r.Seats || 20) || 20),
          scheduleType: String(r.ScheduleType || "single").trim().toLowerCase() === "recurring" ? "recurring" : "single",
          serviceDate: normalizeExcelDate(r.ServiceDate),
          serviceStartDate: normalizeExcelDate(r.ServiceStartDate),
          serviceEndDate: normalizeExcelDate(r.ServiceEndDate),
          operatingDays: String(r.OperatingDays || "").split(",").map(v => Number(v.trim())).filter(v => Number.isInteger(v) && v >= 1 && v <= 7)
        }));

      if (!prepared.length) {
        showUploadFeedback("Please ensure your Excel sheet includes 'From' and 'To' airport codes.", false);
        return;
      }

      if (prepared.some(f => !f.flightNo)) {
        showUploadFeedback("Every imported flight must have a FlightNo. Please fill in the FlightNo column.", false);
        return;
      }

      const flightNumbers = prepared.map(f => f.flightNo);
      if (new Set(flightNumbers).size !== flightNumbers.length) {
        showUploadFeedback("Duplicate FlightNo values were found in this Excel file. Please make each flight number unique.", false);
        return;
      }

      if (!window.ktaSupabase) {
        throw new Error("Supabase is not connected.");
      }

      // The database enforces a unique flight_no constraint. Upsert by
      // flight_no so repeated imports update the same flight even if its ID differs.
      const imported = prepared.map(f => ({
        ...f,
        id: "FLIGHT_" + f.flightNo.replace(/[^A-Z0-9_-]/g, "_")
      }));

      await saveRemoteFlights(imported);

      const importedNumbers = new Set(imported.map(f => f.flightNo));
      state.flights = [
        ...imported,
        ...state.flights.filter(f => !importedNumbers.has(String(f.flightNo).trim().toUpperCase()))
      ];
      const existingAdminFlights = Array.isArray(state.adminFlights) ? state.adminFlights : [];
      state.adminFlights = [
        ...imported.map(f => ({ ...f, isActive: true })),
        ...existingAdminFlights.filter(f => !importedNumbers.has(String(f.flightNo).trim().toUpperCase()))
      ];
      updateAdminStats();
      renderFlightResults();
      logSecurityEvent(`Excel import: ${imported.length} flight(s) saved or updated in database`);
      showUploadFeedback(`Successfully saved or updated ${imported.length} flight(s). Re-importing the same FlightNo will update the existing record.`, true);
    } catch (err) {
      showUploadFeedback("Could not save flights (are you logged in as admin/agent?): " + err.message, false);
    }
  };
  reader.readAsArrayBuffer(file);
  event.target.value = "";
}

function showUploadFeedback(msg, ok) {
  const el = document.getElementById("uploadFeedback");
  el.classList.remove("hidden");
  el.className = ok
    ? "mt-4 p-3.5 rounded-xl text-sm font-semibold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
    : "mt-4 p-3.5 rounded-xl text-sm font-semibold bg-rose-500/20 text-rose-200 border border-rose-400/30";
  el.textContent = msg;
}

async function renderAdminUsers() {
  const box = document.getElementById("adminUsersList");
  if (!box) return;
  if (!state.currentUser || state.currentUser.role !== "admin") {
    box.textContent = "Administrator access required.";
    return;
  }
  box.innerHTML = '<p class="text-xs text-slate-400">Loading staff accounts...</p>';
  const { data, error } = await window.ktaSupabase
    .from("profiles")
    .select("id, first_name, last_name, role, job_title, is_active, created_at")
    .in("role", ["admin", "agent"])
    .order("created_at", { ascending: false });
  if (error) {
    box.textContent = error.message || "Unable to load staff accounts.";
    return;
  }
  if (!data || !data.length) {
    box.innerHTML = '<p class="text-xs text-slate-400">No staff accounts found.</p>';
    return;
  }
  box.innerHTML = data.map(person => {
    const isActive = person.is_active !== false;
    const isSelf = person.id === state.currentUser.id;
    const fullName = [person.first_name, person.last_name].filter(Boolean).join(" ") || "Staff member";
    return '<div class="flex flex-wrap items-center justify-between gap-3 bg-slate-800/80 px-4 py-3 rounded-xl border border-white/10 text-xs">' +
      '<div class="min-w-0"><div><span class="font-bold text-white">' + escapeHTML(fullName) + '</span>' +
      '<span class="text-slate-500 ml-2">' + escapeHTML(String(person.id).slice(0, 8)) + '</span></div>' +
      '<div class="mt-1 flex flex-wrap items-center gap-2"><span class="px-2 py-1 rounded bg-sky-500/20 text-sky-300 font-bold uppercase">' + escapeHTML(person.role) + '</span>' +
      '<span class="px-2 py-1 rounded ' + (isActive ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300') + ' font-bold">' + (isActive ? 'ACTIVE' : 'INACTIVE') + '</span>' +
      (person.role === "agent" ? '<select aria-label="Staff job title" onchange="updateStaffJobTitle(\'' + escapeHTML(person.id) + '\', this.value)" class="mt-1 rounded-lg border border-white/15 bg-slate-900 px-2 py-1 text-[11px] text-white"><option value="">Select job title</option>' + Object.entries(STAFF_TITLE_LABELS).map(([value,label]) => '<option value="' + value + '"' + (person.job_title === value ? ' selected' : '') + '>' + escapeHTML(label) + '</option>').join("") + '</select>' : '<span class="text-slate-400">' + escapeHTML(STAFF_TITLE_LABELS[person.job_title] || "Administrator") + '</span>') +
      '</div></div>' +
      '<button type="button" ' + (isSelf ? 'disabled title="You cannot change your own account status"' : '') +
      ' onclick="toggleStaffAccountStatus(\'' + escapeHTML(person.id) + '\',' + (!isActive) + ')" class="px-3 py-2 rounded-lg font-bold ' +
      (isActive ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-200' : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200') +
      (isSelf ? ' opacity-40 cursor-not-allowed' : '') + '">' + (isActive ? 'Deactivate' : 'Activate') + '</button></div>';
  }).join("");
}

async function updateStaffJobTitle(userId, jobTitle) {
  if (!state.currentUser || state.currentUser.role !== "admin") return alert("Administrator access required.");
  try {
    const { data, error } = await window.ktaSupabase.functions.invoke("manage-staff-status", {
      body: { userId, jobTitle: jobTitle || null }
    });
    if (error) throw error;
    if (!data || !data.success) throw new Error(data?.error || "Could not update job title.");
    await renderAdminUsers();
    alert("Staff job title updated.");
  } catch (error) {
    alert("Could not update job title: " + (error.message || "Unknown error"));
    await renderAdminUsers();
  }
}

async function toggleStaffAccountStatus(userId, active) {
  if (!state.currentUser || state.currentUser.role !== "admin") return alert("Administrator access required.");
  const action = active ? "activate" : "deactivate";
  if (!window.confirm("Are you sure you want to " + action + " this staff account?")) return;
  const box = document.getElementById("adminUsersList");
  if (box) box.innerHTML = '<p class="text-xs text-slate-400">Updating staff account...</p>';
  try {
    const { data, error } = await window.ktaSupabase.functions.invoke("manage-staff-status", {
      body: { userId, active }
    });
    if (error) throw error;
    if (!data || !data.success) throw new Error(data?.error || "Could not update staff account.");
    await renderAdminUsers();
    alert("Staff account " + (active ? "activated" : "deactivated") + " successfully.");
  } catch (error) {
    await renderAdminUsers();
    alert("Could not " + action + " staff account: " + (error.message || "Unknown error"));
  }
}

async function inviteStaffMember(event) {
  event.preventDefault();
  if (!state.currentUser || state.currentUser.role !== "admin") {
    return alert("Only administrators can invite staff.");
  }
  const form = event.currentTarget;
  const values = new FormData(form);
  const button = form.querySelector('button[type="submit"]');
  const status = document.getElementById("staffInviteMessage");
  if (button) button.disabled = true;
  if (status) {
    status.className = "mt-3 text-xs text-slate-300";
    status.textContent = "Sending invitation...";
    status.classList.remove("hidden");
  }
  try {
    const { data, error } = await window.ktaSupabase.functions.invoke("invite-staff", {
      body: {
        firstName: String(values.get("firstName") || "").trim(),
        lastName: String(values.get("lastName") || "").trim(),
        email: String(values.get("email") || "").trim().toLowerCase(),
        role: String(values.get("role") || "agent"),
        jobTitle: String(values.get("jobTitle") || "")
      }
    });
    if (error) {
      let detail = error.message;
      try { const body = await error.context.json(); if (body && body.error) detail = body.error; } catch (_) {}
      throw new Error(detail);
    }
    if (!data || !data.success) throw new Error(data?.error || "Invitation could not be sent.");
    form.reset();
    if (status) {
      status.className = "mt-3 text-xs text-emerald-300";
      status.textContent = "Invitation sent to " + data.email + ". The person must accept the email invitation to set a password.";
    }
    await renderAdminUsers();
  } catch (error) {
    let errorMessage = error?.message || "Unable to send invitation.";
    // Supabase FunctionsHttpError keeps the Edge Function response in error.context.
    // Read its JSON body so the admin sees the actual reason instead of a generic 400.
    try {
      if (error?.context && typeof error.context.json === "function") {
        const details = await error.context.json();
        errorMessage = details?.error || details?.message || errorMessage;
      }
    } catch (_) {
      // Keep the original message if the response body is unavailable.
    }
    if (status) {
      status.className = "mt-3 text-xs text-rose-300";
      status.textContent = errorMessage;
      status.classList.remove("hidden");
    }
  } finally {
    if (button) button.disabled = false;
  }
}

function getFilteredAdminBookings() {
  const q = (document.getElementById("adminPnrSearchInput")?.value || "").trim().toLowerCase();
  const stayFilter = document.getElementById("adminPnrStayFilter")?.value || "ALL";

  return state.bookings.filter(b => {
    if (stayFilter === "WITH_STAY" && !b.vistaStay) return false;
    if (stayFilter === "FLIGHT_ONLY" && b.vistaStay) return false;
    if (!q) return true;

    const paxText = (b.passengers || []).map(p => `${p.firstName || ""} ${p.lastName || ""} ${p.doc || ""}`).join(" ");
    const hay = `${b.pnr || ""} ${b.ticketNo || ""} ${b.tranzillaRef || ""} ${b.contact?.email || ""} ${b.contact?.phone || ""} ${paxText} ${b.flight?.from || ""} ${b.flight?.to || ""} ${b.flight?.flightNo || ""}`.toLowerCase();
    return hay.includes(q);
  });
}

function openPnrFromAdmin(pnr, lastName) {
  lookupPNRDirectly(pnr, lastName);
}

function exportPnrsCSV() {
  if (state.currentUser?.role !== "admin") return alert("Only administrators can export booking records.");
  const rows = getFilteredAdminBookings();
  if (!rows.length) {
    alert("No PNR records to export.");
    return;
  }
  const headers = ["PNR", "TicketNo", "TranzillaRef", "Passengers", "From", "To", "FlightNo", "DepartDate", "VistaMare", "TotalUSD", "CreatedAt"];
  const csvLines = [
    headers.join(","),
    ...rows.map(b => {
      const pax = (b.passengers || []).map(p => `${p.firstName} ${p.lastName} (${p.type})`).join(" / ");
      const stay = b.vistaStay ? `${b.vistaStay.unitName} (${b.vistaStay.nights}n)` : "None";
      const vals = [
        b.pnr || "",
        b.ticketNo || "",
        b.tranzillaRef || "",
        pax,
        b.flight?.from || "",
        b.flight?.to || "",
        b.flight?.flightNo || "",
        formatKtaDate(b.departDate),
        stay,
        b.totalUSD ?? 0,
        b.createdAt || ""
      ].map(v => `"${String(v).replace(/"/g, '""')}"`);
      return vals.join(",");
    })
  ];

  const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `kta-pnr-list-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function renderAdminBookings() {
  const tbody = document.getElementById("adminBookingsList");
  const summaryBar = document.getElementById("adminPnrSummaryBar");
  if (!tbody) return;

  if (!getStaffPermissions().bookings) {
    tbody.innerHTML = '<tr><td colspan="7" class="py-8 px-4 text-center text-slate-400 text-xs">Your job title does not have access to booking records.</td></tr>';
    return;
  }
  const exportButton = document.getElementById("exportPnrsButton");
  if (exportButton) exportButton.classList.toggle("hidden", state.currentUser?.role !== "admin");
  const filtered = getFilteredAdminBookings();
  const totalFilteredUSD = filtered.reduce((acc, item) => acc + (item.totalUSD || 0), 0);

  if (summaryBar) {
    summaryBar.innerHTML = `
      <span>Total PNRs: <strong class="text-white">${state.bookings.length}</strong></span>
      <span>•</span>
      <span>Showing: <strong class="text-amber-300">${filtered.length}</strong></span>
      <span>•</span>
      <span>Filtered Volume: <strong class="text-emerald-400">${formatMoney(totalFilteredUSD)}</strong></span>
    `;
  }

  if (!filtered.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="py-8 px-4 text-center text-slate-400 text-xs">
          ${state.bookings.length ? "No PNRs match your filter." : "No booking requests yet."}
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(b => {
    const paxNames = (b.passengers || [])
      .map(p => `${escapeHTML(p.firstName)} ${escapeHTML(p.lastName)}`)
      .join(", ") || "-";
    const firstLastName = (b.passengers && b.passengers[0] && b.passengers[0].lastName) || "";
    return `
      <tr class="hover:bg-white/5 transition">
        <td class="py-3 px-3 font-mono font-extrabold text-amber-300 whitespace-nowrap">${escapeHTML(b.pnr)}</td>
        <td class="py-3 px-3 font-semibold text-white">${paxNames}</td>
        <td class="py-3 px-3 whitespace-nowrap">
          <span class="font-bold text-sky-300">${escapeHTML(b.flight?.from || "")} → ${escapeHTML(b.flight?.to || "")}</span>
          <span class="text-slate-400 ml-1">(${escapeHTML(b.flight?.flightNo || "")})</span>
          ${b.vistaStay ? `<div class="text-[11px] text-teal-300 mt-0.5">+ ${escapeHTML(b.vistaStay.unitName)} (${escapeHTML(b.vistaStay.nights)}n)</div>` : ""}
        </td>
        <td class="py-3 px-3 whitespace-nowrap text-slate-300">
          <div>${escapeHTML(formatKtaDate(b.departDate))}</div>
          <div class="text-[11px] text-slate-400">${escapeHTML(b.createdAt || "")}</div>
        </td>
        <td class="py-3 px-3 whitespace-nowrap">
          <span class="px-2 py-0.5 rounded-full ${b.status === "confirmed" ? "bg-emerald-500/20 text-emerald-300" : "bg-amber-500/20 text-amber-300"} font-bold text-[11px] uppercase">${escapeHTML(b.status || "pending")}</span>
          ${b.status === "pending" && b.payment?.reported ? `<div class="text-[11px] font-bold ${/mismatch|Declined/.test(b.payment.note) ? "text-rose-300" : "text-emerald-300"} mt-0.5">Payment reported: ${escapeHTML(String(b.payment.amount))} ${escapeHTML(b.payment.currency)}${b.payment.ref ? ` (ref ${escapeHTML(b.payment.ref)})` : ""}</div><div class="text-[11px] text-slate-400">${escapeHTML(b.payment.note)}</div>` : (b.status === "pending" && b.payment?.started ? `<div class="text-[11px] text-slate-400 mt-0.5">Payment started, not completed</div>` : "")}
          ${b.contact?.email ? `<div class="text-[11px] text-slate-300 mt-0.5">${escapeHTML(b.contact.email)}</div>` : ""}
          ${b.contact?.phone ? `<div class="text-[11px] text-slate-400">${escapeHTML(b.contact.phone)}</div>` : ""}
        </td>
        <td class="py-3 px-3 font-extrabold text-emerald-400 whitespace-nowrap">${formatMoney(b.totalUSD || 0)}</td>
        <td class="py-3 px-3 text-right whitespace-nowrap">
          ${b.status === "pending" && b.id ? `<button type="button" onclick="confirmBookingPrompt('${escapeHTML(b.id)}')" class="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-bold text-[11px] transition mr-1">Confirm</button>` : ""}
          ${b.status === "confirmed" ? `<button
            type="button"
            onclick="openPnrFromAdmin('${escapeHTML(b.pnr)}', '${escapeHTML(firstLastName)}')"
            class="px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 font-bold text-[11px] transition"
          >
            Boarding Pass
          </button>` : ""}
        </td>
      </tr>
    `;
  }).join("");
}


const STAFF_DEPARTMENTS = {
  reservations: "Reservations",
  flight_operations: "Flight Operations",
  customer_support: "Customer Support",
  finance: "Finance",
  administration: "Administration"
};
function showStaffTaskError(error) {
  console.error("Staff task error:", error);
  const message = document.getElementById("staffTaskMessage");
  if (message) {
    message.textContent = error && error.message ? error.message : "Unable to load staff tasks.";
    message.className = "mt-3 rounded-lg bg-rose-500/15 border border-rose-400/30 px-3 py-2 text-xs text-rose-200";
    message.classList.remove("hidden");
  }
}
async function loadStaffFinance() {
  if (!getStaffPermissions().finance) throw new Error("Your job title does not have finance report access.");
  const box = document.getElementById("staffFinanceSummary");
  if (!box) return;
  box.innerHTML = '<p class="text-xs text-slate-400">Loading finance summary...</p>';
  const { data, error } = await window.ktaSupabase.rpc("get_staff_finance_summary");
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) { box.innerHTML = '<p class="text-xs text-slate-400">No finance data available.</p>'; return; }
  const cards = [
    ["Total bookings", row.total_bookings],
    ["Pending bookings", row.pending_bookings],
    ["Payments reported", row.reported_payment_count],
    ["Confirmed bookings", row.confirmed_bookings],
    ["Confirmed revenue (USD)", "$" + Number(row.confirmed_revenue_usd || 0).toFixed(2)],
    ["Reported payments (USD)", "$" + Number(row.reported_payments_usd || 0).toFixed(2)],
    ["Reported payments (EUR)", "€" + Number(row.reported_payments_eur || 0).toFixed(2)]
  ];
  box.innerHTML = '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">' + cards.map(([label,value]) =>
    '<div class="rounded-xl border border-white/10 bg-slate-800/70 p-4"><div class="text-xs text-slate-400">' + escapeHTML(label) + '</div><div class="mt-2 text-xl font-extrabold text-amber-300">' + escapeHTML(value) + '</div></div>'
  ).join("") + '</div><p class="mt-4 text-xs text-slate-400">Aggregate figures only. Passenger names, contact details and individual booking records are not shown in this workspace.</p>';
}


async function loadStaffTasks() {
  const client = window.ktaSupabase;
  if (!client || !state.currentUser) throw new Error("Please sign in again to access staff tasks.");
  const list = document.getElementById("staffTasksList");
  if (list) list.innerHTML = '<p class="text-xs text-slate-400">Loading tasks...</p>';
  let staff = [];
  if (state.currentUser.role === "admin") {
    const staffResult = await client.from("profiles").select("id, first_name, last_name, role").in("role", ["admin", "agent"]).eq("is_active", true).order("first_name", { ascending: true });
    if (staffResult.error) throw staffResult.error;
    staff = staffResult.data || [];
    const select = document.getElementById("staffTaskAssignee");
    if (select) select.innerHTML = '<option value="">Select a team member</option>' + staff.map(person =>
      '<option value="' + escapeHTML(person.id) + '">' +
      escapeHTML([person.first_name, person.last_name].filter(Boolean).join(" ") || "Staff member") +
      ' (' + escapeHTML(person.role) + ')</option>'
    ).join("");
  }
  const result = await client.from("staff_tasks").select("*").order("created_at", { ascending: false });
  if (result.error) throw result.error;
  renderStaffTasks(result.data || [], staff);
  const form = document.getElementById("staffTaskCreateForm");
  if (form) form.classList.toggle("hidden", state.currentUser.role !== "admin");
  document.getElementById("staffTaskMessage")?.classList.add("hidden");
}
function renderStaffTasks(tasks, staff) {
  const box = document.getElementById("staffTasksList");
  if (!box) return;
  const names = {};
  (staff || []).forEach(person => { names[person.id] = [person.first_name, person.last_name].filter(Boolean).join(" ") || "Staff member"; });
  if (!tasks.length) {
    box.innerHTML = '<div class="rounded-xl border border-white/10 bg-slate-800/50 p-5 text-center text-xs text-slate-400">No tasks have been assigned yet.</div>';
    return;
  }
  const labels = { pending: "Pending", in_progress: "In progress", completed: "Completed", cancelled: "Cancelled" };
  box.innerHTML = tasks.map(task => {
    const mine = task.assigned_to === state.currentUser.id;
    const color = task.status === "completed" ? "text-emerald-300 bg-emerald-500/15" : task.status === "in_progress" ? "text-sky-300 bg-sky-500/15" : "text-amber-200 bg-amber-500/15";
    const options = ["pending", "in_progress", "completed"].map(status => '<option value="' + status + '"' + (task.status === status ? " selected" : "") + '>' + labels[status] + '</option>').join("");
    const control = mine && task.status !== "cancelled" ? '<label class="block mt-3 text-[11px] text-slate-400">Update status<select onchange="updateStaffTaskStatus(\'' + escapeHTML(task.id) + '\', this.value)" class="mt-1 block w-full sm:w-52 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white">' + options + '</select></label>' : "";
    return '<article class="rounded-xl border border-white/10 bg-slate-800/65 p-4"><div class="flex flex-wrap items-start justify-between gap-3"><div class="min-w-0"><h4 class="font-bold text-white text-sm">' + escapeHTML(task.title) + '</h4><p class="mt-1 text-[11px] text-slate-400">' + escapeHTML(STAFF_DEPARTMENTS[task.department] || task.department) + ' · Assigned to: ' + escapeHTML(names[task.assigned_to] || (mine ? "You" : "Staff member")) + (task.due_date ? ' · Due: ' + escapeHTML(task.due_date) : "") + '</p></div><span class="rounded-full px-2.5 py-1 text-[10px] font-bold ' + color + '">' + escapeHTML(labels[task.status] || task.status) + '</span></div>' + (task.description ? '<p class="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-slate-300">' + escapeHTML(task.description) + '</p>' : "") + control + '</article>';
  }).join("");
}
async function createStaffTask(event) {
  event.preventDefault();
  if (!state.currentUser || state.currentUser.role !== "admin") return alert("Only administrators can assign tasks.");
  const form = event.currentTarget;
  const values = new FormData(form);
  const title = String(values.get("title") || "").trim();
  const assignee = String(values.get("assigned_to") || "");
  if (title.length < 3 || !assignee) return alert("Enter a task title and select a team member.");
  const button = form.querySelector('button[type="submit"]');
  if (button) button.disabled = true;
  try {
    const { error } = await window.ktaSupabase.rpc("create_staff_task", {
      p_title: title, p_description: String(values.get("description") || "").trim(),
      p_department: String(values.get("department") || ""), p_assigned_to: assignee,
      p_due_date: String(values.get("due_date") || "") || null
    });
    if (error) throw error;
    form.reset();
    await loadStaffTasks();
    alert("Task assigned successfully.");
  } catch (error) { showStaffTaskError(error); }
  finally { if (button) button.disabled = false; }
}
async function updateStaffTaskStatus(taskId, status) {
  try {
    const { error } = await window.ktaSupabase.rpc("update_my_staff_task_status", { p_task_id: taskId, p_status: status });
    if (error) throw error;
    await loadStaffTasks();
  } catch (error) {
    showStaffTaskError(error);
    await loadStaffTasks().catch(console.error);
  }
}


async function confirmBookingPrompt(bookingId) {
  if (!getStaffPermissions().confirmBookings) return alert("Your job title cannot confirm bookings or assign PNR details.");
  const pnr = (prompt("Enter the PNR for this booking (verify the payment in the Tranzila dashboard first):") || "").trim();
  if (!pnr) return;
  const ticketNo = (prompt("Enter the e-ticket number (optional):") || "").trim();
  const { error } = await window.ktaSupabase.rpc("confirm_booking", {
    p_booking_id: bookingId,
    p_pnr: pnr,
    p_ticket_no: ticketNo
  });
  if (error) {
    alert("Could not confirm: " + error.message);
    return;
  }
  window.ktaSupabase.functions.invoke("booking-email", { body: { type: "confirmed", bookingId } })
    .then(res => { if (res.error) alert("Booking confirmed, but the customer e-mail could not be sent. Please email the PNR manually."); })
    .catch(() => alert("Booking confirmed, but the customer e-mail could not be sent. Please email the PNR manually."));
  await refreshStaffData();
}


// ---------- Customers & accounts (admin only, via Edge Function) ----------
async function loadAccounts() {
  const status = document.getElementById("accountsStatus");
  if (status) status.textContent = "Loading accounts…";
  const { data, error } = await window.ktaSupabase.functions.invoke("list-accounts", { body: {} });
  if (error || !data || !data.accounts) {
    let msg = "Could not load accounts.";
    try { const body = await error.context.json(); if (body && body.error) msg = body.error; } catch (_) {}
    if (status) status.textContent = msg;
    return;
  }
  state.accounts = data.accounts;
  if (status) status.textContent = data.truncated ? "Showing the first 1,000 accounts." : "";
  renderAccounts();
}

function renderAccounts() {
  const body = document.getElementById("accountsTable");
  if (!body) return;
  const q = (document.getElementById("accountSearch")?.value || "").trim().toLowerCase();
  const rows = (state.accounts || []).filter(a =>
    !q || [a.firstName, a.lastName, a.email, a.phone, a.role].join(" ").toLowerCase().includes(q));
  const date = v => v ? new Date(v).toLocaleDateString() : "never";
  body.innerHTML = rows.length ? rows.map(a => `
    <tr class="border-t border-white/10">
      <td class="py-2 pr-3 font-semibold text-white">${escapeHTML([a.firstName, a.lastName].filter(Boolean).join(" ") || "-")}</td>
      <td class="py-2 pr-3 font-mono text-slate-200">${escapeHTML(a.email)}${a.confirmed ? "" : ' <span class="text-amber-300">(unverified)</span>'}</td>
      <td class="py-2 pr-3 text-slate-300">${escapeHTML(a.phone || "-")}</td>
      <td class="py-2 pr-3"><span class="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-bold uppercase">${escapeHTML(a.role)}</span>${a.isActive ? "" : ' <span class="text-rose-300">inactive</span>'}</td>
      <td class="py-2 pr-3 text-slate-300">${escapeHTML(date(a.createdAt))}</td>
      <td class="py-2 text-slate-300">${escapeHTML(date(a.lastSignInAt))}</td>
    </tr>`).join("") : '<tr><td colspan="6" class="py-3 text-slate-400">No matching accounts.</td></tr>';
}


// ---------- Customer booking change / cancellation requests ----------
async function loadBookingChangeRequests() {
  const box = document.getElementById("adminBookingChangeRequests");
  if (!box || !getStaffPermissions().bookings) return;
  box.innerHTML = '<p class="text-xs text-slate-400">Loading requests…</p>';
  const { data, error } = await window.ktaSupabase
    .from("booking_change_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) {
    console.error("Unable to load booking change requests:", error);
    box.innerHTML = '<p class="text-xs text-rose-300">Could not load customer requests. Check staff permissions and the database migration.</p>';
    return;
  }
  if (!data || !data.length) {
    box.innerHTML = '<p class="text-xs text-slate-400">There are no customer change or cancellation requests.</p>';
    return;
  }
  box.innerHTML = data.map(r => {
    const booking = (state.bookings || []).find(b => b.id === r.booking_id);
    const route = booking ? `${booking.flight?.from || "—"} → ${booking.flight?.to || "—"} · ${booking.flight?.flightNo || ""}` : "Booking details unavailable";
    const date = booking ? formatKtaDate(booking.departDate) : "—";
    const type = r.request_type === "cancellation" ? "Cancellation" : "Change";
    const options = ["pending","in_review","approved","rejected","completed"].map(s =>
      `<option value="${s}" ${r.status === s ? "selected" : ""}>${s.replace("_"," ")}</option>`).join("");
    return `
      <article class="rounded-xl border border-white/10 bg-slate-800/70 p-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-xs font-extrabold text-white">${type} request · ${escapeHTML(route)}</div>
          <span class="rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-amber-200">${escapeHTML(r.status.replace("_"," "))}</span>
        </div>
        <p class="mt-1 text-[11px] text-slate-400">Booking: ${escapeHTML(String(r.booking_id).slice(0,8).toUpperCase())} · Travel date: ${escapeHTML(date)} · Received: ${escapeHTML(new Date(r.created_at).toLocaleString("en-GB"))}</p>
        <p class="mt-2 whitespace-pre-wrap text-xs text-slate-200">${escapeHTML(r.request_details)}</p>
        ${r.staff_note ? `<p class="mt-2 text-xs text-sky-200">Previous response: ${escapeHTML(r.staff_note)}</p>` : ""}
        <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[170px_1fr_auto]">
          <select id="bookingRequestStatus-${r.id}" class="rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white">${options}</select>
          <input id="bookingRequestNote-${r.id}" maxlength="2000" value="${escapeHTML(r.staff_note || "")}" placeholder="Response / internal note (optional)" class="min-w-0 rounded-lg border border-white/15 bg-slate-900 px-3 py-2 text-xs text-white" />
          <button type="button" onclick="updateBookingChangeRequest('${r.id}')" class="rounded-lg bg-amber-400 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-300">Update status</button>
        </div>
      </article>`;
  }).join("");
}

async function updateBookingChangeRequest(requestId) {
  if (!getStaffPermissions().bookings) return alert("You do not have permission to manage customer requests.");
  const status = document.getElementById("bookingRequestStatus-" + requestId)?.value;
  const note = document.getElementById("bookingRequestNote-" + requestId)?.value || "";
  const { error } = await window.ktaSupabase.rpc("admin_update_booking_change_request", {
    p_request_id: requestId,
    p_status: status,
    p_staff_note: note
  });
  if (error) {
    alert("Could not update request: " + error.message);
    return;
  }
  await loadBookingChangeRequests();
}


// Insurance management — administrators only.
let insurancePoliciesCache = [];
function insuranceDateDiff(dateValue) {
  if (!dateValue) return null;
  const today = new Date();
  const localToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const expiry = new Date(String(dateValue).slice(0, 10) + "T00:00:00");
  return Math.round((expiry - localToday) / 86400000);
}
function insuranceStatusLabel(policy) {
  if (policy.status !== "active") return "ARCHIVED";
  const days = insuranceDateDiff(policy.end_date);
  if (days < 0) return "EXPIRED";
  if (days <= 30) return "EXPIRING SOON";
  return "ACTIVE";
}
async function loadInsuranceManager() {
  if (state.currentUser?.role !== "admin") throw new Error("Only administrators can manage company insurance policies.");
  const client = window.ktaSupabase;
  const list = document.getElementById("insurancePoliciesList");
  if (!client || !list) return;
  list.innerHTML = '<p class="text-xs text-slate-400">Loading insurance policies...</p>';
  const [policiesResult, settingsResult, authResult] = await Promise.all([
    client.from("insurance_policies").select("*").order("end_date", { ascending: true }),
    client.from("insurance_settings").select("*").eq("id", 1).maybeSingle(),
    client.auth.getUser()
  ]);
  if (policiesResult.error) throw policiesResult.error;
  if (settingsResult.error) throw settingsResult.error;
  insurancePoliciesCache = policiesResult.data || [];
  const settings = settingsResult.data;
  const emailInput = document.getElementById("insuranceNotificationEmail");
  if (emailInput && !emailInput.value) emailInput.value = settings?.notification_email || authResult.data?.user?.email || "";
  const reminderInput = document.getElementById("insuranceReminderDays");
  if (reminderInput && !reminderInput.dataset.loaded) {
    reminderInput.value = (settings?.reminder_days || [30,15,7,1,0]).join(", ");
    reminderInput.dataset.loaded = "true";
  }
  renderInsurancePolicies();
}
function renderInsurancePolicies() {
  const list = document.getElementById("insurancePoliciesList");
  if (!list) return;
  const active = insurancePoliciesCache.filter(p => p.status === "active");
  const expiring = active.filter(p => {
    const days = insuranceDateDiff(p.end_date);
    return days !== null && days >= 0 && days <= 30;
  });
  const expired = active.filter(p => insuranceDateDiff(p.end_date) < 0);
  const stats = document.getElementById("insuranceStats");
  if (stats) stats.innerHTML = [
    ["Active policies", active.length, "text-emerald-300"],
    ["Expiring in 30 days", expiring.length, "text-amber-300"],
    ["Expired policies", expired.length, "text-rose-300"]
  ].map(([label,value,color]) => '<div class="rounded-xl border border-white/10 bg-slate-800/70 p-4"><div class="text-xs text-slate-400">' + label + '</div><div class="mt-1 text-2xl font-extrabold ' + color + '">' + value + '</div></div>').join("");
  if (!insurancePoliciesCache.length) {
    list.innerHTML = '<div class="rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-slate-400">No insurance policies have been added yet. Use the form above to add your first policy.</div>';
    return;
  }
  list.innerHTML = '<div class="overflow-x-auto"><table class="w-full min-w-[850px] text-left text-xs"><thead class="text-slate-400 border-b border-white/10"><tr><th class="py-3 pr-3">Policy / insured item</th><th class="px-3 py-3">Type</th><th class="px-3 py-3">Insurer</th><th class="px-3 py-3">Expiry</th><th class="px-3 py-3">Premium</th><th class="px-3 py-3">Status</th><th class="py-3 pl-3 text-right">Actions</th></tr></thead><tbody class="divide-y divide-white/5">' +
    insurancePoliciesCache.map(p => {
      const status = insuranceStatusLabel(p);
      const statusClass = status === "EXPIRED" ? "bg-rose-500/15 text-rose-300" : status === "EXPIRING SOON" ? "bg-amber-500/15 text-amber-200" : status === "ARCHIVED" ? "bg-slate-500/15 text-slate-300" : "bg-emerald-500/15 text-emerald-300";
      const currency = p.currency || "USD";
      return '<tr><td class="py-3 pr-3"><div class="font-bold text-white">' + escapeHTML(p.policy_name) + '</div><div class="mt-1 text-slate-400">' + escapeHTML(p.policy_number || "No policy number") + ' · ' + escapeHTML(p.insured_item || "—") + '</div></td>' +
      '<td class="px-3 py-3 text-slate-300">' + (p.insurance_type === "vehicle" ? "Vehicle" : "Office") + '</td>' +
      '<td class="px-3 py-3 text-slate-300">' + escapeHTML(p.insurer_name) + '</td>' +
      '<td class="px-3 py-3 whitespace-nowrap text-white font-semibold">' + escapeHTML(formatKtaDate(p.end_date)) + '<div class="text-slate-400 font-normal mt-1">' + (insuranceDateDiff(p.end_date) < 0 ? Math.abs(insuranceDateDiff(p.end_date)) + ' days overdue' : insuranceDateDiff(p.end_date) + ' days left') + '</div></td>' +
      '<td class="px-3 py-3 text-slate-200 whitespace-nowrap">' + escapeHTML(currency) + ' ' + Number(p.premium_amount || 0).toFixed(2) + '</td>' +
      '<td class="px-3 py-3"><span class="rounded-full px-2 py-1 text-[10px] font-extrabold ' + statusClass + '">' + status + '</span></td>' +
      '<td class="py-3 pl-3 text-right whitespace-nowrap"><button type="button" onclick="editInsurancePolicy(\'' + p.id + '\')" class="rounded-lg bg-sky-500/15 px-2.5 py-1.5 font-bold text-sky-200">Edit</button> ' +
      '<button type="button" onclick="archiveInsurancePolicy(\'' + p.id + '\')" class="rounded-lg bg-rose-500/15 px-2.5 py-1.5 font-bold text-rose-200">' + (p.status === "active" ? "Archive" : "Restore") + '</button></td></tr>';
    }).join("") + '</tbody></table></div>';
}
function resetInsuranceForm() {
  const form = document.getElementById("insurancePolicyForm");
  if (!form) return;
  form.reset();
  form.elements.namedItem("id").value = "";
  document.getElementById("insuranceFormTitle").textContent = "Add insurance policy";
  document.getElementById("insuranceSaveButton").textContent = "Save policy";
}
function editInsurancePolicy(id) {
  const p = insurancePoliciesCache.find(item => item.id === id);
  if (!p) return;
  const form = document.getElementById("insurancePolicyForm");
  ["id","insurance_type","policy_name","insurer_name","policy_number","insured_item","start_date","end_date","premium_amount","currency","contact_name","contact_email","contact_phone","notes"].forEach(key => {
    if (form.elements.namedItem(key)) form.elements.namedItem(key).value = p[key] ?? "";
  });
  document.getElementById("insuranceFormTitle").textContent = "Edit insurance policy";
  document.getElementById("insuranceSaveButton").textContent = "Update policy";
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}
async function saveInsurancePolicy(event) {
  event.preventDefault();
  if (state.currentUser?.role !== "admin") return alert("Only administrators can manage insurance policies.");
  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form).entries());
  if (!data.policy_name || !data.insurer_name || !data.start_date || !data.end_date) return alert("Complete the policy name, insurer and policy dates.");
  if (data.end_date < data.start_date) return alert("The policy end date cannot be earlier than its start date.");
  const payload = {
    insurance_type: data.insurance_type, policy_name: data.policy_name.trim(), insurer_name: data.insurer_name.trim(),
    policy_number: data.policy_number.trim() || null, insured_item: data.insured_item.trim() || null,
    start_date: data.start_date, end_date: data.end_date, premium_amount: Number(data.premium_amount || 0),
    currency: data.currency || "USD", contact_name: data.contact_name.trim() || null,
    contact_email: data.contact_email.trim() || null, contact_phone: data.contact_phone.trim() || null,
    notes: data.notes.trim() || null, updated_at: new Date().toISOString()
  };
  const button = document.getElementById("insuranceSaveButton");
  button.disabled = true; button.textContent = "Saving...";
  try {
    const query = data.id
      ? window.ktaSupabase.from("insurance_policies").update(payload).eq("id", data.id)
      : window.ktaSupabase.from("insurance_policies").insert(payload);
    const { error } = await query;
    if (error) throw error;
    resetInsuranceForm();
    await loadInsuranceManager();
    logSecurityEvent((data.id ? "Updated" : "Created") + " company insurance policy: " + payload.policy_name);
  } catch (error) {
    alert("Could not save insurance policy: " + (error.message || "Unknown error"));
  } finally {
    button.disabled = false;
    button.textContent = document.getElementById("insurancePolicyForm")?.elements.namedItem("id")?.value ? "Update policy" : "Save policy";
  }
}
async function archiveInsurancePolicy(id) {
  if (state.currentUser?.role !== "admin") return alert("Only administrators can manage insurance policies.");
  const p = insurancePoliciesCache.find(item => item.id === id);
  if (!p) return;
  const nextStatus = p.status === "active" ? "archived" : "active";
  if (!confirm((nextStatus === "archived" ? "Archive" : "Restore") + ' policy "' + p.policy_name + '"?')) return;
  const { error } = await window.ktaSupabase.from("insurance_policies").update({ status: nextStatus, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return alert("Could not update policy: " + error.message);
  await loadInsuranceManager();
}
async function saveInsuranceSettings(event) {
  event.preventDefault();
  if (state.currentUser?.role !== "admin") return alert("Only administrators can change reminder settings.");
  const email = document.getElementById("insuranceNotificationEmail").value.trim();
  const daysText = document.getElementById("insuranceReminderDays").value.trim();
  const days = [...new Set(daysText.split(",").map(v => Number(v.trim())))];
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return alert("Enter a valid reminder email address.");
  if (!days.length || days.some(v => !Number.isInteger(v) || v < 0 || v > 365)) return alert("Reminder days must be whole numbers between 0 and 365, separated by commas.");
  const { error } = await window.ktaSupabase.from("insurance_settings").upsert({ id: 1, notification_email: email, reminder_days: days, updated_at: new Date().toISOString() });
  if (error) return alert("Could not save reminder settings: " + error.message);
  alert("Insurance reminder settings saved.");
}
function showInsuranceError(error) {
  const list = document.getElementById("insurancePoliciesList");
  if (list) list.innerHTML = '<p class="rounded-lg border border-rose-400/30 bg-rose-500/10 p-3 text-xs text-rose-200">' + escapeHTML(error?.message || "Unable to load insurance policies.") + '</p>';
}
