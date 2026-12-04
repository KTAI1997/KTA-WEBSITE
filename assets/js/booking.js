// Search, filters, booking flow, Tranzilla checkout, PNR / boarding pass

function formatMoney(amountUSD) {
  if (state.currency === "EUR") {
    return "€" + Math.round(amountUSD * EUR_RATE).toLocaleString();
  }
  return "$" + Math.round(amountUSD).toLocaleString();
}

function setCurrency(curr) {
  state.currency = curr;
  document.getElementById("currUSD").className = curr === "USD"
    ? "px-2.5 py-1 rounded-md bg-sky-500 text-white transition"
    : "px-2.5 py-1 rounded-md text-white hover:bg-sky-500 transition";
  document.getElementById("currEUR").className = curr === "EUR"
    ? "px-2.5 py-1 rounded-md bg-sky-500 text-white transition"
    : "px-2.5 py-1 rounded-md text-white hover:bg-sky-500 transition";
  renderDestinations();
  renderVistaMareCards();
  renderFlightResults();
  if (state.selectedFlight) {
    renderOrderSummary("summaryStep2");
    renderOrderSummary("summaryStep3");
  }
}

function handleLangChange() {
  const lang = document.getElementById("langSelect").value;
  if (window.ktaI18n) window.ktaI18n.apply(lang);
  else document.documentElement.dir = lang === "HE" ? "rtl" : "ltr";
}

function formatSearchDateDisplay(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ""))) return "";
  const [year, month, day] = isoDate.split("-");
  return day + "/" + month + "/" + year;
}

function parseSearchDateDisplay(value) {
  const match = String(value || "").trim().match(/^(\d{1,2})[\\/.](\d{1,2})[\\/.](\d{4})$/);
  if (!match) return "";
  const day = Number(match[1]), month = Number(match[2]), year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return "";
  return year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

function openSearchDatePicker(id) {
  const picker = document.getElementById(id);
  if (picker.showPicker) picker.showPicker();
  else picker.click();
}

function initDates() {
  const dep = new Date();
  dep.setDate(dep.getDate() + 7);
  const ret = new Date(dep);
  ret.setDate(ret.getDate() + 7);
  const toLocalISO = date => [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
  const depIso = toLocalISO(dep);
  document.getElementById("searchDepart").value = depIso;
  document.getElementById("searchReturn").value = toLocalISO(ret);
  document.getElementById("searchDepartDisplay").value = formatSearchDateDisplay(depIso);
  document.getElementById("searchReturnDisplay").value = formatSearchDateDisplay(document.getElementById("searchReturn").value);
  ["searchDepart", "searchReturn"].forEach((id) => {
    const picker = document.getElementById(id);
    const display = document.getElementById(id + "Display");
    display.addEventListener("input", () => {
      const iso = parseSearchDateDisplay(display.value);
      display.setCustomValidity(display.value && !iso ? "Please enter date as DD/MM/YYYY." : "");
      if (iso) picker.value = iso;
    });
    picker.addEventListener("change", () => {
      display.value = formatSearchDateDisplay(picker.value);
      display.setCustomValidity("");
    });
  });
  document.getElementById("vmCheckIn").value = depIso;
}

function continueSearchDetails() {
  const fromEl = document.getElementById("searchFrom");
  const toEl = document.getElementById("searchTo");

  if (!fromEl.value) {
    fromEl.setCustomValidity("Please select your departure airport.");
    fromEl.reportValidity();
    fromEl.focus();
    return;
  }
  fromEl.setCustomValidity("");

  if (!toEl.value) {
    toEl.setCustomValidity("Please select your destination.");
    toEl.reportValidity();
    toEl.focus();
    return;
  }
  toEl.setCustomValidity("");

  if (toEl.value !== "ALL" && fromEl.value === toEl.value) {
    toEl.setCustomValidity("Departure and destination must be different.");
    toEl.reportValidity();
    toEl.focus();
    return;
  }

  const details = document.getElementById("searchDetailsPanel");
  details.classList.remove("hidden");
  document.getElementById("continueSearchButtonWrap").classList.add("hidden");
  document.getElementById("continueSearchButton").setAttribute("aria-expanded", "true");
  toggleReturnDate();
  details.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function toggleReturnDate() {
  const selected = document.querySelector('input[name="tripType"]:checked');
  const isRound = selected?.value === "roundtrip";
  const wrapper = document.getElementById("returnDateWrapper");
  wrapper.style.display = isRound ? "block" : "none";
  const returnDisplay = document.getElementById("searchReturnDisplay");
  if (returnDisplay) returnDisplay.required = isRound;
}

function changePax(type, delta) {
  const next = state.pax[type] + delta;
  if (type === "adults" && next < 1) return;
  if (next < 0 || next > 9) return;
  state.pax[type] = next;
  document.getElementById("paxAdults").textContent = state.pax.adults;
  document.getElementById("paxKids").textContent = state.pax.kids;
  document.getElementById("paxInfants").textContent = state.pax.infants;
}

function swapAirports() {
  const fromEl = document.getElementById("searchFrom");
  const toEl = document.getElementById("searchTo");
  const tmp = fromEl.value;
  fromEl.value = toEl.value;
  toEl.value = tmp;
  onRouteChange();
}

function onRouteChange() {
  const fromVal = document.getElementById("searchFrom").value;
  const toVal = document.getElementById("searchTo").value;
  const isLCA = fromVal === "LCA" || toVal === "LCA" || toVal === "ALL";
  document.getElementById("lcaVistaBanner").classList.toggle("hidden", !isLCA);
}

function scrollToVistaMare() {
  document.getElementById("vistaMareSection").scrollIntoView({ behavior: "smooth" });
}

function quickSelectDestination(code) {
  state.searchLeg = "outbound";
  state.selectedFlight = null;
  state.selectedReturnFlight = null;
  state.selectedSeats = [];
  state.selectedReturnSeats = [];
  switchSearchTab("book");
  document.getElementById("searchFrom").value = "TLV";
  document.getElementById("searchTo").value = code;
  onRouteChange();
  continueSearchDetails();
  setFlowStep(1);
  renderFlightResults();
  document.getElementById("bookingFlowSection").scrollIntoView({ behavior: "smooth" });
}

function resetHome() {
  state.searchLeg = "outbound";
  state.selectedFlight = null;
  state.selectedReturnFlight = null;
  state.selectedSeats = [];
  state.selectedReturnSeats = [];
  setFlowStep(1);
  document.getElementById("searchFrom").value = "";
  document.getElementById("searchTo").value = "";
  document.getElementById("searchDetailsPanel").classList.add("hidden");
  document.getElementById("continueSearchButtonWrap").classList.remove("hidden");
  document.getElementById("continueSearchButton").textContent = "Search";
  document.getElementById("continueSearchButton").setAttribute("aria-expanded", "false");
  onRouteChange();
  resetFilters();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function switchSearchTab(tab) {
  const isBook = tab === "book";
  document.getElementById("tabBookFlight").className = isBook
    ? "px-4 py-2 rounded-xl text-sm font-bold bg-[#0b1936] text-white transition"
    : "px-4 py-2 rounded-xl text-sm font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition";
  document.getElementById("tabFindRes").className = !isBook
    ? "px-4 py-2 rounded-xl text-sm font-bold bg-[#0b1936] text-white transition"
    : "px-4 py-2 rounded-xl text-sm font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 transition";
  document.getElementById("tripTypeControls").style.display = isBook ? "flex" : "none";
  document.getElementById("bookFlightForm").classList.toggle("hidden", !isBook);
  document.getElementById("findReservationBox").classList.toggle("hidden", isBook);
}

async function handleSearchFlights(e) {
  e.preventDefault();
  const tripType = document.querySelector('input[name="tripType"]:checked')?.value || "oneway";
  const isRoundTrip = tripType === "roundtrip";
  const departDisplay = document.getElementById("searchDepartDisplay");
  const departIso = parseSearchDateDisplay(departDisplay.value);
  const returnDisplay = document.getElementById("searchReturnDisplay");
  const returnIso = parseSearchDateDisplay(returnDisplay.value);

  if (!departIso) {
    departDisplay.setCustomValidity("Please enter departure date as DD/MM/YYYY.");
    departDisplay.reportValidity();
    return;
  }
  departDisplay.setCustomValidity("");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const departureDate = new Date(departIso + "T00:00:00");
  if (Number.isNaN(departureDate.getTime()) || departureDate < today) {
    departDisplay.setCustomValidity("Departure date cannot be in the past.");
    departDisplay.reportValidity();
    return;
  }
  document.getElementById("searchDepart").value = departIso;

  if (isRoundTrip) {
    if (!returnIso) {
      returnDisplay.setCustomValidity("Please enter return date as DD/MM/YYYY.");
      returnDisplay.reportValidity();
      return;
    }
    const returnDate = new Date(returnIso + "T00:00:00");
    if (Number.isNaN(returnDate.getTime()) || returnDate <= departureDate) {
      returnDisplay.setCustomValidity("Return date must be after the departure date.");
      returnDisplay.reportValidity();
      return;
    }
    returnDisplay.setCustomValidity("");
    document.getElementById("searchReturn").value = returnIso;
  }

  const fromCode = document.getElementById("searchFrom").value;
  const toCode = document.getElementById("searchTo").value;
  if (toCode === "ALL" && isRoundTrip) {
    alert("Please select a specific destination for a round-trip booking.");
    return;
  }
  if (toCode !== "ALL" && fromCode === toCode) {
    alert("Please choose two different airports.");
    return;
  }

  state.tripType = tripType;
  state.searchLeg = "outbound";
  state.selectedFlight = null;
  state.selectedReturnFlight = null;
  state.selectedSeats = [];
  state.selectedReturnSeats = [];
  state.lastSavedRequestKey = null;
  onRouteChange();
  setFlowStep(1);
  const container = document.getElementById("flightResultsList");
  container.innerHTML = '<div class="p-6 text-center text-sm text-slate-500">Checking outbound flight availability…</div>';
  try {
    const flightsLoaded = await loadRemoteFlights();
    if (!flightsLoaded) throw new Error("Flight catalogue could not be loaded.");
    await loadFlightInventoryForDate(departIso);
    if (isRoundTrip) await loadFlightInventoryForDate(returnIso);
    renderFlightResults();
    updateSearchLegNotice();
  } catch (error) {
    console.error("Unable to load outbound inventory:", error);
    const detail = error && error.message ? error.message : "Unknown availability error";
    container.innerHTML = `
      <div class="p-6 text-center text-sm text-rose-700">
        <div class="font-semibold">We could not check seat availability.</div>
        <div class="mt-2 text-xs break-words">${escapeHTML(detail)}</div>
      </div>`;
  }
  document.getElementById("bookingFlowSection").scrollIntoView({ behavior: "smooth" });
}

function updateSearchLegNotice() {
  const notice = document.getElementById("searchLegNotice");
  if (!notice) return;
  if (state.tripType !== "roundtrip") {
    notice.textContent = "Select your outbound flight.";
    return;
  }
  if (state.searchLeg === "return") {
    notice.textContent = "Outbound selected. Now choose your return flight for " +
      formatFlightDate(document.getElementById("searchReturn").value) + ".";
  } else {
    notice.textContent = "Step 1 of 2: choose your outbound flight.";
  }
}
function resetFilters() {
  document.getElementById("filterCabin").value = "ALL";
  document.getElementById("filterStops").value = "ALL";
  document.getElementById("filterTime").value = "ALL";
  document.getElementById("filterSort").value = "PRICE_ASC";
  renderFlightResults();
}

function getDepartureHour(depTimeStr) {
  if (!depTimeStr) return 12;
  const parts = String(depTimeStr).split(":");
  return parseInt(parts[0], 10) || 0;
}

// Interpret date-only values in UTC to avoid browser timezone shifting weekdays.
function getIsoWeekday(dateValue) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateValue || ""))) return 0;
  const [year, month, day] = dateValue.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

function flightOperatesOnDate(flight, selectedDate) {
  if (!selectedDate) return false;
  if (flight.scheduleType === "single") {
    return flight.serviceDate === selectedDate;
  }
  if (flight.scheduleType === "recurring") {
    if (!flight.serviceStartDate || !flight.serviceEndDate) return false;
    if (selectedDate < flight.serviceStartDate || selectedDate > flight.serviceEndDate) return false;
    const weekday = getIsoWeekday(selectedDate);
    return Array.isArray(flight.operatingDays) &&
      flight.operatingDays.map(Number).includes(weekday);
  }
  // Do not show legacy catalogue entries that have no confirmed operating date.
  return false;
}

function formatFlightDate(dateValue) {
  if (!dateValue) return "Date unavailable";
  const [year, month, day] = dateValue.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    day: "2-digit", month: "short", year: "numeric"
  });
}

