(async function(){
  const state = { labs: [], bookings: [] };
  const $ = id => document.getElementById(id);

  function fillLabs() {
    $("public-lab").innerHTML = '<option value="">Visos laboratorijos</option>' +
      state.labs.map(lab => `<option value="${STEAM.esc(lab.id)}">${STEAM.esc(lab.name)}</option>`).join("");
  }

  function render() {
    const date = $("public-date").value;
    const lab = $("public-lab").value;
    const q = $("public-search").value.toLowerCase();

    const rows = state.bookings
      .filter(item => !date || item.booking_date === date)
      .filter(item => !lab || item.laboratory_id === lab)
      .filter(item => !q || [item.school_name, item.activity_title].join(" ").toLowerCase().includes(q));

    $("public-count").textContent = rows.length;
    $("public-list").innerHTML = rows.length
      ? rows.map(item => STEAM.bookingCard(item)).join("")
      : '<div class="empty">Patvirtintu veiklu nerasta.</div>';
  }

  ["public-date", "public-lab", "public-search"].forEach(id => $(id).addEventListener("input", render));
  $("public-clear").addEventListener("click", () => {
    $("public-date").value = "";
    $("public-lab").value = "";
    $("public-search").value = "";
    render();
  });

  try {
    const [labs, bookings] = await Promise.all([STEAM.getLabs(), STEAM.getApprovedBookings()]);
    if (labs.error) throw labs.error;
    if (bookings.error) throw bookings.error;
    state.labs = labs.data || [];
    state.bookings = bookings.data || [];
    fillLabs();
    render();
  } catch (error) {
    $("public-list").innerHTML = `<div class="empty">Could not load: ${STEAM.esc(error.message)}</div>`;
  }
})();

