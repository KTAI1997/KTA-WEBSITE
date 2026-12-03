// Destination cards and informational content

function renderDestinations() {
  const grid = document.getElementById("destinationsGrid");
  if (!grid) return;

  grid.innerHTML = DESTINATIONS.map(destination => `
    <article class="destination-card group bg-white rounded-3xl overflow-hidden border border-slate-200/80 flex flex-col">
      <div class="destination-card__image relative overflow-hidden">
        <img src="${escapeHTML(destination.img)}" alt="${escapeHTML(destination.name)}" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=FALLBACK_DEST_IMG;" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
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
        <div class="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <p class="text-xs font-semibold text-slate-500">Schedules and fares vary by travel date.</p>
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
      body: "INTERIM CUSTOMER INFORMATION — Last updated: 3 December 2026\n\n1. Company and contact\nThis website is presented under the customer-facing name K.T.A International. Contact: service@ktair.net, +972 3 510 05 99. The full registered legal name, company number, registered address and exact contracting/merchant entity must be confirmed and inserted in the Company & Legal Information section before these terms are treated as final.\n\n2. K.T.A's role and operating airline\nDepending on the specific booking, K.T.A may act as a ticket seller, booking intermediary, charter organizer or contractual seller. K.T.A also offers tickets for flights operated by other airlines. The airline actually operating a flight may be a separate legal entity from K.T.A and from the merchant shown on the payment receipt. The booking information must identify the operating carrier and K.T.A's role for that booking. K.T.A is not represented as the aircraft operator unless the relevant documents expressly identify it as such.\n\n3. Booking and confirmation\nSubmitting passenger details creates a reservation request. Payment authorization or an on-screen payment message does not by itself mean that the flight booking is finally confirmed. A booking is confirmed when K.T.A has completed the required payment and operational checks and issued the booking confirmation/PNR and ticket documentation.\n\n4. Prices and payment\nThe total price, currency, taxes and any separately applicable service charges will be shown before payment. Online card payments are processed through Tranzila when available. Card details are entered on the provider's payment page; K.T.A does not intend to collect or store full card numbers or security codes. See Payment Terms & Booking Confirmation.\n\n5. Passenger details and travel documents\nPassenger names must match the passport or travel document. Customers are responsible for checking passport validity, visas, entry, health and other travel requirements. Name corrections after ticketing may be restricted or charged by the airline.\n\n6. Airline, charter and supplier conditions\nOperating carrier, baggage allowance, schedule, fare conditions and supplier terms vary by booking. Charter arrangements may involve a charter organizer, ticket seller and operating carrier that are separate entities. The booking-specific information and contract conditions will be provided before purchase where available.\n\n7. Changes, cancellations and refunds\nSee the Cancellation & Refund Policy. Fare rules do not override mandatory rights under applicable consumer, aviation or passenger-rights law.\n\n8. Liability and mandatory rights\nNothing in these terms excludes or restricts a right or remedy that cannot legally be excluded or restricted. The responsibilities of K.T.A, the operating carrier and other suppliers depend on the booking documents and applicable law.\n\n9. Customer account\nKeep login credentials confidential and notify K.T.A if you suspect unauthorized account use.\n\n10. Questions and complaints\nContact service@ktair.net and include your booking reference where relevant.\n\nThis is an interim website text prepared for operational publication. It requires completion of the registered entity details and review by Israeli aviation, consumer and privacy counsel before being treated as final legal terms."
    },
    charter: {
      title: "Charter Flight Conditions",
      body: "INTERIM CUSTOMER INFORMATION — Last updated: 3 December 2026\n\nK.T.A may arrange or market charter flight services. The company arranging or selling a charter is not necessarily the airline operating the aircraft. The actual operating carrier, flight details, route, schedule, baggage allowance and material charter-specific conditions will be identified in the booking information before payment, where confirmed.\n\nA charter itinerary is subject to the operating carrier's operational approvals, aircraft availability, airport permissions, safety requirements and applicable law. Schedules and aircraft may change for operational or safety reasons. Material changes, cancellations, rerouting or substitute transport will be handled under the applicable contract and mandatory passenger rights.\n\nThe customer’s contract party, charter organizer, ticket seller and operating carrier may be different entities. The booking confirmation will identify the relevant parties and the role K.T.A performs for that booking. Do not assume K.T.A is the operating airline unless the booking documents expressly say so.\n\nCancellation, refund, baggage, check-in and passenger assistance conditions depend on the particular charter contract, disclosed fare conditions and mandatory law. Nothing here removes rights that cannot legally be excluded. Contact service@ktair.net or +972 3 510 05 99 with your booking reference.\n\nThis interim page is not a substitute for the specific charter contract or legal review. The final version must be completed with the registered legal entity details and applicable operator/organizer arrangements."
    },
    airlineTickets: {
      title: "Other Airlines Ticketing Conditions",
      body: "INTERIM CUSTOMER INFORMATION — Last updated: 3 December 2026\n\nK.T.A may offer tickets for flights operated by independent airlines. For each booking, the operating airline is the carrier responsible for operating the flight. K.T.A may act as ticket seller, booking intermediary or contractual seller depending on the supplier agreement and booking documents.\n\nBefore payment, customers should review the operating airline, itinerary, fare type, baggage allowance, ticket change and cancellation conditions, and any service fee shown for the booking. Airline fare rules may restrict changes or refunds, but they do not override mandatory rights under applicable law.\n\nAfter ticket issuance, changes and cancellations must be requested through service@ktair.net unless the booking documents expressly provide another channel. Airline approval, fare difference, supplier charges and any disclosed service fee may apply. K.T.A will explain known charges before processing a customer-requested change.\n\nIf the airline changes or cancels a flight, available options depend on the operating carrier, route and applicable passenger-rights laws. K.T.A will assist with communicating the options available for the booking. The airline's identity and K.T.A's role will be shown in the booking documents.\n\nThis page is interim information. The specific ticket conditions shown before purchase and issued ticket documents govern, subject always to mandatory law."
    },
    payment: {
      title: "Payment Terms & Booking Confirmation",
      body: "INTERIM CUSTOMER INFORMATION — Last updated: 3 December 2026\n\nPayments for online bookings are processed through the Tranzila payment service when available. Card details are entered on the provider's secure payment page; K.T.A does not intend to collect or store full card numbers or card security codes. Check the merchant name shown by the payment provider or on the payment receipt before completing payment.\n\nA successful payment authorization or payment notification does not by itself mean that the flight booking has been finally confirmed. K.T.A may need to verify payment, availability, passenger information and operational details. A booking is confirmed when K.T.A has completed its checks and issued the booking confirmation/PNR and ticket documentation.\n\nIf K.T.A cannot confirm a paid booking, K.T.A will notify the customer and arrange a refund of the amount collected for that unconfirmed booking, subject to the payment provider's processing procedure. Other refunds, cancellations or changes are governed by the applicable fare, supplier contract and mandatory law.\n\nThe total amount, currency, taxes and separately disclosed service charges will be presented before payment. Currency conversion and card issuer fees may affect the final amount charged.\n\nFor payment questions, contact service@ktair.net and quote the booking reference. Never send card numbers, CVV codes or passwords by email."
    },
    passengerRights: {
      title: "Passenger Rights",
      body: "INTERIM CUSTOMER INFORMATION — Last updated: 3 December 2026\n\nPassenger rights depend on the route, operating carrier, reason for disruption and law applicable to the particular flight. Different rules may apply to outbound and return legs of a round-trip booking.\n\nFor flights departing an EU airport, EU Regulation 261/2004 may provide rights to assistance, rerouting or reimbursement and, in qualifying circumstances, compensation. For flights arriving in the EU from outside the EU, the Regulation generally applies where the operating carrier is an EU airline. Israeli, Cypriot, destination-country or other rules may also apply.\n\nIf your flight is delayed, cancelled, denied boarding or materially changed, contact the operating airline and K.T.A promptly. Keep your booking confirmation, boarding pass, receipts and written notices. K.T.A will assist with the booking channel, but the operating carrier's obligations and competent authority procedures depend on applicable law.\n\nNothing on this page limits mandatory passenger rights. This summary is general information, not a determination of eligibility or legal advice. Check the rules applicable to your exact flight."
    },
    baggage: {
      title: "Baggage Policy",
      body: "INTERIM CUSTOMER INFORMATION — Last updated: 3 December 2026\n\nBaggage allowances are not universal. Cabin baggage, checked baggage, dimensions, weight limits, special items and excess baggage charges are determined by the operating airline and fare purchased. Charter services may have different allowances from scheduled airline tickets.\n\nThe allowance applicable to your journey should be displayed with the selected flight or stated in your ticket/booking confirmation. If it is not clear, contact service@ktair.net before travel and obtain written confirmation. Do not rely on allowances from another airline or a previous journey.\n\nRestricted and dangerous goods are subject to airline, airport and legal restrictions. Passengers must check the operating carrier's current rules before packing."
    },
    legal: {
      title: "Company & Legal Information",
      body: "INTERIM CUSTOMER INFORMATION — Last updated: 3 December 2026\n\nWebsite and customer service brand: K.T.A International.\nCustomer service: service@ktair.net | +972 3 510 05 99.\nWebsite: ktair.net.\n\nK.T.A International is the customer-facing business name. The full registered legal name, Israeli company number, registered address and exact contracting/merchant entity must be inserted after verification against official company registration and payment documents. This page does not represent that the trading name is itself the registered legal entity.\n\nFor each booking, the booking confirmation and payment receipt should identify the relevant seller/merchant and, separately, the airline operating the flight. The company arranging a charter, selling a ticket and operating an aircraft may be different legal entities.\n\nThis legal information section is interim and must be completed before relying on it as the company's formal legal notice."
    },
    refund: {
      title: "Cancellation & Refund Policy",
      body: "Last updated: 30 November 2026\n\nChanges and cancellations\nEvery ticket is subject to the fare rules of the operating airline. Some fares can be changed or cancelled, some only for a fee, and some not at all. The rules that apply to your fare determine what is possible.\n\nHow to ask\nContact service@ktair.net or +972 3 510 05 99 with your booking reference (PNR) and the passenger's last name. Please contact us as early as possible, because many airline rules depend on how far ahead of departure the request is made.\n\nRefunds\nWhere a refund is allowed, it is returned to the original payment method. The amount depends on applicable law, fare and supplier rules, airline charges, and any K.T.A service charge clearly disclosed before payment. Processing time depends on the supplier, payment provider and card issuer.\n\nIf we cannot confirm your booking\nIf we are unable to confirm your reservation after you have paid, we will tell you and refund the amount paid in full.\n\nSchedule changes and cancelled flights\nIf an airline changes or cancels your flight, your options (alternative flight or refund) are set by the airline and applicable law. We will help you request them.\n\nVista Mare Cyprus stays and transfers\nCancellation terms for stays and transfers are set by the supplier. Ask us before booking if you need to know them."
    },
    privacy: {
      title: "Privacy Policy",
      body: "Last updated: 30 November 2026\n\nWho is responsible\nK.T.A International (\"K.T.A\", \"we\") operates ktair.net. For privacy questions write to service@ktair.net.\n\nWhat we collect\nAccount details (name, e-mail, phone), passenger details you enter for a booking (names, travel document number, contact details), booking records (flights, dates, amounts, status), and technical information needed to keep the site secure.\n\nWhat we do not collect\nWe never see or store your card number, expiry date or security code. Card details are entered on the secure page of our payment provider, Tranzila.\n\nWhy we use it\nTo create and manage your booking, take and verify payment, contact you about your trip, comply with legal and accounting obligations, and keep the service secure. We do not sell your personal data.\n\nWho processes it for us\nSupabase (account and booking database), Tranzila (payments), and Resend (e-mail delivery) support the service. Airlines and suppliers receive passenger details needed to provide the booked service. The Supabase database project is currently hosted in the Japan region. Personal data may therefore be processed outside Israel, subject to applicable data-transfer requirements and safeguards. Contact service@ktair.net for further information.\n\nHow long we keep it\nBooking and payment records are kept as long as needed for service, accounting and legal requirements. Account data is kept while your account is active.\n\nYour rights\nYou can ask to access, correct or delete your personal data, or object to certain uses, by writing to service@ktair.net. We may need to keep some records where the law requires it.\n\nCookies and local storage\nThe site uses your browser's storage only to keep you signed in and remember simple preferences. We do not use advertising trackers.\n\nSecurity\nAccess to data is restricted by role, connections are encrypted, and staff accounts are protected. No system is perfectly secure; please use a strong password and tell us if you suspect misuse.\n\nChanges\nWe will update this page when our practices change and show the date above."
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
