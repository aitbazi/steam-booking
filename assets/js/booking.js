(function(){
  const state = { user: null, profile: null, labs: [], activities: [], myBookings: [], passwordRecovery: false };
  const $ = id => document.getElementById(id);
  const lang = () => localStorage.getItem("steamBookingLanguage") === "en" ? "en" : "lt";
  const t = (lt, en) => lang() === "en" ? en : lt;
  const hasRecoveryToken = () => {
    const urlText = window.location.hash + window.location.search;
    return /type=recovery|access_token=|refresh_token=|error_code=otp_expired|error=access_denied/i.test(urlText);
  };
  const hasRecoveryError = () => {
    const urlText = window.location.hash + window.location.search;
    return /error_code=otp_expired|error=access_denied|error_description=/i.test(urlText);
  };
  const authRedirectUrl = () => new URL("rezervacija.html", window.location.href).href;

  function fillSelect(select, rows, label, getText) {
    const current = select.value;
    select.innerHTML = `<option value="">${label}</option>` +
      rows.map(row => `<option value="${STEAM.esc(row.id)}">${STEAM.esc(getText(row))}</option>`).join("");
    select.value = rows.some(row => row.id === current) ? current : "";
  }

  function isProfileComplete(profile) {
    if (!profile) return false;
    const name = String(profile.teacher_name || "").trim();
    const school = String(profile.school_name || "").trim();
    const phone = String(profile.phone || "").trim();
    return Boolean(
      name &&
      school &&
      phone &&
      school !== "Nenurodyta mokykla" &&
      phone !== "Nenurodyta" &&
      !phone.includes("@")
    );
  }

  function setActivitySelectForLab() {
    const labId = $("booking-lab").value;
    const activitySelect = $("booking-activity");
    if (!labId) {
      fillSelect(activitySelect, [], t("Pirma pasirinkite laboratorija", "First choose a laboratory"), row => row.title);
      activitySelect.disabled = true;
      return;
    }
    const rows = state.activities.filter(item => item.laboratory_id === labId);
    fillSelect(activitySelect, rows, t("Pasirinkite veikla", "Choose activity"), row => row.title);
    activitySelect.disabled = false;
  }

  function safeFileName(name) {
    return String(name || "avatar")
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function withTimeout(promise, seconds, message) {
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), seconds * 1000);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
  }

  function oauthProfileDefaults() {
    const metadata = state.user && state.user.user_metadata ? state.user.user_metadata : {};
    const email = state.user && state.user.email ? state.user.email : "";
    return {
      email,
      teacher_name: metadata.teacher_name || metadata.full_name || metadata.name || email || "Mokytojas",
      school_name: metadata.school_name || metadata.school || "Nenurodyta mokykla",
      phone: metadata.phone || email || "Nenurodyta",
      avatar_url: metadata.avatar_url || metadata.picture || "",
      role: "teacher"
    };
  }

  async function restoreSessionFromUrl() {
    const hashText = window.location.hash ? window.location.hash.slice(1) : "";
    const params = new URLSearchParams(hashText);
    const accessToken = params.get("access_token");
    const refreshToken = params.get("refresh_token");

    if (!accessToken || !refreshToken) return null;

    const result = await STEAM.client.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken
    });
    if (result.error) throw result.error;

    state.passwordRecovery = params.get("type") === "recovery" || state.passwordRecovery;
    window.history.replaceState({}, document.title, window.location.pathname);
    return result.data.session;
  }

  function renderAuth() {
    const showPasswordReset = state.passwordRecovery && !!state.user;
    $("auth-panel").hidden = !!state.user || showPasswordReset;
    const resetPanel = $("password-reset-panel");
    if (resetPanel) resetPanel.hidden = !showPasswordReset;
    $("teacher-panel").hidden = !state.user || showPasswordReset;
    if (state.user && !showPasswordReset) renderTeacher();
  }

  function renderTeacher() {
    if (!state.user) return;
    const isStaff = state.profile && (state.profile.role === "staff" || state.profile.role === "admin");
    $("teacher-name").textContent = state.profile ? state.profile.teacher_name || state.user.email : state.user.email;
    $("teacher-info").textContent = isStaff
      ? t("Tai darbuotojo paskyra. Rezervacijoms naudokite mokytojo paskyrą.", "This is a staff account. Use a teacher account for bookings.")
      : (state.profile ? `${state.profile.school_name || ""} | ${state.profile.phone || ""}` : t("Profilis nerastas", "Profile missing"));
    const complete = isProfileComplete(state.profile);
    $("booking-form").hidden = isStaff || !complete;
    const profileNotice = $("profile-notice");
    if (profileNotice) {
      profileNotice.hidden = isStaff || complete;
      profileNotice.textContent = complete ? "" : t("Uzbaikite profili: vardas, mokykla ir kontaktinis telefonas yra privalomi pries rezervuojant.", "Complete your profile: name, school, and contact phone are required before booking.");
    }
    const profileDetails = $("account-settings");
    if (profileDetails && !complete && !isStaff) profileDetails.open = true;
    $("my-bookings").innerHTML = state.myBookings.length
      ? state.myBookings.map(item => STEAM.bookingCard(item, { status: true })).join("")
      : `<div class="empty">${t("Rezervacijų dar nėra.", "No bookings yet.")}</div>`;

    const profileName = $("profile-name");
    if (profileName && state.profile) {
      $("profile-name").value = state.profile.teacher_name || "";
      $("profile-school").value = state.profile.school_name || "";
      $("profile-phone").value = state.profile.phone || "";
      $("profile-email").value = state.profile.email || state.user.email || "";
      const avatarField = $("profile-avatar");
      if (avatarField) avatarField.value = state.profile.avatar_url || "";
      const avatarPreview = $("profile-avatar-preview");
      if (avatarPreview) {
        avatarPreview.style.backgroundImage = state.profile.avatar_url ? `url("${state.profile.avatar_url}")` : "";
        avatarPreview.textContent = state.profile.avatar_url ? "" : (state.profile.teacher_name || state.user.email || "M").slice(0, 1).toUpperCase();
      }
      $("profile-password").value = "";
    }
  }

  async function loadProfileAndBookings() {
    let profile = await STEAM.getMyProfile(state.user.id);
    if (profile.error && profile.error.code !== "PGRST116") throw profile.error;
    if (!profile.data) {
      const defaults = oauthProfileDefaults();
      const created = await STEAM.client.from("profiles").insert({
        id: state.user.id,
        ...defaults
      }).select("*").single();
      if (created.error) throw created.error;
      profile = created;
    } else {
      const defaults = oauthProfileDefaults();
      const fixedProfile = {
        email: profile.data.email || defaults.email,
        teacher_name: profile.data.teacher_name || defaults.teacher_name,
        school_name: profile.data.school_name || defaults.school_name,
          phone: profile.data.phone || defaults.phone,
          avatar_url: profile.data.avatar_url || defaults.avatar_url,
          role: profile.data.role || "teacher"
        };

      if (
        fixedProfile.email !== profile.data.email ||
        fixedProfile.teacher_name !== profile.data.teacher_name ||
        fixedProfile.school_name !== profile.data.school_name ||
          fixedProfile.phone !== profile.data.phone ||
          fixedProfile.avatar_url !== profile.data.avatar_url ||
          fixedProfile.role !== profile.data.role
      ) {
        const updated = await STEAM.client
          .from("profiles")
          .update(fixedProfile)
          .eq("id", state.user.id)
          .select("*")
          .single();
        if (updated.error) throw updated.error;
        profile = updated;
      }
    }
    state.profile = profile.data;

    const bookings = await STEAM.getMyBookings(state.user.id);
    if (bookings.error) throw bookings.error;
    state.myBookings = bookings.data || [];
    renderTeacher();
  }

  async function loadSession() {
    const recoveredSession = await restoreSessionFromUrl();
    const result = await STEAM.client.auth.getSession();
    state.user = recoveredSession ? recoveredSession.user : (result.data.session ? result.data.session.user : null);
    if (state.user && !state.passwordRecovery) await loadProfileAndBookings();
    renderAuth();
    if (!state.user && hasRecoveryError()) {
      if (typeof window.setAuthMode === "function") window.setAuthMode("reset");
      STEAM.setMessage(
        "reset-request-msg",
        t("Slaptažodžio atkūrimo nuoroda nebegalioja. Įveskite el. paštą ir išsiųskite naują nuorodą.", "The password reset link is expired. Enter your email and send a new link."),
        false
      );
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }

  $("booking-lab").addEventListener("change", setActivitySelectForLab);

  $("signup-form").addEventListener("submit", async event => {
    event.preventDefault();
    STEAM.setMessage("signup-msg", t("Kuriama paskyra...", "Creating account..."), true);
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    const result = await STEAM.client.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        emailRedirectTo: authRedirectUrl(),
        data: {
          role: "teacher",
          teacher_name: data.teacher_name,
          school_name: data.school_name,
          phone: data.phone
        }
      }
    });
    if (result.error) return STEAM.setMessage("signup-msg", result.error.message, false);
    if (!result.data.session) return STEAM.setMessage("signup-msg", t("Paskyra sukurta. Dabar galite prisijungti su el. paštu ir slaptažodžiu.", "Account created. You can now sign in with your email and password."), true);
    state.user = result.data.user;
    await loadProfileAndBookings();
    renderAuth();
    STEAM.setMessage("signup-msg", t("Paskyra sukurta.", "Account created."), true);
  });

  $("signin-form").addEventListener("submit", async event => {
    event.preventDefault();
    STEAM.setMessage("signin-msg", t("Jungiama...", "Signing in..."), true);
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    const result = await STEAM.client.auth.signInWithPassword({ email: data.email, password: data.password });
    if (result.error) return STEAM.setMessage("signin-msg", result.error.message, false);
    state.user = result.data.user;
    await loadProfileAndBookings();
    renderAuth();
    STEAM.setMessage("signin-msg", "", true);
  });

  $("reset-request-form").addEventListener("submit", async event => {
    event.preventDefault();
    STEAM.setMessage("reset-request-msg", t("Siunčiama atkūrimo nuoroda...", "Sending reset link..."), true);
    const data = Object.fromEntries(new FormData(event.currentTarget).entries());
    const redirectTo = authRedirectUrl();
    const result = await STEAM.client.auth.resetPasswordForEmail(data.email, { redirectTo });
    if (result.error) return STEAM.setMessage("reset-request-msg", result.error.message, false);
    STEAM.setMessage(
      "reset-request-msg",
      t("Jei paskyra yra, į el. paštą išsiųsta slaptažodžio keitimo nuoroda.", "If the account exists, a password reset link has been sent."),
      true
    );
  });

  $("new-password-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');
    const originalButtonText = submitButton ? submitButton.textContent : "";
    const data = Object.fromEntries(new FormData(form).entries());

    if (data.password !== data.password_repeat) {
      return STEAM.setMessage("new-password-msg", t("Slaptažodžiai nesutampa.", "Passwords do not match."), false);
    }

    try {
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = t("Saugoma...", "Saving...");
      }
      STEAM.setMessage("new-password-msg", t("Saugomas naujas slaptažodis...", "Saving new password..."), true);
      const result = await withTimeout(
        STEAM.client.auth.updateUser({ password: data.password }),
        12,
        t("Slaptažodžio keitimas užtruko per ilgai. Bandykite dar kartą.", "Password update is taking too long. Try again.")
      );
      if (result.error) throw result.error;
      state.passwordRecovery = false;
      form.reset();
      window.history.replaceState({}, document.title, window.location.pathname);
      state.user = result.data.user || state.user;
      await loadProfileAndBookings();
      renderAuth();
      STEAM.setMessage("profile-msg", t("Slaptažodis pakeistas saugiai.", "Password changed securely."), true);
    } catch (error) {
      STEAM.setMessage("new-password-msg", error.message || t("Nepavyko pakeisti slaptažodžio.", "Could not change password."), false);
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = originalButtonText;
      }
    }
  });

  $("signout-btn").addEventListener("click", async () => {
    await STEAM.client.auth.signOut();
    state.user = null;
    state.profile = null;
    state.myBookings = [];
    renderAuth();
  });

  const profileForm = $("profile-form");
  const profileAvatarFile = $("profile-avatar-file");
  if (profileAvatarFile) profileAvatarFile.addEventListener("change", () => {
    const file = profileAvatarFile.files && profileAvatarFile.files[0];
    const preview = $("profile-avatar-preview");
    if (!file || !preview) return;
    preview.style.backgroundImage = `url("${URL.createObjectURL(file)}")`;
    preview.textContent = "";
  });

  if (profileForm) profileForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!state.user || !state.profile) return STEAM.setMessage("profile-msg", t("Prisijunkite pirmiausia.", "Sign in first."), false);

    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');
    const originalButtonText = submitButton ? submitButton.textContent : "";
    const data = Object.fromEntries(new FormData(form).entries());
    const clean = value => String(value || "").trim();
    let avatarWarning = "";

    try {
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = t("Saugoma...", "Saving...");
      }

      const profileUpdate = {
        teacher_name: clean(data.teacher_name),
        school_name: clean(data.school_name),
        phone: clean(data.phone),
        email: clean(data.email),
        avatar_url: clean(data.avatar_url)
      };

      if (!profileUpdate.teacher_name || !profileUpdate.school_name || !profileUpdate.phone || !profileUpdate.email) {
        throw new Error(t("Uzpildykite varda, mokykla, telefona ir el. pasta.", "Fill name, school, phone, and email."));
      }

      const avatarFile = $("profile-avatar-file") && $("profile-avatar-file").files ? $("profile-avatar-file").files[0] : null;
      if (avatarFile) {
        try {
          const filePath = `${state.user.id}/${Date.now()}-${safeFileName(avatarFile.name)}`;
          const upload = await withTimeout(
            STEAM.client.storage.from("avatars").upload(filePath, avatarFile, { upsert: true }),
            20,
            t("Nuotrauka keliama per ilgai. Bandykite dar karta.", "Photo upload is taking too long. Try again.")
          );
          if (upload.error) throw upload.error;
          const publicUrl = STEAM.client.storage.from("avatars").getPublicUrl(filePath);
          profileUpdate.avatar_url = publicUrl.data.publicUrl;
        } catch (avatarError) {
          avatarWarning = " " + t("Nuotrauka neissaugota, bet paskyros duomenys issaugoti.", "Photo was not saved, but account details were saved.");
        }
      }

      const updatedProfile = await withTimeout(
        STEAM.client.from("profiles").update(profileUpdate).eq("id", state.user.id).select("*").single(),
        12,
        t("Paskyros duomenys saugomi per ilgai. Bandykite dar karta.", "Account details are taking too long to save. Try again.")
      );
      if (updatedProfile.error) throw updatedProfile.error;

      const authUpdate = {};
      if (data.email && data.email !== state.user.email) authUpdate.email = data.email;
      if (data.password) authUpdate.password = data.password;

      if (Object.keys(authUpdate).length) {
        try {
          const authResult = await withTimeout(
            STEAM.client.auth.updateUser(authUpdate),
            12,
            t("Prisijungimo duomenys saugomi per ilgai. Bandykite dar karta.", "Login details are taking too long to save. Try again.")
          );
          if (authResult.error) throw authResult.error;
        } catch (authError) {
          avatarWarning += " " + t("El. pasto arba slaptazodzio pakeitimas nepavyko, bet profilis issaugotas.", "Email or password change failed, but profile was saved.");
        }
      }

      state.profile = updatedProfile.data;
      if (data.password) $("profile-password").value = "";
      const avatarInput = $("profile-avatar-file");
      if (avatarInput) avatarInput.value = "";
      renderTeacher();
      STEAM.setMessage("profile-msg", data.email !== state.user.email
        ? t("Issaugota. Jei keitete el. pasta, patvirtinkite nauja adresa email zinuteje.", "Saved. If you changed email, confirm the new address in your inbox.")
        : t("Paskyra issaugota.", "Account saved.") + avatarWarning, true);
    } catch (error) {
      STEAM.setMessage("profile-msg", error.message || t("Nepavyko issaugoti paskyros.", "Could not save account."), false);
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = originalButtonText;
      }
    }
  });

  $("booking-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!state.user || !state.profile) return STEAM.setMessage("booking-msg", t("Prisijunkite pirmiausia.", "Sign in first."), false);
    if (state.profile.role === "staff" || state.profile.role === "admin") return STEAM.setMessage("booking-msg", t("Darbuotojo paskyra negali kurti mokytojo rezervacijų.", "A staff account cannot create teacher bookings."), false);
    if (!isProfileComplete(state.profile)) {
      const profileDetails = $("account-settings");
      if (profileDetails) profileDetails.open = true;
      return STEAM.setMessage("booking-msg", t("Pirma uzbaikite profili: vardas, mokykla ir kontaktinis telefonas.", "First complete your profile: name, school, and contact phone."), false);
    }

    const form = event.currentTarget;
    const submitButton = form.querySelector('button[type="submit"]');
    const originalButtonText = submitButton ? submitButton.textContent : "";

    const data = Object.fromEntries(new FormData(form).entries());
    const start = STEAM.normalizeTime(data.start_time);
    if (!start) return STEAM.setMessage("booking-msg", t("Laikas turi buti pvz. 8 arba 08:45.", "Time must look like 8 or 08:45."), false);

    const activity = state.activities.find(item => item.id === data.activity_id);
    const safeSchool = state.profile.school_name || "Nenurodyta mokykla";
    const safeTeacher = state.profile.teacher_name || state.user.email || "Mokytojas";
    const safeContact = state.profile.phone || state.profile.email || state.user.email || "Nenurodyta";
    const payload = {
      teacher_id: state.user.id,
      school_name: safeSchool,
      teacher_name: safeTeacher,
      teacher_contact: safeContact,
      booking_date: data.booking_date,
      start_time: start,
      laboratory_id: data.laboratory_id,
      activity_id: data.activity_id || null,
      activity_title: activity ? activity.title : "Veikla",
      class_name: data.class_name || null,
      students_count: data.students_count ? Number(data.students_count) : null,
      status: "pending",
      public_note: data.public_note || null
    };

    try {
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = t("Saugoma...", "Saving...");
      }

      STEAM.setMessage("booking-msg", t("Saugoma rezervacija...", "Saving booking..."), true);
      const result = await withTimeout(
        STEAM.client.from("bookings").insert(payload).select("id").single(),
        15,
        t("Saugoma per ilgai. Patikrinkite interneto rysi ir pabandykite dar karta.", "Saving is taking too long. Check your internet connection and try again.")
      );

      if (result.error) {
        if (result.error.code === "23505") {
          STEAM.setMessage("booking-msg", t("Sis laikas jau uzimtas pasirinktai laboratorijai.", "This time is already booked for the selected laboratory."), false);
          return;
        }
        STEAM.setMessage("booking-msg", result.error.message, false);
        return;
      }

      form.reset();
      fillSelect($("booking-lab"), state.labs, t("Pasirinkite laboratorija", "Choose laboratory"), row => row.name);
      setActivitySelectForLab();
      STEAM.setMessage("booking-msg", t("Rezervacijos prašymas išsiųstas. Galite pildyti kitą rezervaciją.", "Booking request sent. You can fill another booking."), true);

      try {
        await withTimeout(loadProfileAndBookings(), 10, t("Rezervacija išsaugota, bet sąrašas dar neatsinaujino. Atnaujinkite puslapį.", "Booking saved, but the list did not refresh yet. Refresh the page."));
      } catch (refreshError) {
        STEAM.setMessage("booking-msg", refreshError.message, true);
      }
    } catch (error) {
      STEAM.setMessage("booking-msg", error.message || t("Nepavyko issaugoti rezervacijos.", "Could not save booking."), false);
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = originalButtonText;
      }
    }
  });

  (async function init() {
    try {
      state.passwordRecovery = hasRecoveryToken();
      STEAM.client.auth.onAuthStateChange((event, session) => {
        if (event === "PASSWORD_RECOVERY") {
          state.passwordRecovery = true;
          state.user = session ? session.user : state.user;
          renderAuth();
        }
      });
      const [labs, activities] = await Promise.all([STEAM.getLabs(), STEAM.getActivities()]);
      if (labs.error) throw labs.error;
      if (activities.error) throw activities.error;
      state.labs = labs.data || [];
      state.activities = activities.data || [];
      fillSelect($("booking-lab"), state.labs, t("Pasirinkite laboratorija", "Choose laboratory"), row => row.name);
      setActivitySelectForLab();
      await loadSession();
    } catch (error) {
      STEAM.setMessage("signin-msg", t("Nepavyko ikelti: ", "Could not load: ") + error.message, false);
    }
  })();

  window.addEventListener("steam-language-change", () => {
    fillSelect($("booking-lab"), state.labs, t("Pasirinkite laboratorija", "Choose laboratory"), row => row.name);
    setActivitySelectForLab();
    renderTeacher();
  });
})();