function renderFlightResults(targetContainer, legOverride = null) {
  const isReturnLeg = legOverride ? legOverride === "return" : state.searchLeg === "return";
  if (!targetContainer && state.tripType === "roundtrip") {
    const container = document.getElementById("flightResultsList");
    const outboundContainer = document.createElement("div");
    const returnContainer = document.createElement("div");
    if (state.selectedFlight) {
      const outbound = state.selectedFlight;
      outboundContainer.innerHTML =
        '<section class="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-3">' +
          '<div class="flex flex-wrap items-center justify-between gap-2"><div><h3 class="text-base font-extrabold text-slate-900">Outbound flight selected</h3>' +
          '<p class="mt-1 text-xs text-slate-600">' + escapeHTML(outbound.from) + ' to ' + escapeHTML(outbound.to) + ' · ' + escapeHTML(formatFlightDate(outbound.departureDate)) + '</p></div>' +
          '<span class="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">Selected</span></div>' +
          '<div class="flex flex-wrap items-center justify-between gap-4"><div><div class="text-xs font-extrabold text-sky-700">' + escapeHTML(outbound.airline) + ' · ' + escapeHTML(outbound.flightNo) + '</div>' +
          '<div class="mt-2 flex items-center gap-3 text-sm font-bold text-slate-900"><span>' + escapeHTML(outbound.depTime) + ' ' + escapeHTML(outbound.from) + '</span><span class="text-slate-400">→</span><span>' + escapeHTML(outbound.arrTime) + ' ' + escapeHTML(outbound.to) + '</span></div></div>' +
          '<div class="text-right"><div class="text-[11px] text-slate-500">per passenger</div><div class="text-xl font-extrabold text-slate-900">' + formatMoney(outbound.priceUSD) + '</div></div></div></section>';
    } else {
      renderFlightResults(outboundContainer, "outbound");
    }
    renderFlightResults(returnContainer, "return");
    container.innerHTML =
      '<section class="space-y-3" aria-labelledby="outboundFlightsHeading"><div class="flex flex-wrap items-center justify-between gap-2"><div>' +
        '<h3 id="outboundFlightsHeading" class="text-base font-extrabold text-slate-900">' + (state.selectedFlight ? "Your outbound flight" : "Choose your outbound flight") + '</h3>' +
        '<p class="mt-1 text-xs text-slate-500">' + escapeHTML(document.getElementById("searchFrom").value) + ' to ' + escapeHTML(document.getElementById("searchTo").value) + ' · ' + escapeHTML(formatFlightDate(document.getElementById("searchDepart").value)) + '</p></div>' +
        '<span class="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">' + (state.selectedFlight ? "Selected" : "Outbound") + '</span></div>' + outboundContainer.innerHTML + '</section>' +
      '<section class="mt-8 space-y-3" aria-labelledby="returnFlightsHeading"><div class="flex flex-wrap items-center justify-between gap-2"><div>' +
        '<h3 id="returnFlightsHeading" class="text-base font-extrabold text-slate-900">' + (state.selectedReturnFlight ? "Your return flight" : "Choose your return flight") + '</h3>' +
        '<p class="mt-1 text-xs text-slate-500">' + escapeHTML(document.getElementById("searchTo").value) + ' to ' + escapeHTML(document.getElementById("searchFrom").value) + ' · ' + escapeHTML(formatFlightDate(document.getElementById("searchReturn").value)) + '</p></div>' +
        '<span class="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-800">' + (state.selectedReturnFlight ? "Selected" : "Return") + '</span></div>' + returnContainer.innerHTML + '</section>';
    return;
  }
  const selectedDate = isReturnLeg
    ? document.getElementById("searchReturn").value
    : document.getElementById("searchDepart").value;
  const fromVal = isReturnLeg
    ? document.getElementById("searchTo").value
    : document.getElementById("searchFrom").value;
  const toVal = isReturnLeg
    ? document.getElementById("searchFrom").value
    : document.getElementById("searchTo").value;
  const cabinVal = document.getElementById("filterCabin").value;
  const stopsVal = document.getElementById("filterStops").value;
  const timeVal = document.getElementById("filterTime").value;
  const sortVal = document.getElementById("filterSort").value;

  let list = state.flights.filter(f => {
    const inventory = getFlightInventory(f.id, selectedDate);
    if (!inventory || Number(inventory.seats_available) <= 0) return false;
    if (!flightOperatesOnDate(f, selectedDate)) return false;
    if (fromVal && f.from.toUpperCase() !== fromVal.toUpperCase()) return false;
    if (toVal && toVal !== "ALL" && f.to.toUpperCase() !== toVal.toUpperCase()) return false;
    if (cabinVal !== "ALL" && f.cabin.toLowerCase() !== cabinVal.toLowerCase()) return false;
    if (stopsVal !== "ALL" && String(f.stops) !== stopsVal) return false;

    const hr = getDepartureHour(f.depTime);
    if (timeVal === "MORNING" && !(hr >= 5 && hr < 12)) return false;
    if (timeVal === "AFTERNOON" && !(hr >= 12 && hr < 18)) return false;
    if (timeVal === "EVENING" && !(hr >= 18 && hr <= 23)) return false;
    return true;
  });

  if (sortVal === "PRICE_ASC") list.sort((a, b) => a.priceUSD - b.priceUSD);
  if (sortVal === "PRICE_DESC") list.sort((a, b) => b.priceUSD - a.priceUSD);
  if (sortVal === "DEP_ASC") list.sort((a, b) => getDepartureHour(a.depTime) - getDepartureHour(b.depTime));

  const container = targetContainer || document.getElementById("flightResultsList");
  if (list.length === 0) {
    container.innerHTML = `
      <div class="p-8 text-center rounded-2xl border border-dashed border-slate-300 bg-slate-50">
        <div class="text-base font-bold text-slate-800">${isReturnLeg ? "No return flights are available for this route and date." : "No flights match your current search or filter criteria."}</div>
        <p class="text-xs text-slate-500 mt-1">Try another travel date or route, or contact K.T.A for assistance.</p>
      </div>`;
    return;
  }

  container.innerHTML = list.map(f => {
    const inventory = getFlightInventory(f.id, selectedDate);
    const availableSeats = Number(inventory?.seats_available || 0);
    const isLCA = f.to.toUpperCase() === "LCA" || f.from.toUpperCase() === "LCA";
    return `
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl border ${isLCA ? "border-teal-200 bg-teal-50/20" : "border-slate-200 bg-white"} hover:border-sky-400 hover:shadow-md transition">
      <div class="flex flex-wrap items-center gap-6">
        <div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs font-extrabold text-sky-700 uppercase">${escapeHTML(f.airline)} • ${escapeHTML(f.flightNo)}</span>
            <span class="px-2 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">${escapeHTML(formatFlightDate(selectedDate))}</span>
            ${isLCA ? `<span class="px-2 py-0.5 rounded bg-teal-100 text-teal-800 text-[10px] font-extrabold">Vista Mare Eligible</span>` : ""}
          </div>
          <div class="flight-route mt-3" aria-label="Flight route">
            <div class="flight-route__point">
              <span class="flight-route__time">${escapeHTML(f.depTime)}</span>
              <span class="flight-route__airport">${escapeHTML(f.from)}</span>
            </div>
            <div class="flight-route__track">
              <span class="flight-route__duration">${escapeHTML(f.duration)}</span>
              <span class="flight-route__line" aria-hidden="true"></span>
              <span class="flight-route__plane" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor" focusable="false" aria-hidden="true">
                  <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5L21 16Z"/>
                </svg>
              </span>
            </div>
            <div class="flight-route__point flight-route__point--arrival">
              <span class="flight-route__time">${escapeHTML(f.arrTime)}</span>
              <span class="flight-route__airport">${escapeHTML(f.to)}</span>
            </div>
          </div>
          <div class="mt-2 text-[11px] font-semibold text-slate-500">
            ${f.stops === 0 ? "Direct flight" : escapeHTML(f.stops) + " Stop"}
          </div>        </div>

        <div class="flex items-center gap-2">
          <span class="px-3 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-700">${escapeHTML(f.cabin)}</span>
          ${availableSeats > 0
            ? `<span class="px-3 py-1 rounded-lg text-xs font-semibold ${availableSeats <= 5 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}">${escapeHTML(availableSeats)} seats left</span>`
            : `<span class="px-3 py-1 rounded-lg text-xs font-bold bg-red-50 text-red-700">Sold out</span>`}
        </div>
      </div>

      <div class="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
        <div class="text-right">
          <div class="text-[11px] text-slate-400">per passenger</div>
          <div class="text-2xl font-extrabold text-slate-900">${formatMoney(f.priceUSD)}</div>
        </div>
        ${availableSeats > 0
          ? `<button onclick="selectFlightForBooking('${escapeHTML(f.id)}', false, '${isReturnLeg ? "return" : "outbound"}')" class="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow transition">${isReturnLeg ? "Select Return Flight" : "Select Outbound Flight"}</button>`
          : `<button disabled class="px-5 py-3 rounded-xl bg-slate-200 text-slate-500 font-bold text-sm cursor-not-allowed">Sold out</button>`}
      </div>
    </div>
  `;
  }).join("");
}

