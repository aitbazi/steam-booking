(function(){
  const cfg = window.STEAM_CONFIG;
  const client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true
    }
  });

  function esc(value) {
    return String(value || "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    }[c]));
  }

  function formatDate(value) {
    if (!value) return tr("Data nenurodyta", "No date");
    return new Date(value + "T00:00:00").toLocaleDateString(getLanguage() === "en" ? "en-GB" : "lt-LT", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long"
    });
  }

  function normalizeTime(value) {
    let raw = String(value || "")
      .trim()
      .toLowerCase()
      .replace("val.", "")
      .replace("val", "")
      .replace(".", ":");

    if (/^\d{1,2}$/.test(raw)) raw += ":00";

    const match = raw.match(/^(\d{1,2}):(\d{1,2})$/);
    if (!match) return "";

    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return "";

    return String(hours).padStart(2, "0") + ":" + String(minutes).padStart(2, "0");
  }

  function setMessage(id, text, good) {
    const element = document.getElementById(id);
    if (!element) return;
    element.textContent = text || "";
    element.className = "message " + (text ? (good ? "good" : "bad") : "");
  }

  function getLanguage() {
    return localStorage.getItem("steamBookingLanguage") === "en" ? "en" : "lt";
  }

  function tr(lt, en) {
    return getLanguage() === "en" ? en : lt;
  }

  function bookingCard(item, options = {}) {
    const labName = item.laboratories && item.laboratories.name ? item.laboratories.name : "";
    const status = options.status ? `<span class="badge badge--${esc(item.status)}">${esc(item.status)}</span>` : "";
    const privateBlock = options.private ? `
      <div class="slot-card__private">
        <strong>${tr("Mokytojas", "Teacher")}:</strong> ${esc(item.teacher_name)}<br>
        <strong>${tr("Kontaktas", "Contact")}:</strong> ${esc(item.teacher_contact)}<br>
        <strong>${tr("Pastaba", "Note")}:</strong> ${esc(item.public_note || tr("Pastabos nera", "No note"))}
      </div>` : "";
    const actions = options.actions ? `<div class="slot-card__actions">${options.actions(item)}</div>` : "";

    return `
      <article class="card slot-card">
        <div class="slot-card__top">
          <span class="slot-card__date">${esc(formatDate(item.booking_date))} Â· ${esc((item.start_time || "").slice(0, 5))}</span>
          ${status}
        </div>
        <div class="slot-card__lab">${esc(labName || item.school_name || "")}</div>
        <div class="slot-card__meta">${esc(item.activity_title || tr("Veikla", "Activity"))}</div>
        <div class="slot-card__meta">${esc(item.school_name || "")} Â· ${esc(item.class_name || "")} Â· ${esc(item.students_count || "")} ${tr("mok.", "students")}</div>
          ${privateBlock}
        ${actions}
      </article>`;
  }

  async function getLabs() {
    return client.from("laboratories").select("*").eq("active", true).order("name");
  }

  async function getActivities() {
    return client.from("activities").select("*").eq("active", true).order("title");
  }

  async function getApprovedBookings() {
    return client
      .from("bookings")
      .select("id,booking_date,start_time,school_name,laboratory_id,activity_title,class_name,students_count,laboratories(name)")
      .eq("status", "approved")
      .order("booking_date", { ascending: true })
      .order("start_time", { ascending: true });
  }

  async function getMyProfile(userId) {
    return client.from("profiles").select("*").eq("id", userId).single();
  }

  async function getMyBookings(userId) {
    return client
      .from("bookings")
      .select("*,laboratories(name)")
      .eq("teacher_id", userId)
      .order("created_at", { ascending: false });
  }

  async function getAllBookings() {
    return client
      .from("bookings")
      .select("*,laboratories(name)")
      .order("created_at", { ascending: false });
  }

  window.STEAM = {
    client,
    esc,
    formatDate,
    normalizeTime,
    setMessage,
    tr,
    bookingCard,
    getLabs,
    getActivities,
    getApprovedBookings,
    getMyProfile,
    getMyBookings,
    getAllBookings
  };
})();

