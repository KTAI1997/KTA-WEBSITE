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

function formatBookingDate(value) {
  const match = String(value || "").match(/^(\\d{4})-(\\d{2})-(\\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : (value || "—");
}

function renderMyBookings(list) {
  const box = document.getElementById("myBookingsList");
  if (!list.length) {
    box.innerHTML = '<div class="text-sm text-slate-500">You have no bookings yet.</div>';
    return;
  }

  box.innerHTML = list.map(b => {
    const st = myBookingStatus(b);
    const flight = b.flight || {};
    const passengers = Array.isArray(b.passengers) ? b.passengers : [];
    const ref = escapeHTML(String(b.id || "").slice(0, 8).toUpperCase());
    const confirmed = b.status === "confirmed";
    const paymentLabel = b.payment?.reported
      ? "Payment reported — awaiting K.T.A verification"
      : b.payment?.started
        ? "Payment process started — verification pending"
        : "Awaiting payment";
    const passengerRows = passengers.length
      ? passengers.map((p, index) => `
          <div class="rounded-xl border border-slate-200 bg-white p-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-xs font-extrabold text-slate-800">Passenger ${index + 1}</span>
              <span class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">${escapeHTML(p.type || "Passenger")}</span>
            </div>
            <p class="mt-1 text-sm font-bold text-slate-900">${escapeHTML(p.firstName || "")} ${escapeHTML(p.lastName || "")}</p>
            ${p.doc ? `<p class="mt-1 text-xs text-slate-500">Passport / ID: <span class="font-mono font-semibold">${escapeHTML(p.doc)}</span></p>` : ""}
          </div>`).join("")
      : '<p class="text-xs text-slate-500">Passenger details are not available.</p>';

    return `
      <article class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="border-b border-slate-100 bg-slate-50 p-5">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p class="text-[10px] font-extrabold uppercase tracking-widest text-sky-700">K.T.A reservation</p>
              <h3 class="mt-1 text-lg font-extrabold text-slate-900">${escapeHTML(flight.from || "—")} <span class="text-sky-600">→</span> ${escapeHTML(flight.to || "—")}</h3>
              <p class="mt-1 text-xs font-semibold text-slate-500">${escapeHTML(flight.airline || "K.T.A")} · ${escapeHTML(flight.flightNo || "Flight details pending")}</p>
            </div>
            <span class="rounded-full px-3 py-1.5 text-xs font-extrabold ${st.cls}">${escapeHTML(st.label)}</span>
          </div>
          <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Travel date</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(formatBookingDate(b.departDate))}</p></div>
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Departure</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(flight.depTime || "—")}</p></div>
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Arrival</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(flight.arrTime || "—")}</p></div>
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Passengers</p><p class="mt-1 text-sm font-extrabold text-slate-900">${passengers.length}</p></div>
          </div>
        </div>

        <div class="grid grid-cols-1 gap-3 p-5 sm:grid-cols-3">
          <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Booking reference</p><p class="mt-1 font-mono text-sm font-extrabold text-slate-900">${ref}</p></div>
          <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total amount</p><p class="mt-1 text-sm font-extrabold text-slate-900">$${Number(b.totalUSD || 0).toFixed(2)} USD</p></div>
          <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Payment status</p><p class="mt-1 text-xs font-bold text-slate-700">${escapeHTML(paymentLabel)}</p></div>
          ${confirmed ? `<div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">PNR</p><p class="mt-1 font-mono text-sm font-extrabold text-emerald-700">${escapeHTML(b.rawPnr || "Not recorded")}</p></div>` : ""}
          ${confirmed ? `<div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">E-ticket number</p><p class="mt-1 font-mono text-sm font-extrabold text-slate-900">${escapeHTML(b.ticketNo || "Not issued / not recorded")}</p></div>` : ""}
        </div>

        <details class="border-t border-slate-100">
          <summary class="cursor-pointer list-none px-5 py-4 text-sm font-extrabold text-sky-700 hover:bg-sky-50">View full booking details <span class="float-right text-slate-400">＋</span></summary>
          <div class="space-y-5 bg-slate-50 px-5 pb-5 pt-1">
            <section>
              <h4 class="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">Flight information</h4>
              <div class="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                <div><span class="block text-[10px] text-slate-400">Airline</span><strong>${escapeHTML(flight.airline || "—")}</strong></div>
                <div><span class="block text-[10px] text-slate-400">Flight number</span><strong>${escapeHTML(flight.flightNo || "—")}</strong></div>
                <div><span class="block text-[10px] text-slate-400">Cabin</span><strong>${escapeHTML(flight.cabin || "—")}</strong></div>
                <div><span class="block text-[10px] text-slate-400">Route</span><strong>${escapeHTML(flight.from || "—")} → ${escapeHTML(flight.to || "—")}</strong></div>
                <div><span class="block text-[10px] text-slate-400">Travel date</span><strong>${escapeHTML(formatBookingDate(b.departDate))}</strong></div>
                <div><span class="block text-[10px] text-slate-400">Duration</span><strong>${escapeHTML(flight.duration || "—")}</strong></div>
              </div>
            </section>
            <section>
              <h4 class="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">Passenger information</h4>
              <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">${passengerRows}</div>
            </section>
            <section>
              <h4 class="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">Payment and ticket information</h4>
              <div class="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <div class="flex justify-between gap-3"><span class="text-slate-500">Booking total</span><strong>$${Number(b.totalUSD || 0).toFixed(2)} USD</strong></div>
                <div class="mt-2 flex justify-between gap-3"><span class="text-slate-500">Payment status</span><strong class="text-right">${escapeHTML(paymentLabel)}</strong></div>
                ${b.payment?.amount != null && b.payment?.currency ? `<div class="mt-2 flex justify-between gap-3"><span class="text-slate-500">Reported payment amount</span><strong>${Number(b.payment.amount).toFixed(2)} ${escapeHTML(b.payment.currency)}</strong></div>` : ""}
                <div class="mt-2 flex justify-between gap-3"><span class="text-slate-500">PNR</span><strong class="font-mono">${escapeHTML(confirmed ? (b.rawPnr || "Not recorded") : "Issued after confirmation")}</strong></div>
                <div class="mt-2 flex justify-between gap-3"><span class="text-slate-500">E-ticket</span><strong class="font-mono">${escapeHTML(confirmed ? (b.ticketNo || "Not issued / not recorded") : "Issued after confirmation")}</strong></div>
              </div>
            </section>
            ${b.vistaStay ? `<section><h4 class="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">Accommodation</h4><div class="rounded-xl border border-slate-200 bg-white p-3 text-sm"><strong>${escapeHTML(b.vistaStay.unitName || "Vista Mare")}</strong><p class="mt-1 text-xs text-slate-500">${escapeHTML(b.vistaStay.nights || "—")} nights · Transfer ${b.vistaStay.transfer ? "requested" : "not requested"}</p></div></section>` : ""}
            <p class="text-[11px] text-slate-500">Reservation requested: ${escapeHTML(b.createdAt || "—")}. A booking reference is not a boarding pass. Ticket and payment details are shown only when recorded and confirmed by K.T.A.</p>
          </div>
        </details>
      </article>`;
  }).join("");
}