function renderVistaMareCards() {
  const nights = parseInt(document.getElementById("vmNightsSelect")?.value || "3", 10);
  const grid = document.getElementById("vistaMareGrid");
  grid.innerHTML = VISTA_MARE_UNITS.map(u => `
    <div class="bg-white text-slate-900 rounded-2xl overflow-hidden shadow-lg flex flex-col justify-between">
      <div>
        <div class="h-40 relative bg-slate-200">
          <img src="${escapeHTML(u.img)}" alt="${escapeHTML(u.name)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=FALLBACK_RESORT_IMG;" class="w-full h-full object-cover" />
          <span class="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-sky-900/90 text-sky-200 text-[10px] font-bold">
            ${escapeHTML(u.capacity)}
          </span>
        </div>
        <div class="p-4">
          <h3 class="font-extrabold text-base text-slate-900">${escapeHTML(u.name)}</h3>
          <p class="text-xs text-slate-600 mt-1 leading-relaxed">${escapeHTML(u.desc)}</p>
          <div class="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <span class="text-xs font-extrabold text-sky-700">${escapeHTML(u.priceNote)}</span>
            <span class="text-[11px] font-semibold text-slate-500">${nights} nights stay</span>
          </div>
        </div>
      </div>
      <div class="px-4 pb-4 space-y-2">
        <button type="button" onclick="reserveVistaMareWithLCA('${escapeHTML(u.id)}')" class="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs transition">
          Request with LCA Flight
        </button>
        <a href="https://vistamarecyprus.com/" target="_blank" rel="noopener noreferrer" class="block w-full text-center py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] transition">
          Check Live Rates on Website ↗
        </a>
      </div>
    </div>
  `).join("");
}

function reserveVistaMareWithLCA(unitId) {
  const nights = parseInt(document.getElementById("vmNightsSelect")?.value || "3", 10);
  state.selectedVistaMare = { unitId, nights, transfer: true };

  // Ensure an LCA flight is selected or pre-filtered
  document.getElementById("searchFrom").value = "TLV";
  document.getElementById("searchTo").value = "LCA";
  onRouteChange();

  const selectedDate = document.getElementById("searchDepart").value;
  const lcaFlight = state.flights.find(f =>
    f.to.toUpperCase() === "LCA" && flightOperatesOnDate(f, selectedDate)
  );
  if (lcaFlight) {
    selectFlightForBooking(lcaFlight.id, true);
  } else {
    setFlowStep(1);
    renderFlightResults();
    document.getElementById("bookingFlowSection").scrollIntoView({ behavior: "smooth" });
  }
}

function setFlowStep(step) {
  const titles = {
    1: "Available Flights & Filters",
    2: "Passenger Details & Vista Mare Stay",
    3: "Tranzilla Secure Payment",
    4: "Booking Confirmed & E-Ticket"
  };
  document.getElementById("flowTitle").textContent = titles[step];

  [1, 2, 3, 4].forEach(n => {
    document.getElementById("step" + n + "Pane").classList.toggle("hidden", n !== step);
    const badge = document.getElementById("stepBadge" + n);
    badge.className = n === step
      ? "px-3 py-1.5 rounded-full bg-blue-600 text-white"
      : (n < step ? "px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800" : "px-3 py-1.5 rounded-full bg-slate-100 text-slate-500");
  });
}

