// Reservation requests and staff data stored in Supabase.
// Customers can only create pending requests for themselves (RLS);
// PNRs, tickets and payment status are never set from the browser.

function bookingFromRow(r) {
  const snap = r.flight_snapshot || {};
  const { vistaStay, ...flight } = snap;
  const returnSnap = r.return_flight_snapshot || null;
  return {
    id: r.id,
    pnr: r.pnr || String(r.id).slice(0, 8).toUpperCase(),
    rawPnr: r.pnr || "",
    ticketNo: r.ticket_no || "",
    status: r.status,
    flight,
    returnFlight: returnSnap,
    returnDate: r.return_date || "",
    tripType: returnSnap ? "roundtrip" : "oneway",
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

async function saveBookingRequest(selectedSeats = [], selectedReturnSeats = []) {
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
  const returnSnapshot = state.selectedReturnFlight ? { ...state.selectedReturnFlight } : null;
  const returnDate = returnSnapshot
    ? (state.selectedReturnFlight.departureDate || document.getElementById("searchReturn")?.value || null)
    : null;
  const departDate = state.selectedFlight.departureDate ||
    document.getElementById("searchDepart")?.value || null;

  const row = {
    user_id: user.id,
    status: "pending",
    flight_snapshot: snapshot,
    return_flight_snapshot: returnSnapshot,
    return_date: returnDate,
    passenger_data: state.passengers,
    contact_email: state.contact.email,
    contact_phone: state.contact.phone || null,
    depart_date: departDate || null,
    total_usd: totals.totalUSD
  };

  const { data, error } = await client.rpc("create_booking_with_seats", {
    p_flight_snapshot: snapshot,
    p_passenger_data: state.passengers,
    p_contact_email: state.contact.email,
    p_contact_phone: state.contact.phone || "",
    p_depart_date: departDate,
    p_total_usd: totals.totalUSD,
    p_seats: selectedSeats,
    p_return_flight_snapshot: returnSnapshot,
    p_return_date: returnDate,
    p_return_seats: returnSnapshot ? selectedReturnSeats : []
  });
  if (error) throw new Error(error.message);
  return String(data);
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
  const bookings = data.map(bookingFromRow);
  let requests = [];
  if (bookings.length) {
    const { data: requestRows, error: requestError } = await window.ktaSupabase
      .from("booking_change_requests")
      .select("id, booking_id, request_type, request_details, status, staff_note, created_at")
      .eq("user_id", state.currentUser.id)
      .in("booking_id", bookings.map(b => b.id))
      .order("created_at", { ascending: false });
    if (!requestError) requests = requestRows || [];
  }
  let reviews = [];
  if (bookings.length) {
    const { data: reviewRows, error: reviewError } = await window.ktaSupabase
      .from("customer_reviews")
      .select("id, booking_id, status, created_at")
      .eq("user_id", state.currentUser.id)
      .in("booking_id", bookings.map(b => b.id));
    if (!reviewError) reviews = reviewRows || [];
  }
  renderMyBookings(bookings, requests, reviews);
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

function renderMyBookings(list, requests = [], reviews = []) {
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
    const customerReview = reviews.find(r => r.booking_id === b.id) || null;
    const customerReviewHtml = renderBookingReviewSection(b, customerReview);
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
              ${b.returnFlight ? `<p class="mt-2 text-sm font-extrabold text-sky-800">${escapeHTML(b.returnFlight.from || "—")} → ${escapeHTML(b.returnFlight.to || "—")}</p><p class="mt-1 text-xs font-semibold text-slate-500">Return · ${escapeHTML(b.returnFlight.flightNo || "Flight")} · ${escapeHTML(formatBookingDate(b.returnDate))}</p>` : ""}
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
              ${b.returnFlight ? `
                <div class="mt-3 rounded-xl border border-sky-100 bg-sky-50 p-3">
                  <p class="text-[10px] font-extrabold uppercase tracking-wider text-sky-700">Return flight</p>
                  <div class="mt-2 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                    <div><span class="block text-[10px] text-slate-400">Route</span><strong>${escapeHTML(b.returnFlight.from || "—")} → ${escapeHTML(b.returnFlight.to || "—")}</strong></div>
                    <div><span class="block text-[10px] text-slate-400">Flight</span><strong>${escapeHTML(b.returnFlight.flightNo || "—")}</strong></div>
                    <div><span class="block text-[10px] text-slate-400">Travel date</span><strong>${escapeHTML(formatBookingDate(b.returnDate))}</strong></div>
                    <div><span class="block text-[10px] text-slate-400">Departure</span><strong>${escapeHTML(b.returnFlight.depTime || "—")}</strong></div>
                    <div><span class="block text-[10px] text-slate-400">Arrival</span><strong>${escapeHTML(b.returnFlight.arrTime || "—")}</strong></div>
                    <div><span class="block text-[10px] text-slate-400">Airline</span><strong>${escapeHTML(b.returnFlight.airline || "—")}</strong></div>
                  </div>
                </div>` : ""}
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
        ${customerReviewHtml}
        <section class="border-t border-slate-100 p-5">
          <h4 class="text-sm font-extrabold text-slate-900">Need to change or cancel this booking?</h4>
          <p class="mt-1 text-xs text-slate-500">Send a request to K.T.A. Your booking will not change or cancel automatically.</p>
          <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[180px_1fr_auto]">
            <select id="changeType-${escapeHTML(b.id)}" class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800">
              <option value="change">Request a change</option>
              <option value="cancellation">Request cancellation</option>
            </select>
            <input id="changeDetails-${escapeHTML(b.id)}" maxlength="2000" type="text" placeholder="Describe what you would like us to change..." class="min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800" />
            <button type="button" onclick="submitBookingChangeRequest('${escapeHTML(b.id)}')" class="rounded-xl bg-[#0b1936] px-4 py-2 text-xs font-extrabold text-white hover:bg-sky-800">Send request</button>
          </div>
          <div id="changeRequestMsg-${escapeHTML(b.id)}" class="mt-2 text-xs" role="status"></div>
          ${requests.filter(r => r.booking_id === b.id).length ? `
            <div class="mt-4 space-y-2">
              <p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Your requests</p>
              ${requests.filter(r => r.booking_id === b.id).map(r => `
                <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <strong class="text-slate-800">${r.request_type === "cancellation" ? "Cancellation request" : "Change request"}</strong>
                    <span class="rounded-full bg-white px-2 py-1 font-bold text-slate-700">${escapeHTML(r.status.replace("_"," "))}</span>
                  </div>
                  <p class="mt-1 text-slate-600">${escapeHTML(r.request_details)}</p>
                  ${r.staff_note ? `<p class="mt-2 border-t border-slate-200 pt-2 text-slate-700"><strong>K.T.A response:</strong> ${escapeHTML(r.staff_note)}</p>` : ""}
                  <p class="mt-1 text-[10px] text-slate-400">${escapeHTML(new Date(r.created_at).toLocaleString("en-GB"))}</p>
                </div>`).join("")}
            </div>` : ""}
        </section>
      </article>`;
  }).join("");
}


async function submitBookingChangeRequest(bookingId) {
  const client = window.ktaSupabase;
  const msg = document.getElementById("changeRequestMsg-" + bookingId);
  const type = document.getElementById("changeType-" + bookingId)?.value;
  const details = (document.getElementById("changeDetails-" + bookingId)?.value || "").trim();
  if (!client || !state.currentUser) {
    if (msg) msg.textContent = "Please log in to submit a request.";
    return;
  }
  if (details.length < 10) {
    if (msg) msg.textContent = "Please provide at least 10 characters of detail.";
    return;
  }
  if (msg) msg.textContent = "Sending your request…";
  const { error } = await client.from("booking_change_requests").insert({
    booking_id: bookingId,
    user_id: state.currentUser.id,
    request_type: type,
    request_details: details
  });
  if (error) {
    console.error("Booking change request failed:", error);
    if (msg) msg.textContent = "We could not send your request. Please try again.";
    return;
  }
  if (msg) msg.textContent = "Your request has been sent to K.T.A.";
  await openMyBookings();
}
