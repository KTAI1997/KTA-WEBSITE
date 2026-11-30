// Destination cards and informational content

function renderDestinations() {
  const grid = document.getElementById("destinationsGrid");
  if (!grid) return;

  grid.innerHTML = DESTINATIONS.map(destination => `
    <article class="destination-card group bg-white rounded-3xl overflow-hidden border border-slate-200/80 flex flex-col">
      <div class="destination-card__image relative overflow-hidden">
        <img src="${escapeHTML(destination.img)}" alt="${escapeHTML(destination.name)}" loading="lazy" onerror="this.onerror=null;this.src=FALLBACK_DEST_IMG;" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
        <div class="destination-card__image-shade absolute inset-0"></div>
        <span class="absolute top-4 left-4 px-3 py-1.5 rounded-full bg-white/95 text-slate-800 text-[10px] font-extrabold uppercase tracking-wider">
          ${escapeHTML(destination.title)}
        </span>
        <div class="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-3 text-white">
          <div>
            <div class="text-[10px] font-bold uppercase tracking-[.18em] text-white/75 mb-1">Explore this destination</div>
            <h3 class="text-2xl font-extrabold tracking-tight drop-shadow-lg">${escapeHTML(destination.name)}</h3>
          </div>
          <span class="shrink-0 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md px-3 py-2 text-[10px] font-extrabold shadow-lg">
            ${escapeHTML(destination.code)}
          </span>
        </div>
      </div>
      <div class="destination-card__body p-5 sm:p-6 flex flex-col flex-1">
        <p class="text-sm text-slate-600 leading-relaxed flex-1">${escapeHTML(destination.desc)}</p>
        <div class="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
          <div>
            <div class="text-[10px] font-bold uppercase tracking-wider text-slate-400">Fares from</div>
            <div class="text-xl font-extrabold text-slate-900 tracking-tight">${formatMoney(destination.fromPriceUSD)}</div>
            <div class="text-[10px] text-slate-400">per person</div>
          </div>
          <button type="button" onclick="quickSelectDestination('${escapeHTML(destination.code)}')" class="destination-card__button inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0b1936] hover:bg-blue-700 text-white font-extrabold text-xs shadow-md">
            View Flight Options
            <span aria-hidden="true" class="text-base leading-none">→</span>
          </button>
        </div>
      </div>
    </article>
  `).join("");
}