async function selectFlightForBooking(flightId, keepVistaSelection = false, legOverride = null) {
  const catalogueFlight = state.flights.find(f => f.id === flightId);
  if (!catalogueFlight) return;

  const isReturnLeg = legOverride ? legOverride === "return" : state.searchLeg === "return";
  const selectedDate = isReturnLeg
    ? document.getElementById("searchReturn").value
    : document.getElementById("searchDepart").value;
  if (!flightOperatesOnDate(catalogueFlight, selectedDate)) {
    alert("This flight does not operate on the selected date. Please search again.");
    return;
  }
  const inventory = getFlightInventory(catalogueFlight.id, selectedDate);
  if (!inventory || Number(inventory.seats_available) <= 0) {
    alert("No seats are available for this flight on the selected date.");
    return;
  }
  const selected = {
    ...catalogueFlight,
    departureDate: selectedDate,
    inventoryInstanceId: inventory.id,
    seatsAvailable: Number(inventory.seats_available || 0),
    seatsTotal: Number(inventory.cabin_capacity || 180)
  };

  if (isReturnLeg) {
    if (!state.selectedFlight) {
      alert("Please select the outbound flight first.");
      return;
    }
    if (selected.from !== state.selectedFlight.to || selected.to !== state.selectedFlight.from) {
      alert("The return flight must travel back to your original departure airport.");
      return;
    }
    state.selectedReturnFlight = selected;
  } else {
    state.selectedFlight = selected;
    state.selectedReturnFlight = null;
    state.selectedSeats = [];
    state.selectedReturnSeats = [];
    if (!keepVistaSelection) state.selectedVistaMare = null;

    if (state.tripType === "roundtrip") {
      state.searchLeg = "return";
      renderFlightResults();
      updateSearchLegNotice();
      document.getElementById("returnFlightsHeading")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
  }

  state.currentSeatLeg = "outbound";
  state.selectedSeats = [];
  if (state.tripType !== "roundtrip") state.selectedReturnSeats = [];
  buildPassengerForms();
  populateSeatPassengerOptions();
  updateSeatLegControl();
  await loadAndRenderSeatMap();
  populateStep2VistaSelect();
  renderOrderSummary("summaryStep2");
  setFlowStep(2);
  document.getElementById("bookingFlowSection").scrollIntoView({ behavior: "smooth" });
}
function getSeatEligiblePassengers() {
  const list = [];
  for (let i = 0; i < state.pax.adults; i++) list.push({ index: i, label: `Adult ${i + 1}` });
  for (let i = 0; i < state.pax.kids; i++) list.push({ index: state.pax.adults + i, label: `Child ${i + 1}` });
  return list;
}

function updateSeatLegControl() {
  const control = document.getElementById("seatLegSelect");
  if (!control) return;
  control.innerHTML = '<option value="outbound">Outbound flight</option>' +
    (state.selectedReturnFlight ? '<option value="return">Return flight</option>' : '');
  control.value = state.currentSeatLeg || "outbound";
}

async function switchSeatLeg(leg) {
  if (leg === "return" && !state.selectedReturnFlight) return;
  state.currentSeatLeg = leg === "return" ? "return" : "outbound";
  updateSeatLegControl();
  await loadAndRenderSeatMap();
}

function populateSeatPassengerOptions() {
  const select = document.getElementById("seatPassengerSelect");
  if (!select) return;
  select.innerHTML = getSeatEligiblePassengers().map(p =>
    `<option value="${p.index}">${escapeHTML(p.label)}</option>`
  ).join("");
}

async function loadAndRenderSeatMap() {
  const map = document.getElementById("seatMapContainer");
  const activeFlight = state.currentSeatLeg === "return" ? state.selectedReturnFlight : state.selectedFlight;
  if (!map || !activeFlight) return;
  map.innerHTML = '<p class="p-4 text-sm text-slate-500">Loading seat availability…</p>';
  const client = window.ktaSupabase;
  if (!client) {
    map.innerHTML = '<p class="p-4 text-sm text-rose-600">Seat selection is temporarily unavailable.</p>';
    return;
  }
  const { data, error } = await client.from("flight_seat_assignments")
    .select("seat_number,status,created_at")
    .eq("flight_instance_id", activeFlight.inventoryInstanceId);
  if (error) {
    console.error("Seat map load failed:", error);
    map.innerHTML = '<p class="p-4 text-sm text-rose-600">Could not load seat availability. Please try again.</p>';
    return;
  }
  const cutoff = Date.now() - 20 * 60 * 1000;
  const activeAssignments = (data || []).filter(x =>
    x.status === "sold" || new Date(x.created_at).getTime() > cutoff
  );
  const occupied = activeAssignments.map(x => x.seat_number);
  const reserved = activeAssignments.filter(x => x.status === "reserved").length;
  if (state.currentSeatLeg === "return") {
    state.occupiedReturnSeats = occupied;
    state.reservedReturnSeatCount = reserved;
  } else {
    state.occupiedSeats = occupied;
    state.reservedSeatCount = reserved;
  }
  renderSeatMap();
}

function renderSeatMap() {
  const map = document.getElementById("seatMapContainer");
  const count = document.getElementById("selectedSeatCount");
  const activeFlight = state.currentSeatLeg === "return" ? state.selectedReturnFlight : state.selectedFlight;
  if (!map || !activeFlight) return;

  const capacity = Math.max(6, Number(activeFlight.seatsTotal || 180));
  const rows = Math.ceil(capacity / 6);
  const activeSelections = state.currentSeatLeg === "return" ? state.selectedReturnSeats : state.selectedSeats;
  const activeOccupied = state.currentSeatLeg === "return" ? state.occupiedReturnSeats : state.occupiedSeats;
  const reservedCount = Number(state.currentSeatLeg === "return" ? state.reservedReturnSeatCount || 0 : state.reservedSeatCount || 0);
  const selected = new Map((activeSelections || []).map(x => [x.seatNumber, x.passengerIndex]));
  const currentPassenger = Number(document.getElementById("seatPassengerSelect")?.value || 0);
  const availableLimit = Math.max(0, Number(activeFlight.seatsAvailable || 0) - reservedCount);
  let availableSlotsUsed = 0;
  const selectableSeats = new Set();
  const rowHtml = [];

  for (let row = 1; row <= rows; row++) {
    const seats = ["A", "B", "C", "D", "E", "F"].map((letter, seatIndex) => {
      const seatOrdinal = (row - 1) * 6 + seatIndex + 1;
      if (seatOrdinal > capacity) return '<span class="h-11 w-11"></span>';

      const seat = row + letter;
      const passengerIndex = selected.get(seat);
      const isMine = passengerIndex !== undefined;
      const occupied = activeOccupied.includes(seat) && !isMine;
      const available = !occupied && (isMine || availableSlotsUsed < availableLimit);
      if (available) {
        selectableSeats.add(seat);
        availableSlotsUsed++;
      }
      const active = isMine && passengerIndex === currentPassenger;
      const cls = occupied || !available
        ? "bg-slate-300 text-slate-500 border-slate-300 cursor-not-allowed"
        : active
          ? "bg-blue-700 text-white border-blue-800 ring-2 ring-blue-300 shadow-md"
          : isMine
            ? "bg-sky-100 text-blue-800 border-sky-400"
            : "bg-white text-slate-700 border-slate-300 hover:bg-blue-50 hover:border-blue-500 hover:shadow-sm";
      return `<button type="button" ${(!available || occupied) ? "disabled" : ""} onclick="assignSeatToPassenger('${seat}')" class="h-11 w-11 sm:h-12 sm:w-12 rounded-xl border-2 text-xs font-extrabold transition ${cls}" aria-label="Seat ${seat}" title="Seat ${seat}">${seat}</button>`;
    });

    rowHtml.push(`
      <div class="grid grid-cols-[28px_repeat(3,minmax(0,1fr))_30px_repeat(3,minmax(0,1fr))] items-center justify-items-center gap-x-1.5 sm:gap-x-3 mb-2.5">
        <span class="w-7 text-center text-[11px] font-bold text-slate-400">${row}</span>
        ${seats[0]}${seats[1]}${seats[2]}
        <span class="flex h-8 w-7 items-center justify-center rounded-full bg-slate-100 text-[9px] font-bold text-slate-400">│</span>
        ${seats[3]}${seats[4]}${seats[5]}
      </div>`);
  }

  map.innerHTML = `
    <div class="mx-auto w-full max-w-3xl overflow-hidden rounded-[2.5rem] border-2 border-slate-300 bg-white shadow-sm">
      <div class="relative border-b border-slate-200 bg-gradient-to-b from-slate-100 to-white px-4 pb-5 pt-7 text-center">
        <div class="mx-auto mb-2 flex h-14 w-28 items-center justify-center rounded-t-[3.5rem] border-2 border-b-0 border-slate-300 bg-slate-50 text-[10px] font-extrabold uppercase tracking-[0.2em] text-slate-500">Cockpit</div>
        <div class="text-[10px] font-bold uppercase tracking-[0.25em] text-slate-400">Front of aircraft</div>
      </div>
      <div class="bg-slate-50 px-2 py-5 sm:px-5">
        <div class="mx-auto mb-4 flex max-w-xl items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          <span>Window</span><span>3 – 3 seating</span><span>Window</span>
        </div>
        <div class="mx-auto max-h-[680px] max-w-xl overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white px-2 py-5 shadow-inner sm:px-4" aria-label="Aircraft seat map">
          ${rowHtml.join("")}
        </div>
        <div class="mx-auto mt-4 flex max-w-xl items-center justify-center gap-3 text-[10px] font-semibold text-slate-400">
          <span class="h-1.5 w-8 rounded-full bg-slate-300"></span> Rear cabin
          <span class="h-1.5 w-8 rounded-full bg-slate-300"></span>
        </div>
      </div>
    </div>`;

  state.selectableSeatNumbers = Array.from(selectableSeats);
  const eligible = getSeatEligiblePassengers();
  const complete = eligible.filter(p => activeSelections.some(x => x.passengerIndex === p.index)).length;
  if (count) count.textContent = `${complete} / ${eligible.length} seats selected`;
}

function assignSeatToPassenger(seatNumber) {
  const passengerIndex = Number(document.getElementById("seatPassengerSelect")?.value || 0);
  const isReturn = state.currentSeatLeg === "return";
  const selected = isReturn ? state.selectedReturnSeats : state.selectedSeats;
  const occupied = isReturn ? state.occupiedReturnSeats : state.occupiedSeats;
  if (!state.selectableSeatNumbers?.includes(seatNumber) && !selected.some(x => x.seatNumber === seatNumber)) return;
  if (occupied.includes(seatNumber) && !selected.some(x => x.seatNumber === seatNumber)) return;
  const next = selected.filter(x => x.passengerIndex !== passengerIndex && x.seatNumber !== seatNumber);
  next.push({ passengerIndex, seatNumber });
  if (isReturn) state.selectedReturnSeats = next;
  else state.selectedSeats = next;
  renderSeatMap();
  renderOrderSummary("summaryStep2");
}

function populateStep2VistaSelect() {
  const sel = document.getElementById("step2VistaRoomSelect");
  sel.innerHTML = `<option value="">No hotel stay needed</option>` +
    VISTA_MARE_UNITS.map(u => `<option value="${escapeHTML(u.id)}">${escapeHTML(u.name)} (Rate on vistamarecyprus.com)</option>`).join("");

  if (state.selectedVistaMare) {
    sel.value = state.selectedVistaMare.unitId;
    document.getElementById("step2VistaNights").value = state.selectedVistaMare.nights;
    document.getElementById("step2VistaTransfer").checked = !!state.selectedVistaMare.transfer;
  } else {
    sel.value = "";
    document.getElementById("step2VistaTransfer").checked = false;
  }
}

function updateVistaAddonFromStep2() {
  const unitId = document.getElementById("step2VistaRoomSelect").value;
  const nights = Math.max(1, parseInt(document.getElementById("step2VistaNights").value || "3", 10));
  const transfer = document.getElementById("step2VistaTransfer").checked;
  if (!unitId) {
    state.selectedVistaMare = null;
  } else {
    state.selectedVistaMare = { unitId, nights, transfer };
  }
  renderOrderSummary("summaryStep2");
  renderOrderSummary("summaryStep3");
}

function buildPassengerForms() {
  const container = document.getElementById("passengerFormsContainer");
  const groups = [];
  for (let i = 1; i <= state.pax.adults; i++) groups.push({ label: `Adult ${i}`, type: "Adult" });
  for (let i = 1; i <= state.pax.kids; i++) groups.push({ label: `Child ${i}`, detail: "Age 2–11", type: "Child" });
  for (let i = 1; i <= state.pax.infants; i++) groups.push({ label: `Infant ${i}`, detail: "Under 2 • On lap", type: "Infant" });

  container.innerHTML = groups.map((g, idx) => `
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div class="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-5 py-4">
        <div class="flex min-w-0 items-center gap-3">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-sm font-extrabold text-white">${idx + 1}</span>
          <div class="min-w-0">
            <h4 class="font-extrabold text-slate-900">${escapeHTML(g.label)}</h4>
            <p class="text-[11px] text-slate-500">${escapeHTML(g.detail || "Passenger information")}</p>
          </div>
        </div>
        <span class="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-blue-700">Required</span>
      </div>
      <div class="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        <div>
          <label class="mb-1.5 block text-xs font-bold text-slate-700" for="paxFirst${idx}">First / Given name <span class="text-rose-600">*</span></label>
          <input id="paxFirst${idx}" type="text" required autocomplete="given-name" data-pax-idx="${idx}" data-pax-type="${escapeHTML(g.type)}" class="pax-first w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-100" placeholder="As shown on travel document" />
        </div>
        <div>
          <label class="mb-1.5 block text-xs font-bold text-slate-700" for="paxLast${idx}">Last / Family name <span class="text-rose-600">*</span></label>
          <input id="paxLast${idx}" type="text" required autocomplete="family-name" data-pax-idx="${idx}" data-pax-type="${escapeHTML(g.type)}" class="pax-last w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-100" placeholder="As shown on travel document" />
        </div>
        <div class="sm:col-span-2">
          <label class="mb-1.5 block text-xs font-bold text-slate-700" for="paxDoc${idx}">Passport / ID number <span class="text-rose-600">*</span></label>
          <input id="paxDoc${idx}" type="text" required autocomplete="off" autocapitalize="characters" spellcheck="false" class="pax-doc w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm uppercase transition focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-100" placeholder="Enter document number" />
          <p class="mt-1.5 text-[11px] text-slate-500">Please check the spelling and document number before continuing.</p>
        </div>
      </div>
    </section>
  `).join("");

  if (state.currentUser) {
    document.getElementById("contactEmail").value = state.currentUser.email || "";
    document.getElementById("contactPhone").value = state.currentUser.phone || "+972 ";
  }
}

function calculateTotalsUSD() {
  const f = state.selectedFlight;
  if (!f) return { baseUSD: 0, taxesUSD: 0, vistaUSD: 0, discountUSD: 0, totalUSD: 0 };
  const paxCount = state.pax.adults + state.pax.kids + Math.ceil(state.pax.infants * 0.2);
  const returnBaseUSD = state.selectedReturnFlight ? Number(state.selectedReturnFlight.priceUSD || 0) * Math.max(1, paxCount) : 0;
  const baseUSD = (Number(f.priceUSD || 0) * Math.max(1, paxCount)) + returnBaseUSD;
  const taxesUSD = Math.round(baseUSD * 0.14);

  let vistaUSD = 0;
  if (state.selectedVistaMare) {
    const unit = VISTA_MARE_UNITS.find(u => u.id === state.selectedVistaMare.unitId);
    if (unit) {
      vistaUSD += unit.rateUSD * state.selectedVistaMare.nights;
      if (state.selectedVistaMare.transfer) vistaUSD += 45;
    }
  }

  const subtotal = baseUSD + taxesUSD + vistaUSD;
  const discountUSD = Math.round(subtotal * state.discountRate);
  const totalUSD = Math.max(0, subtotal - discountUSD);
  return { baseUSD, taxesUSD, vistaUSD, discountUSD, totalUSD };
}

function renderOrderSummary(targetId) {
  const el = document.getElementById(targetId);
  const f = state.selectedFlight;
  if (!f || !el) return;

  const t = calculateTotalsUSD();
  const vistaUnit = state.selectedVistaMare
    ? VISTA_MARE_UNITS.find(u => u.id === state.selectedVistaMare.unitId)
    : null;
  const passengerCount = state.pax.adults + state.pax.kids + state.pax.infants;
  const passengerNames = Array.isArray(state.passengers) && state.passengers.length
    ? state.passengers.map((p, i) => `
        <div class="flex items-start justify-between gap-3 py-2 border-b border-slate-100 last:border-0">
          <div class="min-w-0">
            <div class="text-sm font-bold text-slate-800">${i + 1}. ${escapeHTML([p.firstName, p.lastName].filter(Boolean).join(" "))}</div>
            <div class="text-[11px] text-slate-500">${escapeHTML(p.type || "Passenger")}${state.selectedSeats?.find(s => s.passengerIndex === i) ? ` • Outbound seat ${escapeHTML(state.selectedSeats.find(s => s.passengerIndex === i).seatNumber)}` : ""}${state.selectedReturnSeats?.find(s => s.passengerIndex === i) ? ` • Return seat ${escapeHTML(state.selectedReturnSeats.find(s => s.passengerIndex === i).seatNumber)}` : ""}</div>
          </div>
          <div class="text-[11px] font-mono text-slate-500 break-all text-right">${escapeHTML(p.doc || "")}</div>
        </div>`).join("")
    : "";

  el.innerHTML = `
    <div class="space-y-4">
      <div class="flex items-center justify-between gap-3">
        <div>
          <p class="text-[10px] font-extrabold uppercase tracking-[.16em] text-blue-700">K.T.A • Booking</p>
          <h3 class="mt-1 text-lg font-extrabold tracking-tight text-slate-900">Reservation summary</h3>
        </div>
        <span class="rounded-full bg-blue-50 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-blue-700">Review</span>
      </div>

      <div class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div class="bg-gradient-to-r from-slate-900 to-slate-700 px-4 py-4 text-white">
          <div class="flex items-center justify-between gap-3">
            <div>
              <p class="text-[10px] font-bold uppercase tracking-widest text-slate-300">Flight itinerary</p>
              <p class="mt-1 text-xl font-extrabold tracking-wide">${escapeHTML(f.from)} <span class="text-blue-300">→</span> ${escapeHTML(f.to)}</p>
            </div>
            <div class="rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-right">
              <p class="text-[9px] uppercase tracking-wider text-slate-300">Flight</p>
              <p class="text-sm font-extrabold">${escapeHTML(f.flightNo)}</p>
            </div>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3 p-4">
          <div>
            <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Departure</p>
            <p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(f.depTime || "—")}</p>
            <p class="text-xs text-slate-500">${escapeHTML(f.from)}</p>
          </div>
          <div>
            <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Arrival</p>
            <p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(f.arrTime || "—")}</p>
            <p class="text-xs text-slate-500">${escapeHTML(f.to)}</p>
          </div>
          <div class="col-span-2 border-t border-slate-100 pt-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Travel date</p>
                <p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(formatFlightDate(f.departureDate))}</p>
              </div>
              <div class="text-right">
                <p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Airline • Cabin</p>
                <p class="mt-1 text-xs font-bold text-slate-700">${escapeHTML(f.airline)} • ${escapeHTML(f.cabin)}</p>
                <p class="text-[11px] text-slate-500">${escapeHTML(f.duration || "")}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      ${state.selectedReturnFlight ? `
        <div class="overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-sm">
          <div class="bg-gradient-to-r from-blue-950 to-sky-800 px-4 py-4 text-white">
            <p class="text-[10px] font-bold uppercase tracking-widest text-sky-200">Return flight</p>
            <p class="mt-1 text-xl font-extrabold">${escapeHTML(state.selectedReturnFlight.from)} <span class="text-sky-200">→</span> ${escapeHTML(state.selectedReturnFlight.to)}</p>
            <p class="mt-1 text-xs text-sky-100">${escapeHTML(state.selectedReturnFlight.flightNo)} · ${escapeHTML(formatFlightDate(state.selectedReturnFlight.departureDate))}</p>
          </div>
          <div class="grid grid-cols-2 gap-3 p-4 text-sm">
            <div><p class="text-[10px] font-bold uppercase text-slate-400">Departure</p><strong>${escapeHTML(state.selectedReturnFlight.depTime || "—")}</strong></div>
            <div><p class="text-[10px] font-bold uppercase text-slate-400">Arrival</p><strong>${escapeHTML(state.selectedReturnFlight.arrTime || "—")}</strong></div>
            <div class="col-span-2 border-t border-slate-100 pt-3"><p class="text-[10px] font-bold uppercase text-slate-400">Airline · Cabin</p><strong>${escapeHTML(state.selectedReturnFlight.airline)} · ${escapeHTML(state.selectedReturnFlight.cabin)}</strong></div>
          </div>
        </div>` : ""}

      <div class="rounded-2xl border border-slate-200 bg-white p-4">
        <div class="flex items-center justify-between">
          <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-800">Passengers</h4>
          <span class="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">${passengerCount} total</span>
        </div>
        <div class="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-600">
          <span class="rounded-lg bg-slate-50 px-2.5 py-1.5">${state.pax.adults} Adult(s)</span>
          <span class="rounded-lg bg-slate-50 px-2.5 py-1.5">${state.pax.kids} Child(ren)</span>
          <span class="rounded-lg bg-slate-50 px-2.5 py-1.5">${state.pax.infants} Infant(s)</span>
        </div>
        ${passengerNames ? `<div class="mt-3 border-t border-slate-100 pt-2">${passengerNames}</div>` : ""}
      </div>

      <div class="rounded-2xl border border-slate-200 bg-white p-4">
        <h4 class="text-xs font-extrabold uppercase tracking-wider text-slate-800">Price breakdown</h4>
        <div class="mt-3 space-y-3 text-xs">
          <div class="flex items-start justify-between gap-3">
            <span class="text-slate-600">Flight fare</span>
            <span class="font-bold text-slate-900">${formatMoney(t.baseUSD)}</span>
          </div>
          <div class="flex items-start justify-between gap-3">
            <span class="text-slate-600">Airport taxes & carrier fees</span>
            <span class="font-bold text-slate-900">${formatMoney(t.taxesUSD)}</span>
          </div>
          ${vistaUnit ? `
            <div class="rounded-xl bg-teal-50 p-3 text-teal-900">
              <div class="font-extrabold">Vista Mare • ${escapeHTML(vistaUnit.name)}</div>
              <div class="mt-1 flex justify-between gap-3">
                <span>${state.selectedVistaMare.nights} night(s)${state.selectedVistaMare.transfer ? " + LCA transfer" : ""}</span>
                <span class="font-bold">${t.vistaUSD > 0 ? formatMoney(t.vistaUSD) : "Hotel Rate Direct"}</span>
              </div>
            </div>` : ""}
          ${t.discountUSD > 0 ? `
            <div class="flex items-center justify-between gap-3 font-bold text-emerald-700">
              <span>Promotion discount</span><span>−${formatMoney(t.discountUSD)}</span>
            </div>` : ""}
        </div>
        <div class="mt-4 border-t border-dashed border-slate-200 pt-4">
          <div class="flex items-end justify-between gap-3">
            <div>
              <p class="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Total amount</p>
              <p class="mt-1 text-[10px] text-slate-400">All prices in USD</p>
            </div>
            <p class="text-2xl font-black tracking-tight text-blue-700">${formatMoney(t.totalUSD)}</p>
          </div>
        </div>
      </div>

      ${state.lastSavedRef && targetId === "summaryStep3" ? `
        <div class="rounded-xl border border-blue-100 bg-blue-50 px-3 py-3">
          <p class="text-[10px] font-bold uppercase tracking-wider text-blue-700">Reservation reference</p>
          <p class="mt-1 font-mono text-sm font-extrabold tracking-wider text-slate-900">${escapeHTML(state.lastSavedRef)}</p>
        </div>` : ""}
      <p class="text-[10px] leading-5 text-slate-500">Please check the travel date, passenger details and total amount before continuing.</p>
    </div>
  `;
}

async function goToPaymentStep(e) {
  e.preventDefault();
  const firsts = document.querySelectorAll(".pax-first");
  const lasts = document.querySelectorAll(".pax-last");
  const docs = document.querySelectorAll(".pax-doc");
  state.passengers = [];
  for (let i = 0; i < firsts.length; i++) {
    state.passengers.push({
      firstName: firsts[i].value.trim(),
      lastName: lasts[i].value.trim(),
      doc: docs[i].value.trim().toUpperCase(),
      type: firsts[i].dataset.paxType
    });
  }
  state.contact = {
    email: document.getElementById("contactEmail").value.trim(),
    phone: document.getElementById("contactPhone").value.trim()
  };
  const { data: sessionData } = window.ktaSupabase
    ? await window.ktaSupabase.auth.getSession()
    : { data: null };
  if (!sessionData || !sessionData.session) {
    openAuthModal("login");
    showAuthError("Please log in or create an account to submit your reservation request.");
    return;
  }

  const eligiblePassengers = state.passengers.map((p, index) => ({ p, index })).filter(x => x.p.type !== "Infant");
  if (eligiblePassengers.some(x => !state.selectedSeats.some(s => s.passengerIndex === x.index))) {
    state.currentSeatLeg = "outbound";
    updateSeatLegControl();
    await loadAndRenderSeatMap();
    alert("Please select a seat for every adult and child passenger on the outbound flight.");
    return;
  }
  if (state.selectedReturnFlight && eligiblePassengers.some(x => !state.selectedReturnSeats.some(s => s.passengerIndex === x.index))) {
    state.currentSeatLeg = "return";
    updateSeatLegControl();
    await loadAndRenderSeatMap();
    alert("Please select a seat for every adult and child passenger on the return flight.");
    return;
  }
  const requestKey = JSON.stringify([
    state.selectedFlight && state.selectedFlight.id,
    state.selectedReturnFlight && state.selectedReturnFlight.id,
    state.passengers, state.contact, state.selectedVistaMare,
    state.selectedSeats, state.selectedReturnSeats,
    document.getElementById("searchDepart").value,
    document.getElementById("searchReturn").value,
    calculateTotalsUSD().totalUSD
  ]);
  const notice = document.getElementById("reservationNotice");
  if (state.lastSavedRequestKey !== requestKey) {
    try {
      state.lastBookingId = await saveBookingRequest(state.selectedSeats, state.selectedReturnSeats);
      state.lastSavedRef = state.lastBookingId.slice(0, 8).toUpperCase();
      state.lastSavedRequestKey = requestKey;
      // Notify K.T.A staff by e-mail (best effort, never blocks the customer).
      window.ktaSupabase.functions.invoke("booking-email", { body: { type: "request", bookingId: state.lastBookingId } })
        .catch(err => console.warn("Staff e-mail not sent:", err));
    } catch (err) {
      alert("We could not save your reservation request: " + err.message);
      return;
    }
  }
  if (notice) {
    notice.textContent = `Reservation request received. Reference: ${state.lastSavedRef}. You can pay now below, or K.T.A will contact you at ${state.contact.email}.`;
    notice.classList.remove("hidden");
  }
  renderOrderSummary("summaryStep3");
  setFlowStep(3);
  document.getElementById("bookingFlowSection").scrollIntoView({ behavior: "smooth" });
}

function applyPromoCode() {
  const code = document.getElementById("promoCodeInput").value.trim().toUpperCase();
  const msg = document.getElementById("promoStatusMsg");
  if (code === "KTA10") {
    state.discountRate = 0.10;
    msg.className = "text-xs font-bold text-emerald-700";
    msg.textContent = "Promo code KTA10 applied: 10% discount deducted.";
  } else {
    state.discountRate = 0;
    msg.className = "text-xs font-bold text-rose-600";
    msg.textContent = "Invalid promo code. Try KTA10.";
  }
  renderOrderSummary("summaryStep3");
}

// Luhn check for card number validation before Tranzilla dispatch
async function lookupPNRDirectly(pnr, lastName) {
  switchSearchTab("find");
  document.getElementById("pnrInput").value = pnr;
  document.getElementById("pnrLastNameInput").value = lastName;
  document.getElementById("findReservationBox").scrollIntoView({ behavior: "smooth" });
  await handleFindReservation({ preventDefault() {} });
}

async function handleFindReservation(e) {
  e.preventDefault();
  const pnr = document.getElementById("pnrInput").value.trim().toUpperCase();
  const lastName = document.getElementById("pnrLastNameInput").value.trim().toLowerCase();
  const box = document.getElementById("pnrResultBox");
  if (!box) return;
  box.classList.remove("hidden");

  const client = window.ktaSupabase;
  if (!client) {
    box.innerHTML = '<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">Reservation service is temporarily unavailable. Please try again later.</div>';
    return;
  }
  box.innerHTML = '<div class="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">Securely checking your reservation…</div>';

  try {
    const { data: authData, error: authError } = await client.auth.getUser();
    const user = authData && authData.user;
    if (authError || !user) {
      box.innerHTML = '<div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">Please log in to the account used to make this booking. You can then securely view your own reservations.</div>';
      return;
    }

    // RLS plus this user_id filter ensure the lookup only reads the signed-in customer's bookings.
    const { data, error } = await client
      .from("bookings")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) throw error;

    const ownBookings = (data || []).map(bookingFromRow);
    renderPNRResult(pnr, lastName, ownBookings);
  } catch (error) {
    console.error("Secure reservation lookup failed:", error);
    box.innerHTML = '<div class="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">We could not retrieve your reservations. Please try again later.</div>';
  }
}

