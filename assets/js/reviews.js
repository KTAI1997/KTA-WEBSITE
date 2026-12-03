// Customer reviews: only completed, confirmed bookings can be reviewed.
function reviewDateHasPassed(value) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return false;
  const [year, month, day] = String(value).split("-").map(Number);
  const travelDate = new Date(year, month - 1, day);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return travelDate < today;
}

function renderBookingReviewSection(booking, review) {
  const eligible = booking.status === "confirmed" &&
    reviewDateHasPassed(booking.departDate) &&
    (!booking.returnDate || reviewDateHasPassed(booking.returnDate));

  if (review) {
    const label = review.status === "approved" ? "Your review has been published."
      : review.status === "rejected" ? "Your review was not approved. Please contact K.T.A if you need assistance."
      : "Thank you. Your review is awaiting moderation.";
    const tone = review.status === "approved" ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : review.status === "rejected" ? "border-amber-200 bg-amber-50 text-amber-800"
      : "border-sky-200 bg-sky-50 text-sky-800";
    return `<section class="border-t border-slate-100 p-5"><h4 class="text-sm font-extrabold text-slate-900">Your travel review</h4><p class="mt-2 rounded-xl border px-3 py-3 text-xs font-semibold ${tone}" role="status">${label}</p></section>`;
  }
  if (!eligible) return "";

  const id = escapeHTML(booking.id);
  return `
    <section class="border-t border-slate-100 p-5">
      <div class="max-w-2xl">
        <p class="text-xs font-extrabold uppercase tracking-wider text-sky-700">Share your experience</p>
        <h4 class="mt-1 text-base font-extrabold text-slate-900">How was your journey?</h4>
        <p class="mt-1 text-xs leading-5 text-slate-500">Reviews are linked to completed bookings and checked by our team before publication. Do not include passport, payment or other sensitive information.</p>
        <div class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label class="block text-xs font-bold text-slate-600">Name shown with your review
            <input id="reviewName-${id}" type="text" maxlength="60" minlength="2" autocomplete="name" placeholder="Your name or display name" class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800" />
          </label>
          <label class="block text-xs font-bold text-slate-600">Your rating
            <select id="reviewRating-${id}" class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-slate-800">
              <option value="5">★★★★★ — Excellent</option><option value="4">★★★★☆ — Very good</option><option value="3">★★★☆☆ — Good</option><option value="2">★★☆☆☆ — Fair</option><option value="1">★☆☆☆☆ — Poor</option>
            </select>
          </label>
        </div>
        <label class="mt-3 block text-xs font-bold text-slate-600">Your review
          <textarea id="reviewText-${id}" rows="4" minlength="10" maxlength="1200" placeholder="Tell us about your booking and travel experience (10–1,200 characters)." class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800"></textarea>
        </label>
        <label class="mt-3 flex items-start gap-2 text-xs leading-5 text-slate-600">
          <input id="reviewConsent-${id}" type="checkbox" required class="mt-1 h-4 w-4 shrink-0 accent-sky-700" />
          <span>I agree that K.T.A may publish this review and the display name above on its website after moderation. I understand that I must not include sensitive personal information.</span>
        </label>
        <div class="mt-3 flex flex-wrap items-center gap-3">
          <button type="button" onclick="submitCustomerReview('${id}')" class="rounded-xl bg-[#0b1936] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-sky-800">Submit review</button>
          <span id="reviewMessage-${id}" class="text-xs text-slate-500" role="status" aria-live="polite"></span>
        </div>
      </div>
    </section>`;
}

async function submitCustomerReview(bookingId) {
  const client = window.ktaSupabase;
  const message = document.getElementById("reviewMessage-" + bookingId);
  const displayName = (document.getElementById("reviewName-" + bookingId)?.value || "").trim();
  const rating = Number(document.getElementById("reviewRating-" + bookingId)?.value || 5);
  const reviewText = (document.getElementById("reviewText-" + bookingId)?.value || "").trim();
  const publicationConsent = document.getElementById("reviewConsent-" + bookingId)?.checked === true;
  if (!client || !state.currentUser) { if (message) message.textContent = "Please sign in to submit a review."; return; }
  if (displayName.length < 2 || displayName.length > 60) { if (message) message.textContent = "Please enter a display name between 2 and 60 characters."; return; }
  if (reviewText.length < 10 || reviewText.length > 1200) { if (message) message.textContent = "Your review must be between 10 and 1,200 characters."; return; }
  if (!publicationConsent) { if (message) message.textContent = "Please agree to publication of your review before submitting."; return; }

  if (message) message.textContent = "Submitting your review…";
  const { error } = await client.rpc("submit_customer_review", {
    p_booking_id: bookingId, p_rating: rating, p_review_text: reviewText, p_display_name: displayName, p_publication_consent: true
  });
  if (error) {
    console.error("Customer review submission failed:", error);
    if (message) message.textContent = error.message?.includes("already been submitted")
      ? "A review has already been submitted for this booking."
      : error.message?.includes("completed")
        ? "Reviews can be submitted after the full journey is completed."
        : "We could not submit your review. Please check the details and try again.";
    return;
  }
  if (message) message.textContent = "Thank you. Your review has been sent for moderation.";
  await openMyBookings();
}

async function loadPublicCustomerReviews() {
  const section = document.getElementById("customerReviewsSection");
  const list = document.getElementById("customerReviewsList");
  if (!section || !list) return;
  if (!window.ktaSupabase) {
    if (window.KTA_DEMO_MODE === true && typeof window.renderDemoCustomerReviews === "function") window.renderDemoCustomerReviews();
    return;
  }
  const { data, error } = await window.ktaSupabase.rpc("get_published_customer_reviews", { p_limit: 6 });
  if (error || !Array.isArray(data) || data.length === 0) { if (window.KTA_DEMO_MODE === true && typeof window.renderDemoCustomerReviews === "function") window.renderDemoCustomerReviews(); else section.classList.add("hidden"); return; }

  list.innerHTML = data.map(review => {
    const rating = Math.max(1, Math.min(5, Number(review.rating) || 5));
    const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
    const date = review.created_at ? new Date(review.created_at).toLocaleDateString("en-GB", { year: "numeric", month: "short" }) : "";
    return `
      <article class="flex h-full flex-col rounded-2xl border border-slate-200 bg-slate-50 p-5">
        <div class="flex items-center justify-between gap-3">
          <span class="text-lg tracking-widest text-amber-500" aria-label="${rating} out of 5 stars">${stars}</span>
          <span class="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700">Verified booking</span>
        </div>
        <p class="mt-4 flex-1 whitespace-pre-line break-words text-sm leading-6 text-slate-700">${escapeHTML(review.review_text)}</p>
        <div class="mt-5 border-t border-slate-200 pt-3"><p class="text-sm font-extrabold text-slate-900">${escapeHTML(review.display_name)}</p><p class="mt-0.5 text-[10px] font-semibold text-slate-400">${escapeHTML(date)}</p></div>
      </article>`;
  }).join("");
  section.classList.remove("hidden");
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadPublicCustomerReviews);
else loadPublicCustomerReviews();
