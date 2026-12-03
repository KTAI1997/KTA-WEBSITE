/* Central switch for clearly identified illustrative website content. Set false before production. */
window.KTA_DEMO_MODE = true;
(function () {
  const sampleReviews = [
    { name: "Sample Passenger 01", rating: 5, text: "This sample demonstrates how feedback from a completed journey could appear after moderation." },
    { name: "Sample Passenger 02", rating: 4, text: "An illustrative example of a shorter customer review in the website layout." },
    { name: "Sample Passenger 03", rating: 5, text: "A preview of how verified booking feedback may be presented once a genuine review is approved." }
  ];
  window.renderDemoCustomerReviews = function () {
    const section = document.getElementById("customerReviewsSection");
    const list = document.getElementById("customerReviewsList");
    if (!section || !list || window.KTA_DEMO_MODE !== true) return;
    list.innerHTML = sampleReviews.map(r => {
      const stars = "★".repeat(r.rating) + "☆".repeat(5-r.rating);
      return `<article class="flex h-full flex-col rounded-2xl border border-sky-200 bg-sky-50/40 p-5">
        <div class="flex flex-wrap items-center justify-between gap-2"><span class="text-lg tracking-widest text-amber-500" aria-label="${r.rating} out of 5 stars">${stars}</span><span class="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-extrabold text-amber-800">DEMO · NOT A REAL REVIEW</span></div>
        <p class="mt-4 flex-1 text-sm leading-6 text-slate-700">${r.text}</p><div class="mt-5 border-t border-sky-100 pt-3"><p class="text-sm font-extrabold text-slate-900">${r.name}</p><p class="mt-0.5 text-[10px] font-semibold text-slate-500">Illustrative sample only</p></div></article>`;
    }).join("");
    section.classList.remove("hidden");
  };
  function renderPartners() {
    if (window.KTA_DEMO_MODE !== true) return;
    const section=document.getElementById("demoPartnerShowcase");
    const airlines=document.getElementById("demoAirlinePartners");
    const charter=document.getElementById("demoCharterPartners");
    if(!section||!airlines||!charter)return;
    const card=([mark,name,detail])=>`<article class="flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4"><div class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#0b1936] text-sm font-black text-white">${mark}</div><div class="min-w-0"><h4 class="text-sm font-extrabold text-slate-900">${name}</h4><p class="mt-1 text-xs leading-5 text-slate-500">${detail}</p><span class="mt-2 inline-flex rounded-full bg-amber-50 px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider text-amber-800">Demo · unverified</span></div></article>`;
    airlines.innerHTML=[
      ["AL","Sample Airline Partner 01","Illustrative airline listing"],
      ["AP","Sample Airline Partner 02","Illustrative airline listing"],
      ["AX","Sample Airline Partner 03","Illustrative airline listing"]
    ].map(card).join("");
    charter.innerHTML=[
      ["CH","Charter Operator Profile","Operating carrier details shown after verification"],
      ["OP","Ground & Operations Partner","Service scope shown after written confirmation"]
    ].map(card).join("");
    section.classList.remove("hidden");
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",renderPartners);
  else renderPartners();
})();