function renderPNRResult(pnr, lastName, customerBookings = []) {
  const box = document.getElementById("pnrResultBox");
  if (!box) return;
  box.classList.remove("hidden");

  const normalizedLastName = String(lastName || "").trim().toLowerCase();
  const found = customerBookings.find(b => {
    const bookingReference = String(b.rawPnr || b.pnr || "").toUpperCase();
    const shortRequestReference = String(b.id || "").slice(0, 8).toUpperCase();
    const referenceMatches = bookingReference === pnr || shortRequestReference === pnr;
    const surnameMatches = Array.isArray(b.passengers) &&
      b.passengers.some(p => String(p.lastName || "").trim().toLowerCase() === normalizedLastName);
    return referenceMatches && surnameMatches;
  });

  if (!found) {
    box.innerHTML = `
      <div class="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
        <div class="flex items-start gap-3">
          <span class="text-xl" aria-hidden="true">!</span>
          <div>
            <h3 class="text-sm font-extrabold">Booking not found</h3>
            <p class="mt-1 text-xs leading-5">We could not find a booking matching this reference and passenger surname. Please check the details and try again.</p>
          </div>
        </div>
      </div>`;
    return;
  }

  const status = String(found.status || "pending").toLowerCase();
  const statusConfig = {
    confirmed: { label: "Booking confirmed", tone: "emerald", message: "Your booking has been confirmed by K.T.A. Check the ticket information below." },
    pending: { label: "Awaiting confirmation", tone: "amber", message: "We have received your reservation request. Payment and booking details must be verified by K.T.A before a ticket can be issued." },
    cancelled: { label: "Booking cancelled", tone: "slate", message: "This booking is cancelled. Please contact K.T.A if you need assistance." },
    refunded: { label: "Booking refunded", tone: "slate", message: "This booking is marked as refunded. Please contact K.T.A if you have questions." }
  };
  const config = statusConfig[status] || statusConfig.pending;
  const confirmed = status === "confirmed";
  const tone = config.tone;
  const passengerCounts = found.passengers.reduce((counts, passenger) => {
    const type = String(passenger.type || "").toLowerCase();
    if (type.includes("infant") || type.includes("baby")) counts.infants += 1;
    else if (type.includes("child") || type.includes("kid")) counts.children += 1;
    else counts.adults += 1;
    return counts;
  }, { adults: 0, children: 0, infants: 0 });
  const passengerCountSummary = [
    passengerCounts.adults ? `${passengerCounts.adults} Adult${passengerCounts.adults === 1 ? "" : "s"}` : "",
    passengerCounts.children ? `${passengerCounts.children} Child${passengerCounts.children === 1 ? "" : "ren"}` : "",
    passengerCounts.infants ? `${passengerCounts.infants} Infant${passengerCounts.infants === 1 ? "" : "s"}` : ""
  ].filter(Boolean);
  const passengerNames = found.passengers
    .map(p => `${escapeHTML(String(p.firstName || "").toUpperCase())} ${escapeHTML(String(p.lastName || "").toUpperCase())}`.trim())
    .join(" • ");
  const ticketNumber = String(found.ticketNo || "").trim();
  const flight = found.flight || {};
  const departDate = found.departDate ? formatFlightDate(found.departDate) : "Not available";
  const total = Number(found.totalUSD || 0);

  if (!confirmed) {
    box.innerHTML = `
      <section class="overflow-hidden rounded-2xl border border-${tone}-200 bg-white shadow-sm">
        <div class="border-b border-${tone}-100 bg-${tone}-50 px-5 py-4">
          <div class="flex items-center gap-3">
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-white text-lg font-black text-${tone}-700" aria-hidden="true">${status === "pending" ? "…" : "i"}</span>
            <div>
              <p class="text-[10px] font-extrabold uppercase tracking-widest text-${tone}-700">K.T.A booking status</p>
              <h3 class="mt-0.5 text-lg font-extrabold text-slate-900">${config.label}</h3>
            </div>
          </div>
        </div>
        <div class="space-y-4 p-5">
          <p class="text-sm leading-6 text-slate-700">${config.message}</p>
          <div class="flex flex-wrap gap-2">
            <span class="rounded-full bg-slate-100 px-3 py-1.5 text-[11px] font-bold text-slate-700">${found.passengers.length} passenger(s)</span>
            ${passengerCountSummary.map(item => `<span class="rounded-full bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-800">${escapeHTML(item)}</span>`).join("")}
          </div>
          <div class="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Booking reference</p><p class="mt-1 font-mono text-base font-extrabold text-slate-900">${escapeHTML(found.pnr || pnr)}</p></div>
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Flight</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(flight.flightNo || "—")}</p></div>
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Route</p><p class="mt-1 text-sm font-bold text-slate-800">${escapeHTML(flight.from || "—")} → ${escapeHTML(flight.to || "—")}</p></div>
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Travel date</p><p class="mt-1 text-sm font-bold text-slate-800">${escapeHTML(departDate)}</p></div>
            ${found.returnFlight ? `
              <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Return flight</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(found.returnFlight.flightNo || "—")}</p></div>
              <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Return route</p><p class="mt-1 text-sm font-bold text-slate-800">${escapeHTML(found.returnFlight.from || "—")} → ${escapeHTML(found.returnFlight.to || "—")}</p></div>
              <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Return date</p><p class="mt-1 text-sm font-bold text-slate-800">${escapeHTML(formatFlightDate(found.returnDate))}</p></div>` : ""}
            <div class="sm:col-span-2"><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Passenger(s)</p><p class="mt-1 text-sm font-bold text-slate-800">${passengerNames || "—"}</p></div>
          </div>
          <p class="text-xs leading-5 text-slate-500">This reference is not an airline ticket or boarding pass. You will receive ticket details after the booking is verified and confirmed.</p>
        </div>
      </section>`;
    return;
  }

  box.innerHTML = `
    <section id="ticketConfirmationBox" class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
      <div class="bg-gradient-to-r from-slate-950 via-blue-950 to-sky-800 px-5 py-5 text-white sm:px-7">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <img src="assets/images/logo.png" alt="K.T.A" class="h-9 w-auto max-w-28 rounded-lg bg-white/10 p-1.5 object-contain" />
            <div>
              <p class="text-[10px] font-extrabold uppercase tracking-[.18em] text-sky-200">K.T.A • Travel document</p>
              <h3 class="mt-1 text-lg font-extrabold sm:text-xl">Booking confirmation</h3>
            </div>
          </div>
          <span class="rounded-full border border-emerald-300/30 bg-emerald-400/15 px-3 py-1.5 text-[11px] font-extrabold text-emerald-200">✓ Confirmed by K.T.A</span>
        </div>
      </div>

      <div class="p-5 sm:p-7">
        <div class="flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-slate-200 pb-5">
          <div>
            <p class="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Booking reference</p>
            <p class="mt-1 font-mono text-2xl font-black tracking-widest text-blue-800">${escapeHTML(found.rawPnr || found.pnr)}</p>
          </div>
          <div class="text-left sm:text-right">
            <p class="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">E-ticket number</p>
            <p class="mt-1 font-mono text-sm font-extrabold text-slate-900">${ticketNumber ? escapeHTML(ticketNumber) : "Not issued / not provided"}</p>
          </div>
        </div>

        <div class="py-6">
          <div class="flight-route flight-route--confirmation" aria-label="Confirmed flight route">
            <div class="flight-route__point">
              <span class="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">From</span>
              <span class="flight-route__airport flight-route__airport--large">${escapeHTML(flight.from || "—")}</span>
              <span class="flight-route__time">${escapeHTML(flight.depTime || "Time pending")}</span>
            </div>
            <div class="flight-route__track">
              <span class="flight-route__duration">${escapeHTML(flight.duration || "Flight route")}</span>
              <span class="flight-route__line" aria-hidden="true"></span>
              <span class="flight-route__plane" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="currentColor" focusable="false" aria-hidden="true">
                  <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5L21 16Z"/>
                </svg>
              </span>
            </div>
            <div class="flight-route__point flight-route__point--arrival">
              <span class="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">To</span>
              <span class="flight-route__airport flight-route__airport--large">${escapeHTML(flight.to || "—")}</span>
              <span class="flight-route__time">${escapeHTML(flight.arrTime || "Time pending")}</span>
            </div>
          </div>
          <div class="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-4">
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Travel date</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(departDate)}</p></div>
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Flight number</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(flight.flightNo || "—")}</p></div>
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Airline</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(flight.airline || "—")}</p></div>
            <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cabin</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(flight.cabin || "—")}</p></div>
          </div>
        </div>

        ${found.returnFlight ? `
          <div class="border-t border-slate-200 py-6">
            <p class="mb-4 text-[10px] font-extrabold uppercase tracking-widest text-sky-700">Return flight</p>
            <div class="flight-route flight-route--confirmation" aria-label="Confirmed return flight route">
              <div class="flight-route__point">
                <span class="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">From</span>
                <span class="flight-route__airport flight-route__airport--large">${escapeHTML(found.returnFlight.from || "—")}</span>
                <span class="flight-route__time">${escapeHTML(found.returnFlight.depTime || "Time pending")}</span>
              </div>
              <div class="flight-route__track">
                <span class="flight-route__duration">${escapeHTML(found.returnFlight.duration || "Return journey")}</span>
                <span class="flight-route__line" aria-hidden="true"></span>
              </div>
              <div class="flight-route__point flight-route__point--arrival">
                <span class="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">To</span>
                <span class="flight-route__airport flight-route__airport--large">${escapeHTML(found.returnFlight.to || "—")}</span>
                <span class="flight-route__time">${escapeHTML(found.returnFlight.arrTime || "Time pending")}</span>
              </div>
            </div>
            <div class="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-sky-50 p-4 sm:grid-cols-4">
              <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Travel date</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(formatFlightDate(found.returnDate))}</p></div>
              <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Flight number</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(found.returnFlight.flightNo || "—")}</p></div>
              <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Airline</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(found.returnFlight.airline || "—")}</p></div>
              <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cabin</p><p class="mt-1 text-sm font-extrabold text-slate-900">${escapeHTML(found.returnFlight.cabin || "—")}</p></div>
            </div>
          </div>` : ""}

        <div class="border-t border-slate-200 pt-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h4 class="text-xs font-extrabold uppercase tracking-widest text-slate-800">Passenger details</h4>
            <span class="text-[11px] font-semibold text-slate-500">${found.passengers.length} passenger(s)</span>
          </div>
          <div class="mt-3 flex flex-wrap gap-2">
            ${passengerCountSummary.map(item => `<span class="rounded-full bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-800">${escapeHTML(item)}</span>`).join("")}
          </div>
          <div class="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-100 px-3">
            ${found.passengers.map((p, i) => `
              <div class="flex flex-wrap items-center justify-between gap-2 py-3">
                <div class="min-w-0"><p class="text-sm font-extrabold text-slate-900">${i + 1}. ${escapeHTML([p.firstName, p.lastName].filter(Boolean).join(" "))}</p><p class="mt-0.5 text-[11px] font-semibold text-slate-500">${escapeHTML(p.type || "Passenger")}</p></div>
                <p class="font-mono text-xs text-slate-600">${escapeHTML(p.doc || "")}</p>
              </div>`).join("")}
          </div>
        </div>

        <div class="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
          <div><p class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Booking total</p><p class="mt-1 text-xl font-black text-slate-900">${formatMoney(total)}</p></div>
          <button type="button" onclick="printBookingConfirmation()" class="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-slate-800">Print / Save PDF</button>
        </div>
        ${ticketNumber ? "" : `<div class="booking-ticket-warning mt-4 rounded-xl p-4 text-sm leading-6" role="note"><strong class="block text-sm font-extrabold">E-ticket information</strong><span class="mt-1 block">K.T.A has confirmed this booking, but an airline e-ticket number has not been recorded yet. Please contact our team for ticket issuance details.</span></div>`}
        <p class="mt-4 text-[10px] leading-5 text-slate-500">Please verify that passenger names match the travel documents exactly. This confirmation does not include a seat assignment or boarding barcode.</p>
      </div>
    </section>`;
}


