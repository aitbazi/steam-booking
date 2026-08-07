(function(){
  const state = { user: null, profile: null, bookings: [], lastPendingCount: 0 };
  const $ = id => document.getElementById(id);
  const lang = () => localStorage.getItem("steamBookingLanguage") === "en" ? "en" : "lt";
  const t = (lt, en) => lang() === "en" ? en : lt;

  function isStaffProfile(profile) {
    return profile && (profile.role === "staff" || profile.role === "admin");
  }

  function showDashboard(show) {
    $("staff-login-panel").hidden = show;
    $("staff-dashboard").hidden = !show;
  }

  function actions(item) {
    if (item.status === "pending") {
      return `
        <button class="btn btn--ok btn--sm" data-id="${STEAM.esc(item.id)}" data-status="approved" type="button">Patvirtinti</button>
        <button class="btn btn--danger btn--sm" data-id="${STEAM.esc(item.id)}" data-status="rejected" type="button">${t("Atmesti", "Reject")}</button>`.replace("Patvirtinti", t("Patvirtinti", "Approve"));
    }
    return `<button class="btn btn--ghost btn--sm" data-id="${STEAM.esc(item.id)}" data-status="pending" type="button">${t("Grazinti i laukiamas", "Return to pending")}</button>`;
  }

  function render() {
    const pending = state.bookings.filter(item => item.status === "pending").length;
    const approved = state.bookings.filter(item => item.status === "approved").length;
    $("pending-badge").textContent = pending + " " + t("laukiama", "pending");
    $("metric-pending").textContent = pending;
    $("metric-approved").textContent = approved;
    $("metric-total").textContent = state.bookings.length;
    $("staff-status").textContent = state.profile ? t("Prisijungta kaip ", "Logged in as ") + (state.profile.teacher_name || state.profile.email) : t("Prisijunkite, kad valdytumete rezervacijas", "Sign in to manage bookings");
    $("staff-profile-line").textContent = state.profile ? `${state.profile.teacher_name || ""} | ${state.profile.email || ""}` : "";

    const status = $("filter-status").value;
    const date = $("filter-date").value;
    const q = $("filter-search").value.toLowerCase();
    const rows = state.bookings
      .filter(item => !status || item.status === status)
      .filter(item => !date || item.booking_date === date)
      .filter(item => !q || [item.school_name, item.teacher_name, item.teacher_contact, item.activity_title].join(" ").toLowerCase().includes(q));

    $("booking-list").innerHTML = rows.length
      ? rows.map(item => STEAM.bookingCard(item, { status: true, private: true, actions })).join("")
      : `<div class="empty">${t("Rezervacijų nerasta.", "No booking requests found.")}</div>`;
  }

  function notifyIfNeeded(newPendingCount) {
    if (state.lastPendingCount && newPendingCount > state.lastPendingCount && "Notification" in window && Notification.permission === "granted") {
      new Notification(t("Nauja STEAM rezervacija", "New STEAM booking request"), { body: t("Mokytojas pateikė naują rezervacijos prašymą.", "A teacher submitted a new booking request.") });
    }
    state.lastPendingCount = newPendingCount;
  }

  async function loadStaffData() {
    const profileResult = await STEAM.getMyProfile(state.user.id);
    if (profileResult.error) throw profileResult.error;
    state.profile = profileResult.data;
    if (!isStaffProfile(state.profile)) throw new Error(t("Si paskyra nera darbuotojo. Supabase profiles lenteleje nustatykite role = staff.", "This account is not staff. Set role = staff in profiles."));

    const bookingsResult = await STEAM.getAllBookings();
    if (bookingsResult.error) throw bookingsResult.error;
    state.bookings = bookingsResult.data || [];
    notifyIfNeeded(state.bookings.filter(item => item.status === "pending").length);
    showDashboard(true);
    render();
  }

  async function checkSession() {
    const sessionResult = await STEAM.client.auth.getSession();
    state.user = sessionResult.data.session ? sessionResult.data.session.user : null;
    if (state.user) {
      try {
        await loadStaffData();
      } catch (error) {
        STEAM.setMessage("login-message", error.message, false);
        showDashboard(false);
      }
    }
  }

  $("staff-login-form").addEventListener("submit", async event => {
    event.preventDefault();
    STEAM.setMessage("login-message", t("Jungiama...", "Signing in..."), true);
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    const result = await STEAM.client.auth.signInWithPassword({ email: data.email, password: data.password });
    if (result.error) return STEAM.setMessage("login-message", result.error.message, false);
    state.user = result.data.user;
    try {
      if ("Notification" in window && Notification.permission === "default") Notification.requestPermission();
      await loadStaffData();
      STEAM.setMessage("login-message", "", true);
    } catch (error) {
      STEAM.setMessage("login-message", error.message, false);
    }
  });

  $("signout-btn").addEventListener("click", async () => {
    await STEAM.client.auth.signOut();
    state.user = null;
    state.profile = null;
    state.bookings = [];
    showDashboard(false);
  });

  $("refresh-btn").addEventListener("click", () => loadStaffData().catch(error => alert(error.message)));
  ["filter-status", "filter-date", "filter-search"].forEach(id => $(id).addEventListener("input", render));
  window.addEventListener("steam-language-change", render);

  $("booking-list").addEventListener("click", async event => {
    const button = event.target.closest("button[data-status]");
    if (!button) return;
    button.disabled = true;
    const result = await STEAM.client.from("bookings").update({
      status: button.dataset.status,
      updated_at: new Date().toISOString()
    }).eq("id", button.dataset.id);
    if (result.error) alert(result.error.message);
    await loadStaffData();
  });

  checkSession();
  setInterval(() => {
    if (state.user && state.profile) loadStaffData().catch(() => {});
  }, 30000);
})();

