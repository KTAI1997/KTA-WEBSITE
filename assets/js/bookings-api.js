// Reservation requests and staff data stored in Supabase.
// Customers can only create pending requests for themselves (RLS);
// PNRs, tickets and payment status are never set from the browser.

function bookingFromRow(r) {
  const snap = r.flight_snapshot || {};
  const { vistaStay, ...flight } = snap;
  return {
    id: r.id,
    pnr: r.pnr || String(r.id).slice(0, 8).toUpperCase(),
    rawPnr: r.pnr || "",
    ticketNo: r.ticket_no || "",
    status: r.status,
    flight,
    vistaStay: vistaStay || null,
    departDate: r.depart_date || "",
    passengers: Array.isArray(r.passenger_data) ? r.passenger_data : [],
    contact: { email: r.contact_email || "", phone: r.contact_phone || "" },
    totalUSD: Number(r.total_usd) || 0,
    payment: {
      currency: r.payment_currency || "",
      amount: r.payment_amount != null ? Number(r.payment_amount) : null,
      started: Boolean(r.payment_started_at),
      reported: Boolean(r.payment_reported_at),
      ref: r.payment_ref || "",
      note: r.payment_note || ""
    },
    createdAt: r.created_at ? new Date(r.created_at).toLocaleString("en-GB") : ""
  };
}

async function saveBookingRequest() {
  const client = window.ktaSupabase;
  if (!client) throw new Error("Service is temporarily unavailable.");
  const { data: sessionData } = await client.auth.getSession();
  const user = sessionData && sessionData.session && sessionData.session.user;
  if (!user) throw new Error("Please log in first.");

  const totals = calculateTotalsUSD();
  const unit = state.selectedVistaMare
    ? VISTA_MARE_UNITS.find(u => u.id === state.selectedVistaMare.unitId)
    : null;
  const snapshot = {
    ...state.selectedFlight,
    vistaStay: unit ? {
      unitName: unit.name,
      nights: state.selectedVistaMare.nights,
      transfer: Boolean(state.selectedVistaMare.transfer)
    } : null
  };
  const departDate = state.selectedFlight.departureDate ||
    document.getElementById("searchDepart")?.value || null;

  const row = {
    user_id: user.id,
    status: "pending",
    flight_snapshot: snapshot,
    passenger_data: state.passengers,
    contact_email: state.contact.email,
    contact_phone: state.contact.phone || null,
    depart_date: departDate || null,
    total_usd: totals.totalUSD
  };

  const { data, error } = await client.from("bookings").insert(row).select("id").single();
  if (error) throw new Error(error.message);
  return String(data.id);
}

async function loadRemoteBookings() {
  const client = window.ktaSupabase;
  if (!client) return;
  const { data, error } = await client
    .from("bookings")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Unable to load bookings:", error.message);
    return;
  }
  state.bookings = data.map(bookingFromRow);
}

async function loadAdminUsers() {
  const client = window.ktaSupabase;
  if (!client) return;
  const { data, error } = await client
    .from("profiles")
    .select("id, first_name, last_name, phone, role, job_title, created_at")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Unable to load users:", error.message);
    return;
  }
  state.users = data.map(p => ({
    id: p.id,
    firstName: p.first_name,
    lastName: p.last_name,
    phone: p.phone || "",
    role: p.role
  }));
}

async function refreshStaffData() {
  const permissions = typeof getStaffPermissions === "function"
    ? getStaffPermissions()
    : { admin: state.currentUser?.role === "admin", bookings: state.currentUser?.role === "admin" };
  const jobs = [];
  if (permissions.bookings) jobs.push(loadRemoteBookings());
  else state.bookings = [];
  if (permissions.admin) jobs.push(loadAdminUsers());
  else state.users = [];
  await Promise.all(jobs);
  if (permissions.admin) updateAdminStats();
  if (permissions.admin) renderAdminUsers();
  if (permissions.bookings) renderAdminBookings();
}


// ---------- Customer "My bookings" ----------
async function openMyBookings() {
  const section = document.getElementById("myBookingsSection");
  if (!section || !state.currentUser) return;
  section.classList.remove("hidden");
  document.getElementById("myBookingsList").innerHTML = '<div class="text-sm text-slate-500">Loading your bookings…</div>';
  section.scrollIntoView({ behavior: "smooth" });

  const { data, error } = await window.ktaSupabase
    .from("bookings")
    .select("*")
    .eq("user_id", state.currentUser.id)
    .order("created_at", { ascending: false });
  if (error) {
    document.getElementById("myBookingsList").innerHTML = '<div class="text-sm text-rose-700">We could not load your bookings. Please try again later.</div>';
    return;
  }
  renderMyBookings(data.map(bookingFromRow));
}

function closeMyBookings() {
  document.getElementById("myBookingsSection")?.classList.add("hidden");
}

function myBookingStatus(b) {
  if (b.status === "confirmed") return { label: "Confirmed", cls: "bg-emerald-100 text-emerald-800" };
  if (b.status === "cancelled") return { label: "Cancelled", cls: "bg-slate-200 text-slate-700" };
  if (b.status === "refunded") return { label: "Refunded", cls: "bg-slate-200 text-slate-700" };
  if (b.payment && b.payment.reported) return { label: "Payment received – awaiting confirmation", cls: "bg-sky-100 text-sky-800" };
  return { label: "Request received – awaiting payment/confirmation", cls: "bg-amber-100 text-amber-800" };
}

function renderMyBookings(list) {
  const box = document.getElementById("myBookingsList");
  if (!list.length) {
    box.innerHTML = '<div class="text-sm text-slate-500">You have no bookings yet.</div>';
    return;
  }
  box.innerHTML = list.map(b => {
    const st = myBookingStatus(b);
    const pax = b.passengers.map(p => `${escapeHTML(p.firstName)} ${escapeHTML(p.lastName)}`).join(", ") || "-";
    const ref = escapeHTML(String(b.id).slice(0, 8).toUpperCase());
    const confirmed = b.status === "confirmed";
    return `
      <div class="bg-white border border-slate-200 rounded-2xl p-5">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div class="font-extrabold text-slate-900">${escapeHTML(b.flight.from || "")} → ${escapeHTML(b.flight.to || "")}
            <span class="text-slate-500 font-semibold">(${escapeHTML(b.flight.flightNo || "")})</span></div>
          <span class="px-2.5 py-1 rounded-full text-xs font-bold ${st.cls}">${escapeHTML(st.label)}</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm text-slate-700">
          <div>Reference: <strong class="font-mono">${ref}</strong></div>
          <div>Departure date: <strong>${escapeHTML(b.departDate || "-")}</strong></div>
          <div>Passengers: <strong>${pax}</strong></div>
          <div>Total: <strong>${formatMoney(b.totalUSD)}</strong></div>
          ${confirmed ? `<div>PNR: <strong class="font-mono">${escapeHTML(b.rawPnr)}</strong></div>` : ""}
          ${confirmed && b.ticketNo ? `<div>E-ticket: <strong class="font-mono">${escapeHTML(b.ticketNo)}</strong></div>` : ""}
        </div>
        <div class="text-xs text-slate-500 mt-2">Requested ${escapeHTML(b.createdAt)}</div>
      </div>`;
  }).join("");
}