function downloadCurrentHTMLFile() {
  const blob = new Blob([document.documentElement.outerHTML], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "index.html";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}


// ---------- Tranzila hosted payment (server computes the amount) ----------
function showPaymentMessage(text, kind) {
  const box = document.getElementById("paymentStatusMsg");
  if (!box) return;
  box.textContent = text;
  box.className = "rounded-xl p-3 text-sm font-semibold " + (kind === "error"
    ? "bg-rose-50 border border-rose-200 text-rose-800"
    : kind === "success" ? "bg-emerald-50 border border-emerald-200 text-emerald-900"
    : "bg-slate-50 border border-slate-200 text-slate-700");
}

async function startTranzilaPayment() {
  if (!state.lastBookingId) {
    showPaymentMessage("Please go back and submit your passenger details first.", "error");
    return;
  }
  const btn = document.getElementById("livePayBtn");
  btn.disabled = true;
  showPaymentMessage("Preparing secure payment…", "info");
  try {
    const { data, error } = await window.ktaSupabase.functions.invoke("tranzila-checkout", {
      body: {
        bookingId: state.lastBookingId,
        currency: document.getElementById("payCurrency").value,
        promo: state.discountRate > 0 ? "KTA10" : ""
      }
    });
    if (error || !data || !data.iframeUrl) {
      let msg = "Payment could not be started. Please try again or contact K.T.A.";
      try { const body = await error.context.json(); if (body && body.error) msg = body.error; } catch (_) {}
      throw new Error(msg);
    }
    const box = document.getElementById("tranzilaFrameBox");
    box.innerHTML = "";
    const frame = document.createElement("iframe");
    frame.src = data.iframeUrl;
    frame.title = "Secure card payment";
    frame.setAttribute("allow", "payment");
    frame.className = "w-full rounded-xl border border-slate-200";
    frame.style.height = "620px";
    box.appendChild(frame);
    state.paymentFrame = frame;
    showPaymentMessage(`Amount to pay: ${data.sum} ${data.currency}. Enter your card details below.`, "info");
  } catch (err) {
    showPaymentMessage(err.message, "error");
  } finally {
    btn.disabled = false;
  }
}

window.addEventListener("message", (e) => {
  if (e.origin !== location.origin || !e.data || e.data.type !== "kta-payment") return;
  if (!state.paymentFrame || e.source !== state.paymentFrame.contentWindow) return;
  document.getElementById("tranzilaFrameBox").innerHTML = "";
  if (e.data.status === "success") {
    showPaymentMessage("Payment submitted. K.T.A will verify it and email your PNR and e-ticket. Keep your reference: " + state.lastSavedRef + ".", "success");
    document.getElementById("livePayBtn").classList.add("hidden");
  } else {
    showPaymentMessage("Payment was not completed. You have not been charged. You can try again.", "error");
  }
});


// Print the confirmation in an isolated document so the website cannot add blank pages.
function printBookingConfirmation() {
  const confirmation = document.getElementById("ticketConfirmationBox");
  if (!confirmation) {
    window.print();
    return;
  }

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.position = "fixed";
  frame.style.width = "1200px";
  frame.style.height = "1000px";
  frame.style.left = "-20000px";
  frame.style.top = "0";
  frame.style.border = "0";
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  const stylesheetLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
    .map(link => '<link rel="stylesheet" href="' + escapeHTML(link.href) + '">')
    .join("");
  // Tailwind CDN injects its generated CSS into style elements rather than
  // a stylesheet link. Copy those generated rules into the isolated print document.
  const generatedStyles = Array.from(document.querySelectorAll("style"))
    .map(style => style.outerHTML)
    .join("");
  const confirmationHTML = confirmation.outerHTML.replace(
    'onclick="printBookingConfirmation()"',
    'style="display:none"'
  );

  let printed = false;
  const startPrint = () => {
    if (printed) return;
    printed = true;
    frame.contentWindow.addEventListener("afterprint", () => {
      setTimeout(() => frame.remove(), 500);
    }, { once: true });
    frame.contentWindow.focus();
    frame.contentWindow.print();
  };

  doc.open();
  doc.write(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base href="${escapeHTML(window.location.href)}">
${stylesheetLinks}
<script src="https://cdn.tailwindcss.com"></script>
${generatedStyles}
<style>
  @page { size: A4 landscape; margin: 8mm; }
  html, body { margin:0!important; padding:0!important; width:100%!important; min-height:0!important; height:auto!important; background:#fff!important; }
  body { font-family:'Plus Jakarta Sans',Arial,sans-serif; }
  #ticketConfirmationBox {
    display:block!important; position:static!important; width:100%!important;
    max-width:none!important; max-height:185mm!important; margin:0!important;
    overflow:hidden!important; box-shadow:none!important; zoom:.86;
    break-inside:avoid!important; page-break-inside:avoid!important;
    -webkit-print-color-adjust:exact!important; print-color-adjust:exact!important;
  }
  #ticketConfirmationBox > div:first-child { padding:16px 28px!important; }
  #ticketConfirmationBox > div:nth-child(2) { padding:18px 28px!important; }
  #ticketConfirmationBox .py-6 { padding-top:14px!important; padding-bottom:14px!important; }
  #ticketConfirmationBox .mt-5 { margin-top:12px!important; }
  #ticketConfirmationBox .pb-5, #ticketConfirmationBox .pt-5 { padding-top:10px!important; padding-bottom:10px!important; }
  #ticketConfirmationBox .gap-5 { gap:14px!important; }
  #ticketConfirmationBox .p-4 { padding:12px!important; }
  #ticketConfirmationBox img { max-width:7rem!important; max-height:2.4rem!important; }
  #ticketConfirmationBox section, #ticketConfirmationBox .rounded-xl, #ticketConfirmationBox .rounded-2xl {
    break-inside:avoid!important; page-break-inside:avoid!important;
  }
</style>
</head>
<body>${confirmationHTML}
<script>
  window.addEventListener("load", function () {
    setTimeout(function () {
      if (window.__ktaPrintReady) return;
      window.__ktaPrintReady = true;
      window.focus();
      window.print();
    }, 900);
  });
</script>
</body>
</html>`);
  doc.close();
  // Fallback for browsers where iframe load fires before the written document settles.
  frame.onload = () => setTimeout(startPrint, 1200);
}