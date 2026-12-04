/* Simple UI translation (English / Hebrew / Turkish).
   English text in the page is the source. When another language is chosen, every visible
   text node (and placeholder/title) that matches an entry below is replaced.
   Add a new line to DICT to translate another sentence: "English": ["עברית", "Türkçe"].
   Legal texts (policies) and the staff admin panel stay in English. */
(function () {
  const DICT = {
    "About K.T.A": ["אודות K.T.A", "K.T.A Hakkında"],
    "About Us": ["אודותינו", "Hakkımızda"],
    "Tour Operators": ["מפעילי תיור", "Tur Operatörleri"],
    "Air Carriers": ["חברות תעופה", "Havayolları"],
    "Connect With Us": ["צרו קשר", "Bize Ulaşın"],
    "Travel Information": ["מידע לנוסעים", "Seyahat Bilgileri"],
    "Travel Information & Conditions": ["מידע ותנאי נסיעה", "Seyahat Bilgileri ve Koşulları"],
    "Travel & Health Information": ["מידע נסיעות ובריאות", "Seyahat ve Sağlık Bilgileri"],
    "Destinations": ["יעדים", "Destinasyonlar"],
    "Athens (ATH)": ["אתונה (ATH)", "Atina (ATH)"],
    "Thessaloniki (SKG)": ["סלוניקי (SKG)", "Selanik (SKG)"],
    "Larnaca (LCA) + Vista Mare": ["לרנקה (LCA) + Vista Mare", "Larnaka (LCA) + Vista Mare"],
    "Heraklion (HER)": ["הרקליון (HER)", "Iraklion (HER)"],
    "Rhodes (RHO)": ["רודוס (RHO)", "Rodos (RHO)"],
    "Paphos (PFO)": ["פאפוס (PFO)", "Baf (PFO)"],
    "Secure Online Checkout": ["תשלום מקוון מאובטח", "Güvenli Online Ödeme"],
    "Card Payments via Tranzila": ["תשלום בכרטיס אשראי דרך Tranzila", "Tranzila ile Kart Ödemesi"],
    "Pay by card on Tranzila's secure page. K.T.A verifies every payment before issuing your PNR and e-ticket.": ["שלמו בכרטיס אשראי בדף המאובטח של Tranzila. K.T.A מאמתת כל תשלום לפני הוצאת PNR וכרטיס אלקטרוני.", "Tranzila'nın güvenli sayfasında kartla ödeyin. K.T.A, PNR ve e-bileti düzenlemeden önce her ödemeyi doğrular."],
    "Your Cyprus Flight & Stay": ["הטיסה והשהייה שלכם בקפריסין", "Kıbrıs Uçuşunuz ve Konaklamanız"],
    "2 Adults": ["2 מבוגרים", "2 Yetişkin"],
    "2 Adults, 1 Child": ["2 מבוגרים, ילד אחד", "2 Yetişkin, 1 Çocuk"],
    "2 Adults, 2 Children": ["2 מבוגרים, 2 ילדים", "2 Yetişkin, 2 Çocuk"],
    "Verified Carrier & Charter Network": ["רשת חברות תעופה וצ'רטר מאומתת", "Doğrulanmış Havayolu ve Çarter Ağı"],
    "Official LCA Stay Partner": ["שותף רשמי ללינה בלרנקה", "Resmi LCA Konaklama Ortağı"],
    "Direct Hotel Rate": ["תעריף מלון ישיר", "Doğrudan Otel Fiyatı"],
    "✓ Direct Hotel Rate": ["✓ תעריף מלון ישיר", "✓ Doğrudan Otel Fiyatı"],
    "✓ Optional LCA Airport Pick-up": ["✓ איסוף אופציונלי משדה התעופה לרנקה", "✓ İsteğe bağlı LCA havalimanı transferi"],
    "Loft": ["לופט", "Loft"],
    "Sea View": ["מבט לים", "Deniz Manzarası"],
    "Mountain View": ["מבט להרים", "Dağ Manzarası"],
    "Deluxe Residence": ["דלוקס רזידנס", "Deluxe Residence"],
    "View Vista Mare Apartments ↓": ["צפייה בדירות Vista Mare ↓", "Vista Mare Dairelerini Gör ↓"],
    "Visit Vista Mare Website ↗": ["לאתר Vista Mare ↗", "Vista Mare Web Sitesi ↗"],
    "USD ($)": ["USD ($)", "USD ($)"],
    "Login": ["התחברות", "Giriş"],
    "Agent Login": ["כניסת סוכנים", "Acente Girişi"],
    "Explore K.T.A": ["גלו את K.T.A", "K.T.A'yı Keşfedin"],
    "Discover Vista Mare": ["גלו את Vista Mare", "Vista Mare'yi Keşfedin"],
    "Book a flight": ["הזמנת טיסה", "Uçuş Rezervasyonu"],
    "✈ FLIGHT OPTIONS · CHARTER COORDINATION · TRAVEL SERVICES": ["✈ אפשרויות טיסה · תיאום צ'רטרים · שירותי נסיעות", "✈ UÇUŞ SEÇENEKLERİ · ÇARTER KOORDİNASYONU · SEYAHAT HİZMETLERİ"],
    "PERSONAL TRAVEL SUPPORT": ["ליווי אישי לנסיעה", "KİŞİSEL SEYAHAT DESTEĞİ"],
    "Discover Greece & Cyprus with K.T.A International": ["גלו את יוון וקפריסין עם K.T.A International", "K.T.A International ile Yunanistan ve Kıbrıs'ı Keşfedin"],
    "Explore available flight options from Tel Aviv (TLV) to Athens, Thessaloniki, Larnaca, Heraklion, Rhodes and Paphos. Our team also coordinates charter enquiries and selected travel services, with optional": ["גלו אפשרויות טיסה מתל אביב (TLV) לאתונה, סלוניקי, לרנקה, הרקליון, רודוס ופאפוס. הצוות שלנו מתאם גם פניות צ'רטר ושירותי נסיעות נבחרים, עם אפשרות לשהייה ב־", "Tel Aviv (TLV) çıkışlı Atina, Selanik, Larnaka, Iraklion, Rodos ve Baf uçuş seçeneklerini keşfedin. Ekibimiz ayrıca çarter taleplerini ve seçili seyahat hizmetlerini koordine eder; Kıbrıs yolculukları için isteğe bağlı"],
    "accommodation for journeys to Cyprus.": ["לנסיעות לקפריסין.", "konaklama seçeneği sunulur."],
    "Book a Flight": ["הזמנת טיסה", "Uçuş Ayırt"],
    "Manage Booking": ["ניהול הזמנה", "Rezervasyonu Yönet"],
    "Roundtrip": ["הלוך ושוב", "Gidiş-Dönüş"],
    "One-way": ["כיוון אחד", "Tek Yön"],
    "From": ["מוצא", "Nereden"],
    "Tel Aviv (TLV)": ["תל אביב (TLV)", "Tel Aviv (TLV)"],
    "Larnaca (LCA)": ["לרנקה (LCA)", "Larnaka (LCA)"],
    "To": ["יעד", "Nereye"],
    "All Destinations": ["כל היעדים", "Tüm Destinasyonlar"],
    "Larnaca (LCA) • Vista Mare": ["לרנקה (LCA) • Vista Mare", "Larnaka (LCA) • Vista Mare"],
    "Depart": ["יציאה", "Gidiş"],
    "Return": ["חזרה", "Dönüş"],
    "Adults": ["מבוגרים", "Yetişkin"],
    "12+ yrs": ["12+", "12+ yaş"],
    "Kids": ["ילדים", "Çocuk"],
    "Age 2–11": ["גיל 2–11", "2–11 yaş"],
    "Infants": ["תינוקות", "Bebek"],
    "On lap": ["על הברכיים", "Kucakta"],
    "Search Flights": ["חיפוש טיסות", "Uçuş Ara"],
    "Booking Ref (PNR)": ["מספר הזמנה (PNR)", "Rezervasyon Kodu (PNR)"],
    "Last Name": ["שם משפחה", "Soyad"],
    "Passenger Last Name": ["שם משפחה של הנוסע", "Yolcu Soyadı"],
    "Interactive Flight & Stay Booking": ["הזמנת טיסה ושהייה", "Uçuş ve Konaklama Rezervasyonu"],
    "Fly. Stay. Explore.": ["טסים. נחים. מגלים.", "Uç. Kal. Keşfet."],
    "Explore Available Flights": ["טיסות זמינות", "Mevcut Uçuşlar"],
    "1. Flights": ["1. טיסות", "1. Uçuşlar"],
    "2. Passengers & Stay": ["2. נוסעים ושהייה", "2. Yolcular ve Konaklama"],
    "3. Tranzilla Pay": ["3. תשלום", "3. Ödeme"],
    "4. E-Ticket": ["4. כרטיס אלקטרוני", "4. E-Bilet"],
    "Cabin Class": ["מחלקה", "Kabin Sınıfı"],
    "All Cabins": ["כל המחלקות", "Tüm Kabinler"],
    "Economy": ["אקונומי", "Ekonomi"],
    "Flex": ["גמישה", "Esnek"],
    "Business": ["עסקים", "Business"],
    "Stops": ["עצירות", "Aktarma"],
    "Any Stops": ["כל מספר עצירות", "Fark etmez"],
    "Direct (0 Stop)": ["ישירה (ללא עצירה)", "Direkt (aktarmasız)"],
    "1 Stop": ["עצירה אחת", "1 Aktarma"],
    "Departure Window": ["שעת יציאה", "Kalkış Saati"],
    "Any Time": ["כל שעה", "Fark etmez"],
    "Morning (05:00–11:59)": ["בוקר (05:00–11:59)", "Sabah (05:00–11:59)"],
    "Afternoon (12:00–17:59)": ["צהריים (12:00–17:59)", "Öğleden sonra (12:00–17:59)"],
    "Evening (18:00–23:59)": ["ערב (18:00–23:59)", "Akşam (18:00–23:59)"],
    "Sort By": ["מיון לפי", "Sırala"],
    "Price: Low to High": ["מחיר: נמוך לגבוה", "Fiyat: Düşükten Yükseğe"],
    "Price: High to Low": ["מחיר: גבוה לנמוך", "Fiyat: Yüksekten Düşüğe"],
    "Departure Time": ["שעת יציאה", "Kalkış Saati"],
    "Reset Filters": ["איפוס מסננים", "Filtreleri Sıfırla"],
    "Select Flight": ["בחירת טיסה", "Uçuşu Seç"],
    "Sold out": ["אזל", "Tükendi"],
    "per passenger": ["לנוסע", "yolcu başına"],
    "Direct": ["ישירה", "Direkt"],
    "Vista Mare Eligible": ["זכאי ל-Vista Mare", "Vista Mare Uygun"],
    "No flights match your current search or filter criteria.": ["לא נמצאו טיסות התואמות את החיפוש או הסינון.", "Arama veya filtrelerinize uygun uçuş bulunamadı."],
    "Vista Mare Residence & Hotel (Yeni İskele)": ["Vista Mare Residence & Hotel (ייני איסקלה)", "Vista Mare Residence & Hotel (Yeni İskele)"],
    "Add Cyprus Stay to Your Flight Booking": ["הוסיפו שהייה בקפריסין להזמנת הטיסה", "Uçuş Rezervasyonunuza Kıbrıs Konaklaması Ekleyin"],
    "Select Vista Mare Apartment / Room": ["בחירת דירה / חדר ב-Vista Mare", "Vista Mare Daire / Oda Seçin"],
    "No hotel stay needed": ["ללא שהייה במלון", "Otel konaklaması gerekmiyor"],
    "Nights": ["לילות", "Gece"],
    "Fare Conditions, Baggage & E-Ticket Guarantee": ["תנאי תעריף, כבודה וכרטיס אלקטרוני", "Tarife Koşulları, Bagaj ve E-Bilet Güvencesi"],
    "Transparent Travel Information": ["מידע שקוף על הנסיעה", "Şeffaf Seyahat Bilgisi"],
    "Cabin & Checked Bag": ["כבודת יד ומטען", "Kabin ve Check-in Bagajı"],
    "Changes & Support": ["שינויים ותמיכה", "Değişiklik ve Destek"],
    "Instant PNR & E-Ticket": ["PNR וכרטיס אלקטרוני", "PNR ve E-Bilet"],
    "Contact Information": ["פרטי קשר", "İletişim Bilgileri"],
    "Email Address": ["כתובת דוא\"ל", "E-posta Adresi"],
    "Phone Number": ["מספר טלפון", "Telefon Numarası"],
    "I have read and agree to the": ["קראתי ואני מסכים/ה ל", "Şunları okudum ve kabul ediyorum:"],
    "Booking Terms": ["תנאי ההזמנה", "Rezervasyon Koşulları"],
    "Cancellation & Refund Policy": ["מדיניות ביטולים והחזרים", "İptal ve İade Politikası"],
    "Privacy Policy": ["מדיניות פרטיות", "Gizlilik Politikası"],
    "← Back to Flights": ["← חזרה לטיסות", "← Uçuşlara Dön"],
    "Continue to Tranzilla Checkout →": ["המשך לתשלום →", "Ödemeye Devam →"],
    "Pay in": ["תשלום ב", "Ödeme para birimi"],
    "Pay securely with card": ["תשלום מאובטח בכרטיס אשראי", "Kartla güvenli ödeme"],
    "Apply Code": ["הפעלת קוד", "Kodu Uygula"],
    "← Back": ["← חזרה", "← Geri"],
    "Order Summary": ["סיכום הזמנה", "Sipariş Özeti"],
    "Airport Taxes & Carrier Fees": ["מיסי נמל תעופה ועמלות", "Havalimanı Vergileri ve Ücretler"],
    "Promo Discount": ["הנחת קוד קופון", "Promosyon İndirimi"],
    "Total Due (Tranzilla)": ["סה\"כ לתשלום", "Ödenecek Toplam"],
    "Hotel Rate Direct": ["תעריף מלון ישיר", "Doğrudan Otel Fiyatı"],
    "Check-in Date": ["תאריך כניסה", "Giriş Tarihi"],
    "Guests": ["אורחים", "Misafirler"],
    "Discover More with K.T.A": ["גלו עוד עם K.T.A", "K.T.A ile Daha Fazlasını Keşfedin"],
    "Discover Your Next Destination": ["גלו את היעד הבא שלכם", "Bir Sonraki Rotanızı Keşfedin"],
    "Direct Human Support": ["תמיכה אנושית ישירה", "Doğrudan İnsan Desteği"],
    "Email": ["דוא\"ל", "E-posta"],
    "Passenger Help Center": ["מרכז עזרה לנוסעים", "Yolcu Yardım Merkezi"],
    "Travel Information & Frequently Asked Questions": ["מידע לנוסעים ושאלות נפוצות", "Seyahat Bilgileri ve Sık Sorulan Sorular"],
    "Helpful information for a more confident journey": ["מידע שיעזור לכם לנסוע בביטחון", "Daha güvenli bir yolculuk için faydalı bilgiler"],
    "How are card payments handled?": ["איך מטופלים תשלומים בכרטיס אשראי?", "Kart ödemeleri nasıl işleniyor?"],
    "My Bookings": ["ההזמנות שלי", "Rezervasyonlarım"],
    "My bookings": ["ההזמנות שלי", "Rezervasyonlarım"],
    "Close": ["סגירה", "Kapat"],
    "About us & Associates": ["אודות ושותפים", "Hakkımızda ve Ortaklar"],
    "About us": ["אודותינו", "Hakkımızda"],
    "Contact Us": ["צרו קשר", "İletişim"],
    "Travel & Partners": ["נסיעות ושותפים", "Seyahat ve Ortaklar"],
    "Contact K.T.A": ["יצירת קשר עם K.T.A", "K.T.A ile İletişim"],
    "Password": ["סיסמה", "Şifre"],
    "Sign In": ["כניסה", "Giriş Yap"],
    "Not a Member?": ["עדיין לא רשומים?", "Üye değil misiniz?"],
    "Sign up": ["הרשמה", "Kayıt ol"],
    "Create a new K.T.A customer account.": ["יצירת חשבון לקוח חדש ב-K.T.A.", "Yeni bir K.T.A müşteri hesabı oluşturun."],
    "Complete Registration": ["השלמת הרשמה", "Kaydı Tamamla"],
    "Already a member?": ["כבר רשומים?", "Zaten üye misiniz?"],
    "*First Name": ["*שם פרטי", "*Ad"],
    "*Last Name": ["*שם משפחה", "*Soyad"],
    "*E-mail": ["*דוא\"ל", "*E-posta"],
    "*Phone no": ["*טלפון", "*Telefon"],
    "*Password (min 6 chars)": ["*סיסמה (לפחות 6 תווים)", "*Şifre (en az 6 karakter)"],
    "Promo code (try KTA10 for 10% off)": ["קוד קופון (נסו KTA10 ל-10% הנחה)", "Promosyon kodu (%10 için KTA10)"],
    "Swap Airports": ["החלפת שדות תעופה", "Havalimanlarını değiştir"],
    "Open navigation menu": ["פתיחת תפריט", "Menüyü aç"],
    "Mobile navigation": ["תפריט נייד", "Mobil menü"],
    "You have no bookings yet.": ["אין לך הזמנות עדיין.", "Henüz rezervasyonunuz yok."],
    "Confirmed": ["מאושרת", "Onaylandı"],
    "Cancelled": ["בוטלה", "İptal edildi"],
    "Refunded": ["הוחזר תשלום", "İade edildi"],
    "Payment received – awaiting confirmation": ["התשלום התקבל – ממתין לאישור", "Ödeme alındı – onay bekleniyor"],
    "Request received – awaiting payment/confirmation": ["הבקשה התקבלה – ממתין לתשלום/אישור", "Talep alındı – ödeme/onay bekleniyor"]
  };

  const PATTERNS = [
    [/^(\d+) seats left$/, n => ["נותרו " + n + " מקומות", n + " koltuk kaldı"]],
    [/^(\d+) Stop$/, n => [n + " עצירה", n + " Aktarma"]],
    [/^(\d+) nights?$/i, n => [n + " לילות", n + " gece"]],
    [/^(\d+) Nights$/, n => [n + " לילות", n + " Gece"]],
    [/^Depart (\S+) • Arrive (\S+) \((.+)\)$/, (a, b, c) => ["יציאה " + a + " • נחיתה " + b + " (" + c + ")", "Kalkış " + a + " • Varış " + b + " (" + c + ")"]],
    [/^Flight Fare \((\d+) Adt, (\d+) Chd, (\d+) Inf\)$/, (a, k, i) => ["תעריף טיסה (" + a + " מבוגרים, " + k + " ילדים, " + i + " תינוקות)", "Uçuş Ücreti (" + a + " Yetişkin, " + k + " Çocuk, " + i + " Bebek)"]],
    [/^Vista Mare: (.+)$/, n => ["Vista Mare: " + n, "Vista Mare: " + n]]
  ];

  const LANGS = { EN: -1, HE: 0, TR: 1 };
  let current = "EN";
  let busy = false;
  const state = new WeakMap(); // node -> { orig, out }
  const attrState = new WeakMap(); // element -> { attr: {orig,out} }

  function norm(s) { return s.replace(/\s+/g, " ").trim(); }

  function lookup(text, idx) {
    const key = norm(text);
    if (!key) return null;
    if (DICT[key]) return DICT[key][idx];
    for (const [re, fn] of PATTERNS) {
      const m = key.match(re);
      if (m) return fn.apply(null, m.slice(1))[idx];
    }
    return null;
  }

  function skipNode(el) {
    return el.closest && el.closest("#infoModal, script, style, noscript");
  }

  function translateText(node) {
    const parent = node.parentElement;
    if (!parent || skipNode(parent)) return;
    let st = state.get(node);
    if (st && node.nodeValue !== st.out) st = null; // changed by the app: new source text
    const orig = st ? st.orig : node.nodeValue;
    if (current === "EN") {
      if (st) { node.nodeValue = st.orig; state.delete(node); }
      return;
    }
    const out = lookup(orig, LANGS[current]);
    if (out == null) { if (st) state.delete(node); return; }
    const lead = orig.match(/^\s*/)[0], trail = orig.match(/\s*$/)[0];
    const val = lead + out + trail;
    node.nodeValue = val;
    state.set(node, { orig, out: val });
  }

  function translateAttrs(el) {
    if (skipNode(el)) return;
    ["placeholder", "title", "aria-label"].forEach(attr => {
      if (!el.hasAttribute || !el.hasAttribute(attr)) return;
      const map = attrState.get(el) || {};
      let st = map[attr];
      const cur = el.getAttribute(attr);
      if (st && cur !== st.out) st = null;
      const orig = st ? st.orig : cur;
      if (current === "EN") {
        if (st) { el.setAttribute(attr, st.orig); delete map[attr]; }
        return;
      }
      const out = lookup(orig, LANGS[current]);
      if (out == null) return;
      el.setAttribute(attr, out);
      map[attr] = { orig, out };
      attrState.set(el, map);
    });
  }

  function walk(root) {
    if (root.nodeType === 3) { translateText(root); return; }
    if (root.nodeType !== 1) return;
    translateAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) translateText(n); else translateAttrs(n);
    }
  }

  const observer = new MutationObserver(muts => {
    if (busy) return;
    busy = true;
    try {
      muts.forEach(m => {
        if (m.type === "characterData") translateText(m.target);
        else m.addedNodes.forEach(walk);
      });
    } finally { busy = false; }
  });

  function apply(lang) {
    current = LANGS.hasOwnProperty(lang) ? lang : "EN";
    busy = true;
    try {
      walk(document.body);
      document.documentElement.lang = current.toLowerCase();
      document.documentElement.dir = current === "HE" ? "rtl" : "ltr";
    } finally { busy = false; }
    try { localStorage.setItem("kta_lang", current); } catch (e) { /* ignore */ }
  }

  window.ktaI18n = { apply, get lang() { return current; } };

  document.addEventListener("DOMContentLoaded", () => {
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    let saved = "EN";
    try { saved = localStorage.getItem("kta_lang") || "EN"; } catch (e) { /* ignore */ }
    const sel = document.getElementById("langSelect");
    if (sel) sel.value = saved;
    if (saved !== "EN") setTimeout(() => apply(saved), 0);
  });
})();