function openInfoModal(key) {
  const infoMap = {
    about: {
      title: "About K.T.A International",
      body: "K.T.A International connects travellers and industry partners with flight options, charter coordination, and travel services linking Tel Aviv with destinations across Greece and Cyprus. Our focus is clear information, responsive assistance, and a straightforward travel-planning experience."
    },
    operators: {
      title: "Services for Tour Operators",
      body: "K.T.A supports travel professionals with group travel enquiries, charter coordination, passenger documentation and capacity requests. Contact our team to discuss your programme, operational requirements and available options."
    },
    carriers: {
      title: "Airline & Carrier Partnerships",
      body: "K.T.A coordinates with aviation partners on scheduled and charter travel opportunities. Routes, schedules, aircraft capacity and operating arrangements remain subject to confirmation by the relevant operating carrier."
    },
    connect: {
      title: "Contact K.T.A International",
      body: "For booking assistance, travel enquiries and partner requests, contact our team by phone at +972 3 510 05 99 or by email at service@ktair.net. Please include your booking reference when enquiring about an existing reservation."
    },
    terms: {
      title: "Booking Terms & Conditions",
      body: "Last updated: 30 November 2026\n\n1. Who we are\nThese terms apply to bookings made through ktair.net with K.T.A International (\\\"K.T.A\\\", \\\"we\\\"). Contact: service@ktair.net, +972 3 510 05 99.\n\n2. How booking works\nChoosing a flight and submitting passenger details creates a reservation request. A booking is confirmed only when K.T.A has verified your payment and sent you a booking reference (PNR) and e-ticket details. A request, or a payment notification on screen, is not a confirmed booking.\n\n3. Prices and payment\nPrices are shown in US dollars; euro amounts are converted at the rate shown on the site and the amount you pay is displayed before you enter card details. Payment is made on the secure payment page of our payment provider, Tranzila. K.T.A does not see or store your card number.\n\n4. Passenger details and documents\nNames must match the passenger's passport or travel document exactly. You are responsible for valid travel documents, visas and entry or health requirements. Corrections after ticketing may be refused or may incur airline charges.\n\n5. Airline and supplier conditions\nFlights are operated by the airlines shown. Baggage allowances, changes, cancellations, refunds and schedule changes follow the fare rules of the operating airline and any supplier, such as Vista Mare Cyprus for stays and transfers. Schedules can change; we will pass on notices we receive.\n\n6. Changes and cancellations\nSee the Cancellation & Refund Policy.\n\n7. Liability\nWe act as an intermediary for air transport and selected travel services. Nothing in these terms limits any right you have under law that cannot be limited.\n\n8. Your account\nKeep your login details private. You are responsible for activity on your account.\n\n9. Questions or complaints\nWrite to service@ktair.net with your booking reference and we will respond as soon as we can."
    },
    refund: {
      title: "Cancellation & Refund Policy",
      body: "Last updated: 30 November 2026\n\nChanges and cancellations\nEvery ticket is subject to the fare rules of the operating airline. Some fares can be changed or cancelled, some only for a fee, and some not at all. The rules that apply to your fare determine what is possible.\n\nHow to ask\nContact service@ktair.net or +972 3 510 05 99 with your booking reference (PNR) and the passenger's last name. Please contact us as early as possible, because many airline rules depend on how far ahead of departure the request is made.\n\nRefunds\nWhere a refund is allowed, it is returned to the original payment method. The amount depends on the fare rules, any airline or supplier charges, and any K.T.A service charge disclosed before payment. Processing time depends on the airline and your card issuer.\n\nIf we cannot confirm your booking\nIf we are unable to confirm your reservation after you have paid, we will tell you and refund the amount paid in full.\n\nSchedule changes and cancelled flights\nIf an airline changes or cancels your flight, your options (alternative flight or refund) are set by the airline and applicable law. We will help you request them.\n\nVista Mare Cyprus stays and transfers\nCancellation terms for stays and transfers are set by the supplier. Ask us before booking if you need to know them."
    },
    privacy: {
      title: "Privacy Policy",
      body: "Last updated: 30 November 2026\n\nWho is responsible\nK.T.A International (\\\"K.T.A\\\", \\\"we\\\") operates ktair.net. For privacy questions write to service@ktair.net.\n\nWhat we collect\nAccount details (name, e-mail, phone), passenger details you enter for a booking (names, travel document number, contact details), booking records (flights, dates, amounts, status), and technical information needed to keep the site secure.\n\nWhat we do not collect\nWe never see or store your card number, expiry date or security code. Card details are entered on the secure page of our payment provider, Tranzila.\n\nWhy we use it\nTo create and manage your booking, take and verify payment, contact you about your trip, comply with legal and accounting obligations, and keep the service secure. We do not sell your personal data.\n\nWho processes it for us\nSupabase (account and booking database), Tranzila (payments), and Resend (e-mail delivery). They process data only to provide those services. Airlines and suppliers receive the passenger details needed to issue your ticket or service.\n\nHow long we keep it\nBooking and payment records are kept as long as needed for service, accounting and legal requirements. Account data is kept while your account is active.\n\nYour rights\nYou can ask to access, correct or delete your personal data, or object to certain uses, by writing to service@ktair.net. We may need to keep some records where the law requires it.\n\nCookies and local storage\nThe site uses your browser's storage only to keep you signed in and remember simple preferences. We do not use advertising trackers.\n\nSecurity\nAccess to data is restricted by role, connections are encrypted, and staff accounts are protected. No system is perfectly secure; please use a strong password and tell us if you suspect misuse.\n\nChanges\nWe will update this page when our practices change and show the date above."
    },
    health: {
      title: "Travel & Health Information",
      body: "Entry rules and travel documentation requirements may change. Before departure, passengers should confirm the latest passport, visa, health, and entry requirements with the relevant official authorities and their airline."
    }
  };
  const item = infoMap[key] || infoMap.about;
  document.getElementById("infoModalTitle").textContent = item.title;
  document.getElementById("infoModalBody").textContent = item.body;
  document.getElementById("infoModal").classList.remove("hidden");
}
