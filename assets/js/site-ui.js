(function () {
  const applyLanguage = (lang) => {
    const safeLang = lang === "en" ? "en" : "lt";
    document.documentElement.lang = safeLang;
    localStorage.setItem("steamBookingLanguage", safeLang);

    document.querySelectorAll("[data-lt][data-en]").forEach((node) => {
      const value = node.dataset[safeLang];
      if (node.dataset.i18nHtml === "true") {
        node.innerHTML = value;
      } else {
        node.textContent = value;
      }
    });

    document.querySelectorAll("[data-placeholder-lt][data-placeholder-en]").forEach((node) => {
      node.setAttribute("placeholder", safeLang === "en" ? node.dataset.placeholderEn : node.dataset.placeholderLt);
    });

    document.querySelectorAll("[data-lang-switch]").forEach((button) => {
      button.classList.toggle("active", button.dataset.langSwitch === safeLang);
      button.setAttribute("aria-pressed", String(button.dataset.langSwitch === safeLang));
    });

    window.dispatchEvent(new CustomEvent("steam-language-change", { detail: { lang: safeLang } }));
  };

  document.querySelectorAll("[data-lang-switch]").forEach((button) => {
    button.addEventListener("click", () => applyLanguage(button.dataset.langSwitch));
  });

  window.steamApplyLanguage = applyLanguage;
  applyLanguage(localStorage.getItem("steamBookingLanguage") || "lt");

  const galleryItems = document.querySelectorAll("#gallery .gallery figure");
  if (galleryItems.length) {
    const gallerySection = document.querySelector("#gallery");
    const galleryTrack = document.querySelector("#gallery .gallery");
    const revealGalleryItem = (item) => item.classList.add("is-visible");

    if (gallerySection && galleryTrack && !gallerySection.querySelector(".gallery-nav")) {
      const previousButton = document.createElement("button");
      const nextButton = document.createElement("button");

      previousButton.className = "gallery-nav gallery-nav--prev";
      nextButton.className = "gallery-nav gallery-nav--next";
      previousButton.type = "button";
      nextButton.type = "button";
      previousButton.setAttribute("aria-label", "Previous photo");
      nextButton.setAttribute("aria-label", "Next photo");
      previousButton.textContent = "\u2039";
      nextButton.textContent = "\u203A";

      previousButton.addEventListener("click", () => {
        galleryTrack.scrollBy({ left: -galleryTrack.clientWidth * 0.72, behavior: "smooth" });
      });

      nextButton.addEventListener("click", () => {
        galleryTrack.scrollBy({ left: galleryTrack.clientWidth * 0.72, behavior: "smooth" });
      });

      gallerySection.append(previousButton, nextButton);
    }

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle("is-visible", entry.isIntersecting);
        });
      }, {
        root: document.querySelector("#gallery .gallery"),
        threshold: 0.55
      });

      galleryItems.forEach((item) => observer.observe(item));
    } else {
      galleryItems.forEach(revealGalleryItem);
    }

    let galleryAutoTimer = null;
    const startGalleryAuto = () => {
      if (!galleryTrack || galleryAutoTimer) return;
      galleryAutoTimer = window.setInterval(() => {
        const atEnd = galleryTrack.scrollLeft + galleryTrack.clientWidth >= galleryTrack.scrollWidth - 12;
        galleryTrack.scrollTo({
          left: atEnd ? 0 : galleryTrack.scrollLeft + galleryTrack.clientWidth * 0.64,
          behavior: "smooth"
        });
      }, 4200);
    };

    const stopGalleryAuto = () => {
      if (!galleryAutoTimer) return;
      window.clearInterval(galleryAutoTimer);
      galleryAutoTimer = null;
    };

    galleryTrack?.addEventListener("mouseenter", stopGalleryAuto);
    galleryTrack?.addEventListener("mouseleave", startGalleryAuto);
    galleryTrack?.addEventListener("touchstart", stopGalleryAuto, { passive: true });
    galleryTrack?.addEventListener("touchend", () => window.setTimeout(startGalleryAuto, 3500), { passive: true });
    startGalleryAuto();
  }

  const motionTargets = document.querySelectorAll(".hero > div, main > .section, .panel, .card, .schedule-filters, .slot-card, .staff-card");
  if (motionTargets.length) {
    motionTargets.forEach((node) => node.classList.add("motion-reveal"));

    if ("IntersectionObserver" in window) {
      const motionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in-view");
            motionObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.14, rootMargin: "0px 0px -8% 0px" });

      motionTargets.forEach((node) => motionObserver.observe(node));
    } else {
      motionTargets.forEach((node) => node.classList.add("is-in-view"));
    }
  }

  const chatCopy = {
    lt: {
      open: "Pagalba",
      title: "STEAM pagalba",
      subtitle: "Greiti atsakymai apie rezervacijas.",
      placeholder: "Parašykite klausimą...",
      send: "Siųsti",
      greeting: "Sveiki. Galiu padėti su rezervacija, prisijungimu, laboratorijomis, užimtu laiku arba kontaktais.",
      quick: [
        ["Rezervacija", "Kaip rezervuoti veiklą?"],
        ["Paskyra", "Kaip susikurti paskyrą?"],
        ["Užimtas laikas", "Ką daryti, jei laikas užimtas?"],
        ["Kontaktai", "Kaip susisiekti su darbuotojais?"]
      ],
      answers: {
        booking: "Norint rezervuoti: prisijunkite arba susikurkite paskyrą, užpildykite profilio informaciją, pasirinkite datą, laiką, laboratoriją ir veiklą. Tada siųskite rezervacijos prašymą. Darbuotojai jį patvirtins arba atmes.",
        account: "Paskyrai reikia el. pašto ir slaptažodžio. Po registracijos profilio nustatymuose patikrinkite vardą, mokyklą ir telefono numerį.",
        unavailable: "Jei tas pats laikas ir laboratorija jau rezervuoti, sistema parodys, kad laikas nepasiekiamas. Pasirinkite kitą laiką arba kitą laboratoriją.",
        lab: "Pirmiausia pasirinkite laboratoriją. Tada veiklų sąraše bus rodomos tik tos veiklos, kurios tinka pasirinktai laboratorijai.",
        contact: "Svarbiam klausimui rašykite darbuotojams arba naudokite kontaktų puslapį. Kontaktai: https://paneveziosc.lt/en/contacts/",
        staff: "Darbuotojų puslapis skirtas patvirtinti arba atmesti mokytojų rezervacijas. Į jį turėtų patekti tik darbuotojai.",
        fallback: "Galiu padėti su rezervacija, prisijungimu, paskyra, laboratorijomis, užimtu laiku ir kontaktais. Jei klausimas skubus, susisiekite su darbuotojais."
      }
    },
    en: {
      open: "Help",
      title: "STEAM help",
      subtitle: "Quick answers about bookings.",
      placeholder: "Write a question...",
      send: "Send",
      greeting: "Hi. I can help with booking, login, laboratories, unavailable time, or contacts.",
      quick: [
        ["Booking", "How do I book an activity?"],
        ["Account", "How do I create an account?"],
        ["Busy time", "What if the time is already booked?"],
        ["Contacts", "How can I contact staff?"]
      ],
      answers: {
        booking: "To book: sign in or create an account, complete your profile, choose date, time, laboratory and activity, then send the booking request. Staff will approve or reject it.",
        account: "An account needs email and password. After registration, check your name, school and phone number in profile settings.",
        unavailable: "If the same time and laboratory are already booked, the system should show that the time is unavailable. Choose another time or laboratory.",
        lab: "Choose a laboratory first. Then the activity list should show only activities that belong to that laboratory.",
        contact: "For an important question, contact staff or use the contacts page: https://paneveziosc.lt/en/contacts/",
        staff: "The staff page is for approving or rejecting teacher booking requests. Only staff members should use it.",
        fallback: "I can help with booking, login, account, laboratories, unavailable time and contacts. If it is urgent, contact the staff."
      }
    }
  };

  const findChatAnswer = (message, lang) => {
    const text = message.toLowerCase();
    const answers = chatCopy[lang].answers;
    if (/rezerv|book|reserve|prašym|prasym/.test(text)) return answers.booking;
    if (/login|prisijung|paskyr|account|register|sign|profil|profile|slaptažod|slaptazod|password/.test(text)) return answers.account;
    if (/užimt|uzimt|busy|available|unavailable|same time|laikas|time/.test(text)) return answers.unavailable;
    if (/laborator|lab|veikl|activity/.test(text)) return answers.lab;
    if (/kontakt|contact|email|phone|telefon|staff|darbuotoj/.test(text)) return answers.contact;
    if (/approve|reject|patvirt|atmest|darbuotoj|staff/.test(text)) return answers.staff;
    return answers.fallback;
  };

  const createChat = () => {
    if (document.querySelector("[data-steam-chat]")) return;

    const chat = document.createElement("aside");
    chat.className = "steam-chat";
    chat.dataset.steamChat = "true";
    chat.innerHTML = `
      <button class="steam-chat__toggle" type="button" aria-expanded="false"></button>
      <section class="steam-chat__panel" aria-live="polite" aria-label="STEAM chat">
        <header class="steam-chat__header">
          <div>
            <strong data-chat-title></strong>
            <span data-chat-subtitle></span>
          </div>
          <button class="steam-chat__close" type="button" aria-label="Close chat">x</button>
        </header>
        <div class="steam-chat__messages" data-chat-messages></div>
        <div class="steam-chat__quick" data-chat-quick></div>
        <form class="steam-chat__form" data-chat-form>
          <input type="text" data-chat-input autocomplete="off" />
          <button type="submit" data-chat-send></button>
        </form>
      </section>
    `;

    document.body.appendChild(chat);

    const toggle = chat.querySelector(".steam-chat__toggle");
    const close = chat.querySelector(".steam-chat__close");
    const messages = chat.querySelector("[data-chat-messages]");
    const quick = chat.querySelector("[data-chat-quick]");
    const form = chat.querySelector("[data-chat-form]");
    const input = chat.querySelector("[data-chat-input]");

    const addMessage = (text, type = "bot") => {
      const item = document.createElement("p");
      item.className = `steam-chat__message steam-chat__message--${type}`;
      item.textContent = text;
      messages.appendChild(item);
      messages.scrollTop = messages.scrollHeight;
    };

    const setOpen = (open) => {
      chat.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
      if (open) setTimeout(() => input.focus(), 80);
    };

    const refreshLanguage = () => {
      const lang = document.documentElement.lang === "en" ? "en" : "lt";
      const copy = chatCopy[lang];
      toggle.textContent = copy.open;
      chat.querySelector("[data-chat-title]").textContent = copy.title;
      chat.querySelector("[data-chat-subtitle]").textContent = copy.subtitle;
      chat.querySelector("[data-chat-input]").setAttribute("placeholder", copy.placeholder);
      chat.querySelector("[data-chat-send]").textContent = copy.send;
      quick.innerHTML = "";
      copy.quick.forEach(([label, question]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.addEventListener("click", () => {
          addMessage(question, "user");
          addMessage(findChatAnswer(question, lang), "bot");
        });
        quick.appendChild(button);
      });
      if (!messages.children.length) addMessage(copy.greeting, "bot");
    };

    toggle.addEventListener("click", () => setOpen(!chat.classList.contains("open")));
    close.addEventListener("click", () => setOpen(false));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const value = input.value.trim();
      if (!value) return;
      const lang = document.documentElement.lang === "en" ? "en" : "lt";
      addMessage(value, "user");
      input.value = "";
      window.setTimeout(() => addMessage(findChatAnswer(value, lang), "bot"), 180);
    });

    window.addEventListener("steam-language-change", refreshLanguage);
    refreshLanguage();
  };

  createChat();

  document.querySelectorAll(".nav__links a, .nav__links button").forEach((item) => {
    item.addEventListener("click", () => {
      const nav = item.closest(".nav");
      const toggle = nav?.querySelector(".nav-toggle");
      nav?.classList.remove("open");
      toggle?.setAttribute("aria-expanded", "false");
    });
  });

  const widget = document.querySelector("[data-accessibility-widget]");
  if (!widget) return;

  const root = document.documentElement;
  const toggle = widget.querySelector("[data-a11y-toggle]");

  toggle?.addEventListener("click", () => {
    widget.classList.toggle("open");
  });

  widget.querySelectorAll("[data-a11y-action]").forEach((button) => {
    button.addEventListener("click", () => {
      const action = button.dataset.a11yAction;
      if (action === "reset") {
        root.classList.remove("a11y-large", "a11y-small", "a11y-gray", "a11y-contrast");
        return;
      }
      if (action === "large") {
        root.classList.toggle("a11y-large");
        root.classList.remove("a11y-small");
      }
      if (action === "small") {
        root.classList.toggle("a11y-small");
        root.classList.remove("a11y-large");
      }
      if (action === "gray") root.classList.toggle("a11y-gray");
      if (action === "contrast") root.classList.toggle("a11y-contrast");
    });
  });
})();

