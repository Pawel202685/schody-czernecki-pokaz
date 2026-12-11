/* Rdzeń strony: wspólne narzędzia i zachowania. Ładowany jako pierwszy.
   Publiczne API dla scen: window.Czernecki (opis w generator/BRIEF.md). */
(() => {
  "use strict";
  const html = document.documentElement;
  const $ = (s, o = document) => o.querySelector(s);
  const $$ = (s, o = document) => [...o.querySelectorAll(s)];
  const spokojnie = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mapuj = (x, a, b, c = 0, d = 1) => lerp(c, d, clamp((x - a) / (b - a)));
  const zl = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, " ") + " zł";
  const el = (nazwa, atrybuty = {}, tekst = "") => {
    const e = document.createElement(nazwa);
    Object.entries(atrybuty).forEach(([k, v]) => e.setAttribute(k, v));
    if (tekst) e.textContent = tekst;
    return e;
  };

  /* ---------- pętla przewijania: jedno requestAnimationFrame dla wszystkich ---------- */
  const sluchacze = new Set();
  let zaplanowane = false;
  const tik = () => {
    zaplanowane = false;
    const stan = { y: scrollY, vh: innerHeight, vw: innerWidth };
    sluchacze.forEach((f) => { try { f(stan); } catch (b) { console.error(b); } });
  };
  const popros = () => { if (!zaplanowane) { zaplanowane = true; requestAnimationFrame(tik); } };
  addEventListener("scroll", popros, { passive: true });
  addEventListener("resize", popros);
  const naRuch = (f) => { sluchacze.add(f); popros(); return () => sluchacze.delete(f); };

  /* Postęp sceny 0..1.
     tryb "przypieta": element jest wysoki, a w środku ma position:sticky;
                       0 = góra elementu dotyka góry okna, 1 = dół elementu dotyka dołu okna.
     tryb "przelot":   0 = element wchodzi od dołu okna, 1 = wychodzi górą. */
  const postep = (element, f, tryb = "przypieta") => naRuch(({ vh }) => {
    const r = element.getBoundingClientRect();
    const p = tryb === "przelot"
      ? (vh - r.top) / (vh + r.height)
      : -r.top / Math.max(1, r.height - vh);
    f(clamp(p), { r, vh, widoczna: r.bottom > 0 && r.top < vh });
  });

  /* ---------- wejścia przy przewijaniu ---------- */
  const widok = new IntersectionObserver((wpisy) => {
    wpisy.forEach((w) => {
      if (!w.isIntersecting) return;
      w.target.classList.add("widac");
      widok.unobserve(w.target);
    });
  }, { rootMargin: "0px 0px -9% 0px", threshold: 0.08 });
  const obserwuj = (korzen = document) => {
    $$("[data-kaskada]", korzen).forEach((rodzic) => {
      $$("[data-wejscie]", rodzic).forEach((d, i) => { if (!d.style.getPropertyValue("--i")) d.style.setProperty("--i", i); });
    });
    $$("[data-wejscie]", korzen).forEach((e) => widok.observe(e));
  };

  /* ---------- liczniki: <span data-licznik="30" data-przed="" data-po="+"> ---------- */
  const liczniki = new IntersectionObserver((wpisy) => {
    wpisy.forEach((w) => {
      if (!w.isIntersecting) return;
      liczniki.unobserve(w.target);
      const cel = Number(w.target.dataset.licznik);
      const po = w.target.dataset.po || "";
      const przed = w.target.dataset.przed || "";
      if (spokojnie) { w.target.textContent = przed + cel + po; return; }
      const start = performance.now();
      const krok = (t) => {
        const p = clamp((t - start) / 1500);
        w.target.textContent = przed + Math.round(cel * (1 - Math.pow(1 - p, 4))) + po;
        if (p < 1) requestAnimationFrame(krok);
      };
      requestAnimationFrame(krok);
    });
  }, { threshold: 0.6 });

  /* ---------- światło pod kursorem: [data-swiatlo] dostaje --mx i --my (piksele) ---------- */
  const swiatlo = (korzen = document) => $$("[data-swiatlo]", korzen).forEach((e) => {
    e.addEventListener("pointermove", (z) => {
      const r = e.getBoundingClientRect();
      e.style.setProperty("--mx", `${z.clientX - r.left}px`);
      e.style.setProperty("--my", `${z.clientY - r.top}px`);
    });
  });

  /* ---------- paralaksa: [data-paralaksa="0.12"] przesuwa element w pionie ---------- */
  const paralaksa = () => {
    const elementy = $$("[data-paralaksa]");
    if (!elementy.length || spokojnie) return;
    naRuch(({ vh }) => elementy.forEach((e) => {
      const r = e.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      const srodek = (r.top + r.height / 2 - vh / 2) / vh;
      e.style.transform = `translate3d(0, ${(srodek * Number(e.dataset.paralaksa) * 100).toFixed(2)}%, 0)`;
    }));
  };

  /* ---------- góra strony i menu ---------- */
  const gora = $("[data-gora]");
  const oddzwon = $(".oddzwon");
  if (gora) naRuch(({ y, vh }) => {
    gora.classList.toggle("gora--tlo", y > 28);
    if (oddzwon) oddzwon.classList.toggle("widac", y > vh * 0.7 && y + vh < html.scrollHeight - 260);
  });
  const hamburger = $(".hamburger");
  const menu = $("#menu-mobilne");
  if (hamburger && menu) {
    const ustaw = (otwarte) => {
      hamburger.setAttribute("aria-expanded", String(otwarte));
      menu.classList.toggle("otwarte", otwarte);
      menu.toggleAttribute("inert", !otwarte);
      html.style.overflow = otwarte ? "hidden" : "";
    };
    $$(".menu-glowne a", menu).forEach((a, i) => a.style.setProperty("--i", i));
    menu.toggleAttribute("inert", true);
    hamburger.addEventListener("click", () => ustaw(hamburger.getAttribute("aria-expanded") !== "true"));
    menu.addEventListener("click", (z) => { if (z.target.closest("a")) ustaw(false); });
    document.addEventListener("keydown", (z) => {
      if (z.key === "Escape" && menu.classList.contains("otwarte")) { ustaw(false); hamburger.focus(); }
    });
  }

  /* ---------- okna dialogowe: [data-otworz="id"] otwiera <dialog id>, [data-zamknij] zamyka ---------- */
  const otworzModal = (id) => {
    const d = document.getElementById(id);
    if (d && typeof d.showModal === "function" && !d.open) d.showModal();
    return d;
  };
  document.addEventListener("click", (z) => {
    const o = z.target.closest("[data-otworz]");
    if (o) { z.preventDefault(); otworzModal(o.dataset.otworz); return; }
    const c = z.target.closest("[data-zamknij]");
    if (c) { const d = c.closest("dialog"); if (d) d.close(); return; }
    if (z.target instanceof HTMLDialogElement && z.target.classList.contains("modal")) z.target.close();
  });

  /* ---------- formularze pokazowe: <form data-pokaz> niczego nie wysyła ----------
     Po wysłaniu ukrywa formularz i pokazuje sąsiedni element .dziekujemy;
     element [data-numer] dostaje wpisany numer telefonu. */
  document.addEventListener("submit", (z) => {
    const f = z.target.closest("form[data-pokaz]");
    if (!f) return;
    z.preventDefault();
    const obszar = f.closest("[data-formularz]") || f.parentElement;
    const dzieki = $(".dziekujemy", obszar);
    if (!dzieki) return;
    const tel = $("input[type=tel]", f);
    const numer = $("[data-numer]", dzieki);
    if (numer && tel) numer.textContent = tel.value.trim();
    f.hidden = true;
    dzieki.hidden = false;
    dzieki.setAttribute("tabindex", "-1");
    dzieki.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent("czernecki:wyslano", { detail: { formularz: f } }));
  });

  /* ---------- kurtyna: płynne wejście i wyjście ze strony ---------- */
  const pokaz = () => { html.classList.remove("wyjscie", "wyjscie-start"); html.classList.add("gotowe"); };
  if (document.readyState === "complete") requestAnimationFrame(pokaz);
  else addEventListener("load", () => requestAnimationFrame(pokaz));
  setTimeout(pokaz, 2400);
  addEventListener("pageshow", (z) => { if (z.persisted) pokaz(); });
  document.addEventListener("click", (z) => {
    const a = z.target.closest("a[href]");
    if (!a || z.defaultPrevented || z.button !== 0 || z.metaKey || z.ctrlKey || z.shiftKey || z.altKey) return;
    if (a.target || a.hasAttribute("download") || a.dataset.bezKurtyny !== undefined) return;
    const adres = new URL(a.href, location.href);
    if (!/^(file|https?):$/.test(adres.protocol) || adres.host !== location.host) return;
    if (adres.pathname === location.pathname && adres.search === location.search) return;
    if (spokojnie) return;
    z.preventDefault();
    html.classList.add("wyjscie-start");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      html.classList.remove("wyjscie-start", "gotowe");
      html.classList.add("wyjscie");
      setTimeout(() => { location.href = a.href; }, 430);
    }));
  });

  /* ---------- start ---------- */
  const start = () => {
    obserwuj();
    swiatlo();
    paralaksa();
    $$("[data-licznik]").forEach((e) => liczniki.observe(e));
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  window.Czernecki = { $, $$, el, clamp, lerp, mapuj, zl, naRuch, postep, obserwuj, otworzModal, spokojnie };
})();


/* ===== s-hero.js ===== */
;(function () {
try {
/* Hero: lekka głębia. Tło przesuwa się za kursorem i przy przewijaniu. */
const { $, naRuch, clamp, spokojnie } = window.Czernecki;
const hero = $("[data-hero]");
if (hero && !spokojnie) {
  const kadr = $(".hero-kadr", hero);
  const tresc = $(".hero-kolumna", hero);
  const szeroki = matchMedia("(min-width: 761px)");
  hero.addEventListener("pointermove", (z) => {
    if (!szeroki.matches) return;
    const r = hero.getBoundingClientRect();
    hero.style.setProperty("--px", ((z.clientX - r.left) / r.width * 2 - 1).toFixed(3));
    hero.style.setProperty("--py", ((z.clientY - r.top) / r.height * 2 - 1).toFixed(3));
  });
  hero.addEventListener("pointerleave", () => { hero.style.setProperty("--px", 0); hero.style.setProperty("--py", 0); });
  naRuch(({ y, vh }) => {
    if (!szeroki.matches) { kadr.style.transform = ""; tresc.style.cssText = ""; return; }
    const p = clamp(y / vh);
    if (y > vh * 1.2) return;
    kadr.style.transform = `translate3d(0, ${(p * 7).toFixed(2)}%, 0)`;
    tresc.style.opacity = String(1 - clamp(p * 1.5));
    tresc.style.transform = `translate3d(0, ${(-p * 70).toFixed(1)}px, 0)`;
  });
}

} catch (blad) { console.error("[s-hero.js]", blad); }
})();

/* ===== s-kolekcje.js ===== */
;(function () {
try {
/* Kolekcje: przypięta scena z czterema rodzajami stopni.
   Przewijanie zmienia rodzaj, a schodki pod opisem pokazują postęp i pozwalają przeskoczyć.
   Scena działa w oknie od 901 x 640 px i bez ograniczenia ruchu (ten sam warunek jest w scena.css).
   W pozostałych przypadkach zostaje zwykła lista kart i ten skrypt niczego nie zmienia. */
const { $, $$, el, postep, clamp, spokojnie } = window.Czernecki;
const sekcja = $("[data-kol]");
if (sekcja && !spokojnie) {
  const tor = $(".kol-tor", sekcja);
  const typy = $$("[data-kol-typ]", sekcja);
  const schodki = $$(".kol-schodek", sekcja);
  const ruchome = typy.map((t) => $(".kol-ruch", t));
  const szeroko = matchMedia("(min-width: 901px) and (min-height: 640px)");
  const N = typy.length;
  const wypelnienie = new Array(N).fill(-1);
  let akt = -1;          // rodzaj widoczny na scenie; -1 = scena jeszcze nie weszła w kadr
  let cel = null;        // rodzaj wybrany schodkiem, obowiązuje do końca płynnego przewijania
  let zegar = 0;
  let przesuniecie = "";
  let bylaScena = false;
  let wczytane = false;
  let okno = "";
  let koniec = () => {};

  // Wstęp dzielimy na słowa w maskach, żeby wiersze mogły wjeżdżać jeden po drugim.
  // Czytniki ekranu dostają tekst w całości (.ukryte), a pocięta kopia jest dla nich ukryta.
  const slowa = typy.map((t) => {
    const akapit = $(".kol-lead", t);
    const tekst = akapit ? akapit.textContent.trim() : "";
    if (!tekst) return [];
    const widoczny = el("span", { "aria-hidden": "true" });
    tekst.split(" ").forEach((czesc, i) => {
      if (i) widoczny.appendChild(document.createTextNode(" "));
      const maska = el("span", { class: "kol-slowo" });
      maska.appendChild(el("span", {}, czesc));
      widoczny.appendChild(maska);
    });
    akapit.textContent = "";
    akapit.append(el("span", { class: "ukryte" }, tekst), widoczny);
    akapit.classList.add("kol-lead--wiersze");
    return $$(".kol-slowo", widoczny);
  });
  const policzWiersze = () => slowa.forEach((grupa) => {
    let gora = null;
    let wiersz = -1;
    grupa.forEach((s) => {
      if (s.offsetTop !== gora) { gora = s.offsetTop; wiersz += 1; }
      s.style.setProperty("--l", wiersz);
    });
  });

  const pokaz = (n) => {
    if (n === akt) return;
    sekcja.dataset.kier = n < akt ? "gora" : "dol";
    void tor.offsetWidth; // kierunek maski musi obowiązywać, zanim zmienią się klasy
    typy.forEach((t, i) => {
      t.classList.toggle("kol-byl", i === akt);
      t.classList.toggle("kol-akt", i === n);
    });
    schodki.forEach((s, i) => s.setAttribute("aria-pressed", String(i === n)));
    akt = n;
    przesuniecie = "";
  };

  const wczytajZdjecia = () => {
    wczytane = true;
    typy.forEach((t) => {
      const img = $(".kol-kadr img", t);
      if (!img) return;
      img.loading = "eager";
      if (img.decode) img.decode().catch(() => {});
    });
  };

  const posprzataj = () => {
    bylaScena = false;
    przesuniecie = "";
    ruchome.forEach((e) => { if (e) e.style.transform = ""; });
  };

  const klatka = (p, { r, vh }) => {
    if (!szeroko.matches) { if (bylaScena) posprzataj(); return; }
    bylaScena = true;
    const rozmiar = innerWidth + "x" + vh;
    if (rozmiar !== okno) { okno = rozmiar; policzWiersze(); }
    if (!wczytane && r.top < vh * 2.5 && r.bottom > -vh) wczytajZdjecia();
    // Pierwsze wejście: scena zapala się, gdy jej góra minie trzy czwarte okna.
    if (akt < 0 && !(r.top < vh * 0.74 && r.bottom > vh * 0.2)) return;

    const x = p * N;
    const zPrzewijania = clamp(Math.floor(x), 0, N - 1);
    let n = akt;
    if (cel !== null) {
      n = cel;
      if (zPrzewijania === cel) cel = null;
    } else if (akt < 0 || x >= akt + 1.02 || x < akt - 0.02) {
      n = zPrzewijania;
    }
    pokaz(n);

    schodki.forEach((s, i) => {
      const v = clamp(x - i);
      if (Math.abs(v - wypelnienie[i]) < 0.002) return;
      wypelnienie[i] = v;
      s.style.setProperty("--p", v.toFixed(3));
      s.classList.toggle("kol-schodek--za", v >= 0.999);
    });

    // Lekki dryf zdjęcia w trakcie przewijania jednego rodzaju.
    const dryf = `translate3d(0, ${(-clamp(x - akt - 0.5, -0.5, 0.5) * 4.6).toFixed(2)}%, 0)`;
    if (dryf !== przesuniecie && ruchome[akt]) {
      przesuniecie = dryf;
      ruchome[akt].style.transform = dryf;
    }
  };

  const idz = (n) => {
    if (!szeroko.matches) return;
    const r = tor.getBoundingClientRect();
    const dystans = Math.max(1, r.height - innerHeight);
    cel = n;
    pokaz(n);
    clearTimeout(zegar);
    zegar = setTimeout(() => { cel = null; }, 2600);
    scrollTo({ top: scrollY + r.top + dystans * (n + 0.5) / N, behavior: "smooth" });
  };
  schodki.forEach((s, i) => s.addEventListener("click", () => idz(i)));

  // Gdy ktoś sam zacznie przewijać, schodek przestaje „trzymać” wybrany rodzaj.
  const pusc = () => { cel = null; };
  addEventListener("wheel", pusc, { passive: true });
  addEventListener("touchstart", pusc, { passive: true });
  addEventListener("keydown", (z) => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(z.key)) pusc();
  });

  sekcja.classList.add("kol--zywa");
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(policzWiersze).catch(() => {});
  koniec = postep(tor, (p, stan) => {
    try {
      klatka(p, stan);
    } catch (blad) {
      // Awaria nie może zostawić pustej sceny: wracamy do zwykłej listy kart.
      console.error("[kolekcje]", blad);
      sekcja.classList.remove("kol--zywa");
      posprzataj();
      koniec();
    }
  }, "przypieta");
}

} catch (blad) { console.error("[s-kolekcje.js]", blad); }
})();

/* ===== s-konfigurator.js ===== */
;(function () {
try {
/* Konfigurator schodów.
   Stan czytamy z pól wyboru, a z niego liczymy cenę, opis i ustawienia modelu 3D
   (window.CzerneckiModel, scena „model3d”). Gdy modelu nie ma, zostaje rysunek przekroju.
   Stopień kosztuje tyle, ile drewno w nim: m³ drewna razy stawka za m³ klejonki dla wybranego drewna
   i długości stopnia. Podstopień ma cenę z cennika, zależną od długości. Oświetlenie LED to stała kwota
   za każdy stopień, a lakierowanie dolicza procent ceny stopni i podstopni. Tak samo liczy scena.py,
   która wypisuje stan początkowy. */
const { $, $$, el, clamp, zl, spokojnie } = window.Czernecki;
const kon = $("[data-kon]");
const zrodlo = $("[data-kon-cennik]");
const zrodloKlejonki = $("[data-kon-klejonka]");

if (kon && zrodlo && zrodloKlejonki) {
  const cennik = JSON.parse(zrodlo.textContent);
  /* Cennik klejonki: złote netto za m³ drewna; pierwsza stawka dla stopni do „prog” cm, druga dla dłuższych. */
  const klejonka = JSON.parse(zrodloKlejonki.textContent);
  const zrodloDoplat = $("[data-kon-doplaty]");
  const doplaty = Object.assign({ led: 0, lakier: 0 }, zrodloDoplat ? JSON.parse(zrodloDoplat.textContent) : {});
  const TEMATY = { klasyczne: "Stopnie klasyczne", dywanowe: "Stopnie dywanowe", polkowe: "Stopnie półkowe" };
  const NBSP = String.fromCharCode(160);   // twarda spacja, jak w tekstach z serwera

  const okno = $("[data-kon-okno]", kon);
  const plotno = $("canvas[data-model]", kon);
  const znacznik = $("[data-kon-znacznik]", kon);
  const suwak = $("[data-kon-ile]", kon);
  const podstopnie = $("[data-kon-podstopnie]", kon);
  const led = $("[data-kon-led]", kon);
  const lakierTak = $('input[name="kon-lakier"][value="tak"]', kon);
  const lakierNie = $('input[name="kon-lakier"][value="nie"]', kon);
  const grupaKoloru = $("[data-kon-grupa-koloru]", kon);
  const opisKolorow = $("[data-kon-kolory-opis]", kon);
  /* Oba teksty podpowiedzi przychodzą z serwera, bo strona może startować z lakierem albo bez. */
  const OPIS_KOLOROW = opisKolorow
    ? { lakier: opisKolorow.dataset.lakier || opisKolorow.textContent, surowe: opisKolorow.dataset.surowe || opisKolorow.textContent }
    : null;
  const kroki = $$("[data-kon-krok]", kon);
  const sumy = $$("[data-kon-suma]", kon);
  const rozbicie = $("[data-kon-rozbicie]", kon);
  const pola = { dl: $("[data-kon-dl]", kon), szer: $("[data-kon-szer]", kon) };
  const zmiany = $$("[data-kon-zmien]", kon);
  const pole = (nazwa) => $(`[data-kon-${nazwa}]`, kon);
  const opis = (nazwa) => $(`[data-kon-o="${nazwa}"]`, kon);
  const MIN = Number(suwak.min);
  const MAX = Number(suwak.max);

  const tysiace = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, NBSP);
  const kwota = (n) => `${tysiace(n)}${NBSP}zł`;
  /* m³ z trzema miejscami po przecinku. Zaokrąglamy całe dm³, żeby 0,4785 m³ dało 0,479. */
  const metry = (mm3) => `${(Math.round(mm3 / 1e6) / 1000).toFixed(3).replace(".", ",")}${NBSP}m³`;
  const cm = (mm) => String(mm / 10).replace(".", ",");
  /* 1 stopień, 2–4 stopnie, 5–21 stopni; wyjątkiem są liczby 12–14. */
  const forma = (n, jeden, kilka, wiele) => (n === 1 ? jeden
    : n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14) ? kilka : wiele);
  const grubosc = (gr) => (gr >= 100 && gr % 10 === 0 ? `${gr / 10}${NBSP}cm` : `${gr}${NBSP}mm`);
  /* Liczba nie odrywa się od jednostki (tak samo robi to generator strony). */
  const sklej = (tekst) => tekst.replace(/(\d) (cm|mm)(?![a-z])/g, `$1${NBSP}$2`).replace(/(^|\s)([aiouwz]) /gi, `$1$2${NBSP}`);
  const wybrane = (nazwa) => $(`input[name="${nazwa}"]:checked`, kon);

  const wariant = (typ, gr) => cennik[typ].warianty.find((w) => w.gr === gr);
  const dodatek = (typ, id) => cennik[typ].dodatki.find((d) => d.id === id);
  const podstopien = dodatek("klasyczne", "podstopien");

  /* ---------- wymiar stopnia ----------
     Pole przyjmuje tylko liczby z zakresu. Podczas pisania nieskończona liczba (np. „1” przed „120”)
     nie zmienia ceny, a po zatwierdzeniu wartość spoza zakresu dociągamy do granicy.
     Szerokość, której nikt nie ruszał, przechodzi na standard nowego rodzaju (półkowe mają 29 cm). */
  const wymiar = { dl: Number(pola.dl.defaultValue), szer: Number(pola.szer.defaultValue) };
  let szerRuszona = false;
  let typTeraz = wybrane("kon-typ").value;
  const czytaj = (klucz, zatwierdz) => {
    const p = pola[klucz];
    const min = Number(p.min), max = Number(p.max);
    const v = Math.round(Number(String(p.value).replace(",", ".")));
    if (Number.isFinite(v) && String(p.value).trim() !== "") {
      if (v >= min && v <= max) wymiar[klucz] = v;
      else if (zatwierdz) wymiar[klucz] = clamp(v, min, max);
    }
    if (zatwierdz && p.value !== String(wymiar[klucz])) p.value = String(wymiar[klucz]);
  };
  Object.keys(pola).forEach((klucz) => {
    pola[klucz].addEventListener("input", () => { if (klucz === "szer") szerRuszona = true; czytaj(klucz, false); });
    pola[klucz].addEventListener("change", () => czytaj(klucz, true));
  });
  /* Po odświeżeniu strony przeglądarka może przywrócić wpisane wymiary i wybrany rodzaj stopni.
     Szerokość inna niż standard tego rodzaju oznacza, że ktoś ją wcześniej zmienił. */
  czytaj("dl", true);
  czytaj("szer", true);
  szerRuszona = wymiar.szer !== cennik[typTeraz].szer;

  /* Objętość drewna w jednym stopniu w mm³. Stopień dywanowy ma też część pionową do wysokości „wys”.
     Półkowy ma w środku otwór „otwor”, który rośnie razem ze stopniem, bo ścianki wokół niego się nie zmieniają. */
  const objetosc = (typ, gr, szer, dl) => {
    const d = cennik[typ];
    const wys = (d.wys || 0) * 10;
    let mm3 = dl * 10 * gr * (szer * 10 + Math.max(0, wys - gr));
    if (d.otwor) {
      const [ow, og, od] = d.otwor;
      mm3 -= ow * 10 * Math.max(0, szer - d.szer + og) * 10 * Math.max(0, dl - d.dl + od) * 10;
    }
    return mm3;
  };
  /* Cena stopnia: m³ drewna razy stawka, w pełnych złotych. „drewno” to klucz z cennika klejonki (np. „dab-b”). */
  const stawka = (drewno, dl) => klejonka.stawki[drewno][dl > klejonka.prog ? 1 : 0];
  const cenaStopnia = (typ, gr, drewno, szer, dl) => Math.round(objetosc(typ, gr, szer, dl) * stawka(drewno, dl) / 1e9);
  const cenaPodstopnia = (drewno, dl) => Math.round(podstopien[drewno] * dl / cennik.klasyczne.dl);
  const objetoscPodstopnia = (dl) => dl * 10 * podstopien.gr * podstopien.wys * 10;
  /* Inne rodzaje: własna szerokość standardowa, chyba że ktoś ją zmienił. */
  const szerDla = (typ, s) => (szerRuszona ? s.szer : cennik[typ].szer);

  /* ---------- stan i cena ---------- */
  const stan = () => {
    const typ = wybrane("kon-typ").value;
    /* „odmiana” to drewno z cennika (dąb A, dąb B, jesion, buk), a „drewno” to jego gatunek dla modelu i kolorów. */
    const wybor = wybrane("kon-drewno");
    const drewno = wybor.dataset.gatunek || wybor.value;
    const kolor = wybrane(`kon-kolor-${drewno}`);
    /* Bez lakieru drewno ma swój naturalny kolor. Wybrana próbka czeka, aż ktoś wróci do lakieru. */
    const lakier = !lakierNie || !lakierNie.checked;
    return {
      typ,
      drewno,
      odmiana: wybor.value,
      lakier,
      kolor: lakier ? { id: kolor.value, nazwa: kolor.dataset.nazwa, barwa: kolor.dataset.barwa || null }
        : { id: "surowe", nazwa: "Bez lakieru", barwa: null },
      gr: Number(wybrane(`kon-gr-${typ}`).value),
      dl: wymiar.dl,
      szer: wymiar.szer,
      ile: clamp(Math.round(Number(suwak.value)) || MIN, MIN, MAX),
      podstopnie: typ === "klasyczne" && podstopnie.checked,
      led: led.checked,
    };
  };

  /* Cena = liczba stopni × cena stopnia; przy klasycznych dochodzi tyle samo podstopni.
     LED kosztuje stałą kwotę za każdy stopień, a lakierowanie to procent ceny stopni i podstopni. */
  const wycena = (s) => {
    const stopien = cenaStopnia(s.typ, s.gr, s.odmiana, s.szer, s.dl);
    const pod = s.podstopnie ? cenaPodstopnia(s.drewno, s.dl) : 0;
    const mm3 = s.ile * objetosc(s.typ, s.gr, s.szer, s.dl) + (s.podstopnie ? s.ile * objetoscPodstopnia(s.dl) : 0);
    const drewno = s.ile * stopien + s.ile * pod;
    const swiatlo = s.led ? s.ile * doplaty.led : 0;
    const lakier = s.lakier ? Math.round(drewno * doplaty.lakier / 100) : 0;
    return { stopien, podstopien: pod, led: swiatlo, lakier, razem: drewno + swiatlo + lakier, mm3 };
  };

  /* ---------- wypisywanie ---------- */
  const wjazdy = new WeakMap();
  const wpisz = (e, tekst) => {
    if (!e || e.textContent === tekst) return;
    e.textContent = tekst;
    /* Zmieniona pozycja na tabliczce wjeżdża od dołu. Przy szybkich zmianach (przytrzymany przycisk) wjazd nie zaczyna
       się od nowa, dopóki trwa poprzedni (.55 s w scena.css), bo napis ciągle by znikał. */
    if (e.hasAttribute("data-kon-o") && !spokojnie) {
      const teraz = performance.now();
      if (teraz - (wjazdy.get(e) || -1e9) < 550) return;
      wjazdy.set(e, teraz);
      e.classList.remove("kon-zmiana");
      void e.offsetWidth;
      e.classList.add("kon-zmiana");
    }
  };

  /* Kwota dolicza się płynnie do nowej wartości. */
  const CZAS = 420;
  let pokazane = Number(sumy[0].textContent.replace(/\D/g, "")) || 0;
  let cel = pokazane;
  let klatka = 0;
  let straznik = 0;
  const pokaz = (n) => { pokazane = n; sumy.forEach((e) => { e.textContent = tysiace(n); }); };
  const dolicz = (nowa) => {
    if (nowa === cel && nowa === pokazane) return;
    cel = nowa;
    cancelAnimationFrame(klatka);
    clearTimeout(straznik);
    if (spokojnie || document.hidden) { pokaz(nowa); return; }
    const od = pokazane;
    const start = performance.now();
    const krok = (t) => {
      const p = clamp((t - start) / CZAS);
      pokaz(Math.round(od + (nowa - od) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) klatka = requestAnimationFrame(krok);
    };
    klatka = requestAnimationFrame(krok);
    /* Gdyby przeglądarka wstrzymała animację (karta w tle), kwota i tak ma być dokładna. */
    straznik = setTimeout(() => { cancelAnimationFrame(klatka); pokaz(nowa); }, CZAS + 120);
  };

  let model = null;
  let linieTeraz = "";
  let przekazane = "";
  /* Model dostaje stan tylko wtedy, gdy coś się naprawdę zmieniło. */
  const przekaz = (s) => {
    const odcisk = JSON.stringify(s);
    if (!model || odcisk === przekazane) return;
    przekazane = odcisk;
    try { model.ustaw(s); } catch (blad) { console.error("[konfigurator] model.ustaw", blad); }
  };

  const odswiez = () => {
    /* Nowy rodzaj stopni: szerokość wraca do jego standardu, jeśli nikt jej nie zmieniał. */
    const typ = wybrane("kon-typ").value;
    if (typ !== typTeraz) {
      typTeraz = typ;
      if (!szerRuszona) { wymiar.szer = cennik[typ].szer; pola.szer.value = String(wymiar.szer); }
    }
    const s = stan();
    const c = wycena(s);
    const dane = cennik[s.typ];
    const w = wariant(s.typ, s.gr);
    const drewno = wybrane("kon-drewno").dataset;
    const stopni = forma(s.ile, "stopień", "stopnie", "stopni");
    const podstopni = forma(s.ile, "podstopień", "podstopnie", "podstopni");
    const standard = s.szer === dane.szer && s.dl === dane.dl;

    /* Zestawy zależne od rodzaju stopni i od drewna. */
    $$("[data-kon-typ]", kon).forEach((e) => { e.hidden = e.dataset.konTyp !== s.typ; });
    $$("[data-kon-drewno]", kon).forEach((e) => { e.hidden = e.dataset.konDrewno !== s.drewno; });
    $$("[data-kon-wariant]", kon).forEach((e) => {
      const [t, gr] = e.dataset.konWariant.split(":");
      wpisz(e, kwota(cenaStopnia(t, Number(gr), s.odmiana, szerDla(t, s), s.dl)));
    });
    $$("[data-kon-od]", kon).forEach((e) => {
      const t = e.dataset.konOd;
      const od = Math.min(...cennik[t].warianty.map((x) => cenaStopnia(t, x.gr, s.odmiana, szerDla(t, s), s.dl)));
      wpisz(e, `od ${kwota(od)}/szt.`);
    });
    const wys = dane.wys ? `, wysokość ${dane.wys} cm` : "";
    wpisz(pole("wymiar"), sklej(`Stopień ${s.szer} × ${s.dl} cm${wys}, ${standard ? w.opis : w.opis.split(", ")[0]}`));
    wpisz(pole("kolor"), `${drewno.gatunekNazwa || drewno.nazwa} ${s.kolor.nazwa.toLowerCase()}`);
    /* Bez lakieru próbki bledną; kliknięcie którejś wybiera stopnie lakierowane. */
    if (grupaKoloru) grupaKoloru.classList.toggle("kon-grupa--bez-lakieru", !s.lakier);
    if (OPIS_KOLOROW) wpisz(opisKolorow, s.lakier ? OPIS_KOLOROW.lakier : OPIS_KOLOROW.surowe);
    wpisz(pole("opis-podstopnia"), sklej(`Podstopień ${cm(podstopien.gr)} × ${podstopien.wys} × ${s.dl} cm`));
    wpisz(pole("cena-podstopnia"), `+${NBSP}${kwota(cenaPodstopnia(s.drewno, s.dl))}/szt.`);
    $$("[data-kon-objetosc]", kon).forEach((e) => wpisz(e, metry(c.mm3)));

    /* Wymiar stopnia: przyciski gasną na granicach zakresu. */
    zmiany.forEach((b) => {
      const p = pola[b.dataset.konZmien];
      b.disabled = Number(b.dataset.konOIle) < 0 ? wymiar[b.dataset.konZmien] <= Number(p.min) : wymiar[b.dataset.konZmien] >= Number(p.max);
    });

    /* Liczba stopni. */
    if (Number(suwak.value) !== s.ile) suwak.value = String(s.ile);
    suwak.style.setProperty("--kon-u", ((s.ile - MIN) / (MAX - MIN)).toFixed(4));
    suwak.setAttribute("aria-valuetext", `${s.ile} ${stopni}`);
    wpisz(pole("ile-liczba"), String(s.ile));
    wpisz(pole("ile-slowo"), stopni);
    kroki.forEach((k) => { k.disabled = Number(k.dataset.konKrok) < 0 ? s.ile <= MIN : s.ile >= MAX; });

    /* Tabliczka pod modelem i wąski pasek na telefonie. */
    wpisz(opis("typ"), dane.nazwa);
    wpisz(opis("drewno"), drewno.nazwa);
    wpisz(opis("gr"), grubosc(s.gr));
    wpisz(opis("wymiar"), `${s.szer} × ${s.dl}${NBSP}cm`);
    wpisz(opis("kolor"), s.kolor.nazwa);
    wpisz(opis("ile"), String(s.ile));
    wpisz(opis("dodatki"), [s.podstopnie && "Podstopnie", s.led && "LED"].filter(Boolean).join(", ") || "brak");
    wpisz(pole("skrot"), `${dane.nazwa} · ${drewno.male} · ${grubosc(s.gr)}`);

    /* Cena i rozbicie. */
    const linie = [`${s.ile}${NBSP}${stopni} × ${kwota(c.stopien)}`];
    if (s.podstopnie) linie.push(`${s.ile}${NBSP}${podstopni} × ${kwota(c.podstopien)}`);
    if (s.led) linie.push(`LED ${s.ile} × ${kwota(doplaty.led)}`);
    if (s.lakier) linie.push(`lakierowanie ${kwota(c.lakier)}`);
    if (linie.join("|") !== linieTeraz) {
      linieTeraz = linie.join("|");
      rozbicie.replaceChildren(...linie.map((t) => el("li", {}, t)));
    }
    dolicz(c.razem);
    wpisz(pole("na-zywo"), `${kwota(c.razem)} netto: ${s.ile} ${stopni} po ${kwota(c.stopien)}`
      + (s.podstopnie ? ` i${NBSP}${s.ile} ${podstopni} po ${kwota(c.podstopien)}` : "")
      + (s.led ? `, oświetlenie LED ${kwota(c.led)}` : "")
      + (s.lakier ? `, lakierowanie ${kwota(c.lakier)}` : ", bez lakieru")
      + `, razem ${metry(c.mm3)} drewna.`);

    /* Model. */
    okno.classList.toggle("kon-okno--led", s.led);
    plotno.setAttribute("aria-label", `Model schodów: ${TEMATY[s.typ].toLowerCase()}, ${drewno.male}, ${grubosc(s.gr)}, `
      + `stopień ${s.szer} × ${s.dl}${NBSP}cm, ${s.ile} ${stopni}, `
      + (s.lakier ? `kolor ${s.kolor.nazwa.toLowerCase()}` : "bez lakieru")
      + (s.podstopnie ? (s.ile === 1 ? ", z podstopniem" : ", z podstopniami") : "") + (s.led ? ", z oświetleniem LED" : "")
      + (model ? ". Przeciągnij albo użyj strzałek, aby go obrócić." : ""));
    przekaz(s);
    return { s, c };
  };

  /* ---------- zdarzenia ---------- */
  kon.addEventListener("input", odswiez);
  kon.addEventListener("change", odswiez);
  kroki.forEach((k) => k.addEventListener("click", () => {
    suwak.value = String(clamp(Number(suwak.value) + Number(k.dataset.konKrok), MIN, MAX));
    odswiez();
    /* Przycisk zgasł na granicy zakresu: fokus przechodzi na suwak, żeby klawiatura nie zgubiła miejsca. */
    if (k.disabled && document.activeElement !== suwak) suwak.focus({ preventScroll: true });
  }));
  /* Próbka koloru przy stopniach bez lakieru: kolor daje lakier, więc wybieramy stopnie lakierowane. */
  $$('input[name^="kon-kolor-"]', kon).forEach((i) => i.addEventListener("click", () => {
    if (lakierTak && !lakierTak.checked) { lakierTak.checked = true; odswiez(); }
  }));
  /* Czy przycisk ma fokus z klawiatury. Przeglądarka bez :focus-visible sprawdza sam fokus;
     Safari nie daje fokusu klikniętym ani dotkniętym przyciskom, więc tam liczy się tylko klawiatura. */
  const zKlawiatury = (e) => {
    try { return e.matches(":focus-visible"); } catch (blad) { return document.activeElement === e; }
  };
  /* Jeden krok wymiaru. Na granicy zakresu przycisk gaśnie. Fokus z klawiatury przechodzi wtedy na pole z wymiarem,
     żeby się nie zgubił: kolejne Enter nic tam nie zmienia (pole nie leży w formularzu). Po kliknięciu, dotknięciu
     albo przytrzymaniu fokus zostaje na miejscu, bo na telefonie fokus w polu otwiera klawiaturę ekranową. */
  const krokWymiaru = (b, klawiatura) => {
    const klucz = b.dataset.konZmien;
    const p = pola[klucz];
    if (klucz === "szer") szerRuszona = true;
    wymiar[klucz] = clamp(wymiar[klucz] + Number(b.dataset.konOIle), Number(p.min), Number(p.max));
    p.value = String(wymiar[klucz]);
    odswiez();
    if (b.disabled && klawiatura && document.activeElement !== p) p.focus({ preventScroll: true });
  };
  /* Przytrzymany przycisk powtarza krok, bo stopień może mieć nawet 4 m: pierwszy krok po PRZYTRZYMAJ ms,
     potem co POWTARZAJ ms. Kliknięcie, które kończy przytrzymanie, nie dolicza już kroku.
     Kliknięcie z klawiatury (detail 0) zawsze robi krok. */
  const PRZYTRZYMAJ = 450;
  const POWTARZAJ = 60;
  let odliczanie = 0;
  let powtorka = 0;
  let przytrzymany = null;
  const pusc = () => {
    clearTimeout(odliczanie);
    clearInterval(powtorka);
    odliczanie = 0;
    powtorka = 0;
  };
  window.addEventListener("blur", pusc);
  zmiany.forEach((b) => {
    b.addEventListener("pointerdown", (z) => {
      pusc();
      przytrzymany = null;
      if (z.button !== 0 || b.disabled) return;
      odliczanie = setTimeout(() => {
        odliczanie = 0;
        if (b.disabled) return;
        przytrzymany = b;
        krokWymiaru(b, false);
        /* Zgaszony przycisk nie dostaje już zdarzeń wskaźnika (pointer-events: none), więc powtórka kończy się sama. */
        if (!b.disabled) powtorka = setInterval(() => { if (b.disabled) pusc(); else krokWymiaru(b, false); }, POWTARZAJ);
      }, PRZYTRZYMAJ);
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach((nazwa) => b.addEventListener(nazwa, pusc));
    /* Przytrzymanie palcem nie otwiera menu kontekstowego. */
    b.addEventListener("contextmenu", (z) => { if (odliczanie || przytrzymany === b) z.preventDefault(); });
    b.addEventListener("click", (z) => {
      if (przytrzymany === b && z.detail > 0) { przytrzymany = null; return; }
      krokWymiaru(b, zKlawiatury(b));
    });
  });

  /* „Zapytaj o te schody”: scena kontaktu wypełnia formularz wyborem z konfiguratora. */
  const zapytaj = pole("zapytaj");
  if (zapytaj) zapytaj.addEventListener("click", () => {
    const { s, c } = odswiez();
    const drewno = wybrane("kon-drewno").dataset;
    const jeden = s.ile === 1;
    const dodatki = s.typ !== "klasyczne" ? ""
      : s.podstopnie ? (jeden ? " z podstopniem" : " z podstopniami") : (jeden ? " bez podstopnia" : " bez podstopni");
    const tekst = `${cennik[s.typ].nazwa}, ${drewno.male}, ${grubosc(s.gr)}, stopień ${s.szer} × ${s.dl} cm, `
      + `${s.ile} ${forma(s.ile, "stopień", "stopnie", "stopni")}${dodatki}, ${metry(c.mm3)} drewna, `
      + (s.lakier ? `lakierowane, kolor: ${s.kolor.nazwa}` : "bez lakieru")
      + `, LED: ${s.led ? "tak" : "nie"}. Cena z konfiguratora: ${zl(c.razem)} netto`;
    /* Opis trafia do pola formularza, dlatego zwykłe spacje zamiast twardych. */
    document.dispatchEvent(new CustomEvent("czernecki:zapytanie", {
      detail: { temat: TEMATY[s.typ], opis: tekst.split(NBSP).join(" ") },
    }));
  });

  /* ---------- model 3D ---------- */
  let proba = false;
  const podlacz = () => {
    const fabryka = window.CzerneckiModel;
    if (model || proba || !fabryka || typeof fabryka.utworz !== "function") return;
    proba = true;
    if (typeof plotno.getContext !== "function") return;
    try {
      model = fabryka.utworz(plotno) || null;
      if (model) { const s = stan(); model.ustaw(s); przekazane = JSON.stringify(s); }
    } catch (blad) {
      console.error("[konfigurator] model", blad);
      if (model && typeof model.zniszcz === "function") { try { model.zniszcz(); } catch (b) { /* nic */ } }
      model = null;
    }
    if (!model) return;
    okno.classList.add("kon-okno--model");
    wpisz(znacznik, "Model poglądowy");
    odswiez();
  };
  /* Podpowiedź znika po pierwszym obrocie modelu. */
  const ruszone = () => okno.classList.add("kon-okno--ruszone");
  plotno.addEventListener("pointerdown", ruszone, { once: true });
  plotno.addEventListener("keydown", (z) => { if (z.key.startsWith("Arrow")) ruszone(); });

  odswiez();
  /* Skrypt modelu ładuje się po tej scenie, dlatego czekamy na koniec wczytywania dokumentu. */
  podlacz();
  document.addEventListener("DOMContentLoaded", podlacz);
  addEventListener("load", podlacz);
}

} catch (blad) { console.error("[s-konfigurator.js]", blad); }
})();

/* ===== s-rzemioslo.js ===== */
;(function () {
try {
/* Rzemiosło: szyna wypełnia się złotem razem z przewijaniem, a scena pokazuje obraz aktualnego etapu.
   Skrypt tylko przełącza klasy i dwie zmienne CSS; cały wygląd jest w scena.css.
   Przy ograniczonym ruchu nie robi nic: wtedy wszystkie etapy i obrazy są po prostu widoczne. */
const { $, $$, postep, clamp, spokojnie } = window.Czernecki;
const scena = $("[data-rze]");
if (scena && !spokojnie) {
  const szyna = $(".rze-szyna", scena);
  const lista = $(".rze-kroki", scena);
  const kroki = $$(".rze-krok", lista);
  const szeroko = matchMedia("(min-width: 901px) and (min-height: 560px)");
  // Wysokość okna (0 = góra, 1 = dół), na której kończy się złoto. Etap staje się aktualny,
  // gdy jego węzeł minie tę linię, więc czytany właśnie opis jest wtedy mniej więcej na środku.
  const LINIA = 0.68;
  let wezly = kroki.map(() => 0);
  let aktywny = -1;
  let minelo = -1;
  let slad = "";

  // Położenie węzłów na szynie. Nie zależy od przewinięcia, tylko od układu.
  const mierz = () => {
    const gora = szyna.getBoundingClientRect().top;
    wezly = kroki.map((k) => {
      const w = $(".rze-wezel", k).getBoundingClientRect();
      return w.top + w.height / 2 - gora;
    });
    slad = "";
  };

  const ustaw = (i) => {
    const stary = aktywny;
    scena.classList.toggle("rze-wstecz", i < stary);
    if (szeroko.matches) {
      // Nowa plansza najpierw chowa się po właściwej stronie (bez animacji), a dopiero potem się odsłania.
      kroki.forEach((k, n) => { if (n !== stary) k.classList.remove("rze-poprzedni"); });
      void lista.offsetHeight;
    }
    kroki.forEach((k, n) => {
      k.classList.toggle("rze-poprzedni", n === stary);
      k.classList.toggle("rze-aktywny", n === i);
    });
    aktywny = i;
  };

  const rysuj = (r, vh) => {
    if (r.height < 1) return;
    const p = clamp((vh * LINIA - r.top) / r.height);
    const y = p * r.height;
    const nowy = `${Math.round(y * 2)}/${Math.round(r.height)}`;
    if (nowy === slad) return;
    slad = nowy;
    szyna.style.setProperty("--rze-p", p.toFixed(4));
    szyna.style.setProperty("--rze-y", `${y.toFixed(1)}px`);
    let i = 0;
    for (let n = 1; n < wezly.length; n += 1) if (y >= wezly[n] - 1) i = n;
    if (i !== minelo) {
      kroki.forEach((k, n) => k.classList.toggle("rze-minal", n <= i));
      minelo = i;
    }
    if (i !== aktywny) ustaw(i);
    if (szeroko.matches) {
      // Jak daleko jesteśmy w aktualnym etapie (-1 początek, 1 koniec): o tyle przesuwa się jego zdjęcie.
      const koniec = i + 1 < wezly.length ? wezly[i + 1] : r.height;
      const d = clamp((y - wezly[i]) / Math.max(1, koniec - wezly[i])) * 2 - 1;
      kroki[i].style.setProperty("--rze-d", d.toFixed(3));
    }
    const uCelu = p > 0.992;
    scena.classList.toggle("rze-u-celu", uCelu);
    if (uCelu) scena.classList.add("rze-koniec");
  };

  scena.classList.add("rze-gotowa");
  mierz();
  rysuj(szyna.getBoundingClientRect(), innerHeight);
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => { mierz(); rysuj(szyna.getBoundingClientRect(), innerHeight); }).observe(lista);
  }
  postep(szyna, (p, { r, vh }) => rysuj(r, vh), "przelot");
}

} catch (blad) { console.error("[s-rzemioslo.js]", blad); }
})();

/* ===== s-realizacje.js ===== */
;(function () {
try {
/* Realizacje: taśmy zdjęć na stronie głównej.
   Sam ruch to animacja CSS (rea-plyn w scena.css), więc płynie gładko i działa także wtedy,
   gdy ten skrypt zawiedzie. Skrypt dokłada tylko to, czego w CSS nie ma:
   1. wczytuje zdjęcia taśm, zanim sekcja wjedzie na ekran (taśma płynie, leniwe ładowanie by się spóźniało),
   2. zatrzymuje ruch poza ekranem i pod otwartym powiększeniem,
   3. przy przewijaniu strony przesuwa rzędy lekko w przeciwne strony,
   4. zdjęcie wybrane klawiszem Tab ustawia na środku rzędu,
   5. na bardzo szerokich ekranach dokłada kopie, żeby taśma nie miała dziury. */
const { $, $$, postep, clamp, spokojnie } = window.Czernecki;
const sekcja = $("[data-rea]");
if (sekcja && !spokojnie) {
  const tasmy = $$("[data-rea-tasma]", sekcja).map((tasma) => ({
    tasma,
    suw: $(".rea-suw", tasma),
    tor: $(".rea-tor", tasma),
    lista: $(".rea-lista", tasma),
    wstecz: tasma.classList.contains("rea-tasma--b"),
  }));

  /* 1 */
  const przedWejsciem = new IntersectionObserver((wpisy) => {
    if (!wpisy.some((w) => w.isIntersecting)) return;
    przedWejsciem.disconnect();
    $$("img[loading=lazy]", sekcja).forEach((img) => { img.loading = "eager"; });
  }, { rootMargin: "900px 0px" });
  przedWejsciem.observe(sekcja);

  /* 2 */
  const naEkranie = new IntersectionObserver((wpisy) => {
    wpisy.forEach((w) => w.target.classList.toggle("rea-stoi", !w.isIntersecting));
  }, { rootMargin: "60px 0px" });
  tasmy.forEach((t) => naEkranie.observe(t.tasma));
  document.addEventListener("czernecki:powiekszenie", (z) => {
    sekcja.classList.toggle("rea-stoi", Boolean(z.detail && z.detail.otwarte));
  });

  /* 3 */
  postep(sekcja, (p, stan) => {
    if (!stan.widoczna) return;
    const zasieg = Math.min(innerWidth * 0.09, 150);
    tasmy.forEach((t) => {
      t.suw.style.transform = `translate3d(${((t.wstecz ? p - 1 : -p) * zasieg).toFixed(1)}px, 0, 0)`;
    });
  }, "przelot");

  /* 4. Taśma stoi (CSS zatrzymuje ją przy fokusie z klawiatury), a my przewijamy animację
        do miejsca, w którym wybrane zdjęcie jest na środku. */
  const naSrodek = (t, link) => {
    const anim = t.tor.getAnimations ? t.tor.getAnimations().find((a) => a.animationName === "rea-plyn") : null;
    const czas = anim && anim.effect ? Number(anim.effect.getComputedTiming().duration) : 0;
    const komplet = t.lista.getBoundingClientRect().width;
    if (!czas || !komplet) return;
    const okno = t.tasma.getBoundingClientRect();
    const foto = link.getBoundingClientRect();
    const teraz = new DOMMatrixReadOnly(getComputedStyle(t.tor).transform).m41;
    const cel = clamp(teraz + okno.left + (okno.width - foto.width) / 2 - foto.left, 1 - komplet, 0);
    const ustaw = (x) => { const f = -x / komplet; anim.currentTime = (t.wstecz ? 1 - f : f) * czas; };
    const start = performance.now();
    const krok = (chwila) => {
      const u = clamp((chwila - start) / 520);
      ustaw(teraz + (cel - teraz) * (1 - Math.pow(1 - u, 3)));
      if (u < 1 && document.activeElement === link) requestAnimationFrame(krok);
    };
    requestAnimationFrame(krok);
  };
  tasmy.forEach((t) => t.tasma.addEventListener("focusin", (z) => {
    const link = z.target.closest(".rea-kadr");
    let klawiatura = false;
    try { klawiatura = Boolean(link) && link.matches(":focus-visible"); } catch (blad) { /* stara przeglądarka */ }
    if (klawiatura) naSrodek(t, link);
  }));

  /* 5 */
  const dopasuj = () => tasmy.forEach((t) => {
    const komplet = t.lista.offsetWidth;
    if (!komplet) return;
    const trzeba = Math.ceil((innerWidth * 1.1 + 160) / komplet) + 1;
    while (t.tor.children.length < trzeba) t.tor.append(t.tor.lastElementChild.cloneNode(true));
    t.tor.style.setProperty("--rea-n", t.tor.children.length);
  });
  dopasuj();
  if (typeof ResizeObserver === "function") new ResizeObserver(dopasuj).observe(sekcja);
}

} catch (blad) { console.error("[s-realizacje.js]", blad); }
})();

/* ===== s-swiatlo.js ===== */
;(function () {
try {
/* Światło: LED ukryty w stopniach.
   Włącznik i barwa działają w samym CSS (:has na polach formularza). Skrypt dodaje trzy rzeczy:
   1. schody czekają zgaszone, aż rysunek znajdzie się w oknie; wtedy dźwignia „sama” przeskakuje
      i stopnie zapalają się po kolei od dołu,
   2. latarka pod kursorem zapala się dopiero po pierwszym ruchu myszy, żeby nie wjeżdżała z rogu,
   3. stan pól jest dublowany klasami, na wypadek przeglądarki bez :has(). */
const { $, spokojnie } = window.Czernecki;
const sekcja = $("[data-swi]");
if (sekcja) {
  const plansza = $(".swi-plansza", sekcja);
  const wlacznik = $(".swi-pole-wl", sekcja);
  const neutralna = $(".swi-pole-n", sekcja);

  const przepisz = () => {
    sekcja.classList.toggle("swi--wyl", !wlacznik.checked);
    sekcja.classList.toggle("swi--neutralna", neutralna.checked);
  };
  sekcja.addEventListener("change", przepisz);
  addEventListener("pageshow", przepisz);
  przepisz();

  if (plansza && !spokojnie && "IntersectionObserver" in window) {
    sekcja.classList.add("swi--czeka");
    const oko = new IntersectionObserver((wpisy) => {
      if (!wpisy.some((w) => w.isIntersecting)) return;
      oko.disconnect();
      sekcja.classList.remove("swi--czeka");
    }, { threshold: 0.42 });
    oko.observe(plansza);
  }

  let latarka = 0; // 0 kursor poza sceną, 1 czeka na pierwszą klatkę, 2 świeci
  sekcja.addEventListener("pointermove", (z) => {
    if (latarka || z.pointerType === "touch") return;
    latarka = 1;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (latarka !== 1) return;
      latarka = 2;
      sekcja.classList.add("swi--latarka");
    }));
  });
  sekcja.addEventListener("pointerleave", () => {
    latarka = 0;
    sekcja.classList.remove("swi--latarka");
  });
}

} catch (blad) { console.error("[s-swiatlo.js]", blad); }
})();

/* ===== s-pytania.js ===== */
;(function () {
try {
/* Pytania: harmonijka. Wysokość animuje CSS (grid-template-rows 0fr -> 1fr),
   skrypt przełącza tylko klasę i atrybut aria-expanded. Każde pytanie otwiera się niezależnie. */
const { $, $$ } = window.Czernecki;

/* Na wąskim ekranie zaproszenie do rozmowy ma sens dopiero po pytaniach, więc przenosimy je
   za listę. Kolejność w kodzie pozostaje wtedy zgodna z kolejnością na ekranie (także dla klawiatury). */
const bok = $(".pyt-bok");
const lista = $(".pyt-lista");
const zaproszenie = $(".pyt-zaproszenie");
if (bok && lista && zaproszenie) {
  const waski = matchMedia("(max-width: 980px)");
  const ustawKolejnosc = () => { if (waski.matches) lista.after(zaproszenie); else bok.append(zaproszenie); };
  waski.addEventListener("change", ustawKolejnosc);
  ustawKolejnosc();
}

const pozycje = $$("[data-pyt]");
const przyciski = pozycje.map((pozycja) => $(".pyt-pytanie", pozycja));

pozycje.forEach((pozycja, nr) => {
  const przycisk = przyciski[nr];
  const ustaw = (otwarte) => {
    pozycja.classList.toggle("pyt-poz--otwarte", otwarte);
    przycisk.setAttribute("aria-expanded", String(otwarte));
  };
  // Stan początkowy jest zapisany w HTML-u klasą, żeby strona nie skakała po wczytaniu.
  ustaw(pozycja.classList.contains("pyt-poz--otwarte"));
  przycisk.addEventListener("click", () => ustaw(przycisk.getAttribute("aria-expanded") !== "true"));
  // Strzałki, Home i End przenoszą między pytaniami, jak w zwykłej liście.
  przycisk.addEventListener("keydown", (z) => {
    const cel = { ArrowDown: nr + 1, ArrowUp: nr - 1, Home: 0, End: przyciski.length - 1 }[z.key];
    if (cel === undefined || z.altKey || z.ctrlKey || z.metaKey) return;
    z.preventDefault();
    przyciski[(cel + przyciski.length) % przyciski.length].focus();
  });
});

} catch (blad) { console.error("[s-pytania.js]", blad); }
})();

/* ===== s-kontakt.js ===== */
;(function () {
try {
/* Kontakt: formularz zapytania.
   1. Podpowiedź pod województwem: czy robimy tam pomiar.
   2. Własny komunikat przy pustym albo zbyt krótkim numerze telefonu.
   3. Zdarzenie „czernecki:zapytanie” { temat, opis } z innych scen wypełnia formularz i przewija do niego.
   4. Parametry adresu ?stopnie=klasyczne|dywanowe|polkowe&opis=... robią to samo po wejściu na stronę.
   5. Pokaz: po wysłaniu podziękowanie zostaje na ekranie, a z niego można wrócić do formularza.
   Samo „wysłanie” w wersji pokazowej obsługuje rdzen.js (form[data-pokaz]). */
const { $, $$, spokojnie } = window.Czernecki;
const karta = $("#formularz");
const formularz = karta && $("form", karta);

if (formularz) {
  const tel = $("#f-tel", formularz);
  const woj = $("#f-woj", formularz);
  const typ = $("#f-typ", formularz);
  const opis = $("#f-opis", formularz);
  const dzieki = $(".dziekujemy", karta);
  const czysty = (tekst) => String(tekst || "").replace(/\s+/g, " ").trim().toLowerCase();
  // Tyle miejsca pod górą strony zostawia przeglądarka przy kotwicy #formularz (scroll-padding-top).
  const podGora = () => (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--naglowek-h")) || 84) + 12;

  /* Przewija stronę tak, żeby karta stanęła tuż pod górą strony. */
  const przewin = (plynnie, fokus = true) => {
    // offsetTop nie zależy od animacji wejścia, więc cel jest dobry także przed odsłonięciem karty.
    const rodzic = karta.offsetParent || document.body;
    const cel = rodzic.getBoundingClientRect().top + scrollY + karta.offsetTop - podGora();
    scrollTo({ top: Math.max(0, cel), behavior: plynnie && !spokojnie ? "smooth" : "instant" });
    if (fokus && tel) tel.focus({ preventScroll: true });
  };

  /* ---------- 1. pomiar w wybranym województwie ---------- */
  const pomiar = $("[data-kt-pomiar]", formularz);
  const pomiarTekst = pomiar && $("p", pomiar);
  let zPomiarem = [];
  try { zPomiarem = JSON.parse(karta.dataset.pomiar || "[]"); } catch (blad) { zPomiarem = []; }
  const pokazPomiar = (plynnie) => {
    if (!pomiar || !pomiarTekst || !woj) return;
    const stan = !woj.value ? "" : (zPomiarem.includes(woj.value) ? "tak" : "nie");
    const tekst = pomiar.dataset[stan || "pusto"] || "";
    if (pomiar.dataset.stan === stan && pomiarTekst.textContent === tekst) return;
    pomiar.dataset.stan = stan;
    pomiarTekst.textContent = tekst;
    if (plynnie && !spokojnie && pomiarTekst.animate) {
      pomiarTekst.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }],
        { duration: 520, easing: "cubic-bezier(.16, 1, .3, 1)" });
    }
  };
  if (woj) {
    woj.addEventListener("change", () => pokazPomiar(true));
    pokazPomiar(false);
  }

  /* ---------- 2. numer telefonu ---------- */
  const blad = $("#f-tel-blad", formularz);
  const ukryjBlad = () => {
    if (!blad || blad.hidden) return;
    blad.hidden = true;
    blad.textContent = "";
    tel.removeAttribute("aria-invalid");
  };
  const sprawdzTelefon = () => {
    if (!tel) return;
    const wpisane = tel.value.trim();
    const cyfry = wpisane.replace(/\D/g, "").length;
    tel.setCustomValidity(wpisane && cyfry < 9 ? "krotki" : "");
  };
  if (tel && blad) {
    tel.addEventListener("input", () => { sprawdzTelefon(); if (tel.validity.valid) ukryjBlad(); });
    tel.addEventListener("invalid", (z) => {
      z.preventDefault(); // zamiast dymka przeglądarki pokazujemy własny tekst pod polem
      const pusto = tel.validity.valueMissing || !tel.value.trim();
      blad.textContent = pusto ? blad.dataset.brak : blad.dataset.krotki;
      blad.hidden = false;
      tel.setAttribute("aria-invalid", "true");
      tel.focus();
    });
    sprawdzTelefon();
  }

  /* ---------- 5. pokaz: podziękowanie i powrót do formularza ---------- */
  const wroc = () => {
    if (!dzieki || !formularz.hidden) return;
    dzieki.hidden = true;
    formularz.hidden = false;
    karta.style.minHeight = "";
  };
  if (formularz.hasAttribute("data-pokaz") && dzieki) {
    const dwieKolumny = matchMedia("(min-width: 1021px)");
    // Ten słuchacz działa przed wspólnym (ten jest na formularzu, wspólny na dokumencie), więc zdąży
    // zmierzyć kartę, zanim formularz zniknie. W układzie dwukolumnowym karta zachowuje wysokość,
    // żeby strona nie skoczyła; w jednej kolumnie kurczy się do podziękowania.
    formularz.addEventListener("submit", () => {
      karta.style.minHeight = dwieKolumny.matches ? `${karta.offsetHeight}px` : "";
    });
    document.addEventListener("czernecki:wyslano", (z) => {
      if (!z.detail || z.detail.formularz !== formularz) return;
      // Podziękowanie musi być widać: jeśli wypadło poza ekran, wracamy do początku karty.
      const r = dzieki.getBoundingClientRect();
      if (r.top < podGora() - 12 || r.bottom > innerHeight - 72) przewin(true, false);
    });
    const powrot = $("[data-kt-wroc]", dzieki);
    if (powrot) powrot.addEventListener("click", () => {
      wroc();
      formularz.reset();
      if (opis) opis.style.minHeight = "";
      sprawdzTelefon();
      ukryjBlad();
      pokazPomiar(false);
      if (tel) tel.focus({ preventScroll: true });
    });
  }

  /* ---------- 3 i 4. wypełnianie formularza ---------- */
  const wypelnij = ({ temat = "", opis: tresc = "" } = {}) => {
    wroc();
    let wiadomosc = String(tresc || "").trim();
    if (temat && typ) {
      const opcja = $$("option", typ).find((o) => czysty(o.textContent) === czysty(temat) || czysty(o.value) === czysty(temat));
      if (opcja) typ.value = opcja.value;
      else wiadomosc = [String(temat).trim(), wiadomosc].filter(Boolean).join("\n"); // nieznany temat nie ginie
    }
    if (wiadomosc && opis) {
      opis.value = wiadomosc.slice(0, 400);
      opis.style.minHeight = "";
      opis.style.minHeight = `${Math.min(opis.scrollHeight + 2, 300)}px`; // dłuższy opis widać w całości
    }
  };

  document.addEventListener("czernecki:zapytanie", (z) => {
    wypelnij(z.detail || {});
    przewin(true);
  });

  const parametry = new URLSearchParams(location.search);
  const TYPY = new Map([["klasyczne", "Stopnie klasyczne"], ["dywanowe", "Stopnie dywanowe"], ["polkowe", "Stopnie półkowe"]]);
  const zAdresu = { temat: TYPY.get(parametry.get("stopnie")) || "", opis: (parametry.get("opis") || "").slice(0, 400) };
  if (zAdresu.temat || zAdresu.opis.trim()) {
    wypelnij(zAdresu);
    // Z kotwicą #formularz przeglądarka przewija sama; bez niej robimy to po wczytaniu strony.
    const start = () => {
      if (location.hash === "#formularz" || location.hash === "#kontakt") { if (tel) tel.focus({ preventScroll: true }); }
      else przewin(false);
    };
    if (document.readyState === "complete") start();
    else addEventListener("load", start, { once: true });
  }
}

} catch (blad) { console.error("[s-kontakt.js]", blad); }
})();

/* ===== s-model3d.js ===== */
;(function () {
try {
/* Model schodów do konfiguratora: mały programowy renderer 3D na płótnie 2D.

   window.CzerneckiModel.utworz(canvas) -> { ustaw(stan), zniszcz(), widok(opcje) }
   stan = { typ, drewno, odmiana, kolor: { id, nazwa, barwa }, gr, dl, szer, ile, podstopnie, led, lakier }
   (dl i szer to długość i szerokość stopnia w centymetrach; lakier: false = surowe drewno;
   odmiana to drewno z cennika, np. „dab-a”, model jej nie używa)

   Jak to działa
   - Rzut równoległy (aksonometria) z obrotem i pochyleniem kamery. Każda ściana jest
     równoległobokiem, więc teksturę drewna nakłada jedno przekształcenie afiniczne.
   - Osie w milimetrach: x wzdłuż stopnia (0..długość stopnia), y w górę, z w głąb biegu.
   - Kolejność rysowania (algorytm malarza) jest stała i poprawna dla każdego dozwolonego
     kąta: podłoga, ściana, bok płyty biegu, a potem stopnie od dołu do góry. Kamera zawsze
     patrzy z góry i nigdy od tyłu, więc wyższy stopień nie może być zasłonięty przez niższy.
   - Każdy stopień ma „rozmiar” 0..1. Wysokość i głębokość biegu to sumy narastające, dlatego
     schody rosną i składają się bez przenikania brył.
   - Nigdzie nie czytamy pikseli: obrazy z file:// „brudzą” płótno, ale rysować je wolno.

   Skrypt niczego nie robi, dopóki ktoś nie wywoła utworz(). */

const RAD = Math.PI / 180;
const SZER0 = 1000;                // standardowa długość stopnia, mm (konfigurator może ją zmienić)
const BIEG0 = 270;                 // głębokość jednego biegu przy stopniu szerokim na 30 cm, mm
const WYS = 175;                   // wysokość jednego stopnia, mm
const MAKS = 24;                   // największa obsługiwana liczba stopni
const TEX = 1280;                  // tyle milimetrów drewna mieści tekstura
const SPOD = 205;                  // grubość płyty biegu pod stopniami (w pionie), mm
const PL_PRZOD = 300;              // posadzka: zapas przed pierwszym stopniem, mm
const PL_TYL = 240;                // ... za ostatnim stopniem
const PL_DAL = 150;                // ... po stronie dalszej od kamery (przy półkowych stoi tam ściana)
const PL_BLISKO = 280;             // ... po stronie bliższej
const SC_GORA = 330;               // zapas ściany nad ostatnim stopniem (schody półkowe)
const POSADZKA = [50, 37, 26];     // ciemna posadzka pod modelem
const OBROT0 = 43;                 // widok domyślny: trzy czwarte (stopnie)
const POCHYL0 = 24;
const OBROT_MIN = -53;             // zakres obrotu względem widoku domyślnego: od -10 stopni (prawie od frontu)
const OBROT_MAX = 45;              // do 88 stopni (prawie z boku); nigdy nie patrzymy od tyłu
const POCHYL_MIN = 11;
const POCHYL_MAX = 46;
const CZAS = 520;                  // typowa długość przejścia, ms
const ZAR = "255, 184, 92";        // #ffb85c, światło LED
const TYNK = [234, 226, 212];      // jasny tynk: ściany zwrócone do światła
const TYNK_BOK = [[158, 146, 130], [112, 101, 88]];   // bok płyty biegu w cieniu: od góry do dołu
const MUR = [[72, 56, 41], [42, 32, 23]];             // ciemna ściana za schodami półkowymi: góra i dół
const POLCIEN = "rgb(16, 9, 4)";   // cień na drewnie: ciepły, nie czarny
const ZAKLAD = 0.45;               // o tyle pikseli ściany zachodzą na siebie (bez szczelin)

const TYPY = {
  klasyczne: { nosek: 30, bryla: 1, sciana: 0, dywan: 0 },
  dywanowe: { nosek: 0, bryla: 1, sciana: 0, dywan: 1 },
  polkowe: { nosek: 20, bryla: 0, sciana: 1, dywan: 0 },
};
/* Średni kolor tekstury (zmierzony) służy, zanim wczyta się obraz, i do wyrównania jasności.
   Lakier bezbarwny tylko lekko ociepla surowe drewno. „surowy” to ton drewna bez lakieru. */
const DREWNA = {
  dab: { lakier: [250, 240, 224], surowy: [255, 255, 255], sredni: [220, 181, 136] },
  jesion: { lakier: [252, 246, 236], surowy: [255, 255, 255], sredni: [236, 219, 197] },
  /* Buk nie ma osobnej tekstury: słoje jesionu mnożymy przez różowawy ton buku. */
  buk: { lakier: [240, 203, 181], surowy: [245, 216, 205], sredni: [236, 219, 197] },
};
const luminancja = (k) => (0.3 * k[0] + 0.59 * k[1] + 0.11 * k[2]) / 255;
const mieszaj = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/* Sprawdza, czy płótno zna dany tryb mieszania (nieznany tryb przeglądarka po prostu pomija). */
const tryb = (c, nazwa) => { c.globalCompositeOperation = nazwa; return c.globalCompositeOperation === nazwa; };

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const gladko = (t) => t * t * (3 - 2 * t);
const plynnie = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wyjscie = (t) => 1 - Math.pow(1 - t, 4);
const rgb = (k, m = 1) => `rgb(${Math.round(k[0] * m)}, ${Math.round(k[1] * m)}, ${Math.round(k[2] * m)})`;
/* Stała „losowość”: ten sam stopień zawsze dostaje ten sam kawałek deski. */
const los = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const barwa = (hex) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || "").trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};

/* Oświetlenie: jedno światło główne z góry, z przodu i lekko z lewej oraz słabe wypełnienie z prawej.
   Ściany są równoległe do osi, więc wystarczą cztery jasności (prawo Lamberta). */
const jasnosc = (nx, ny, nz) => {
  const d = (x, y, z) => { const r = Math.hypot(x, y, z); return Math.max(0, (nx * x + ny * y + nz * z) / r); };
  return 0.38 + 0.7 * d(-0.15, 0.86, -0.48) + 0.16 * d(0.75, 0.25, -0.6);
};
const JASNO = jasnosc(0, 1, 0);
const CIEN = {
  gora: 1,
  przod: jasnosc(0, 0, -1) / JASNO,
  prawy: jasnosc(1, 0, 0) / JASNO,
  lewy: jasnosc(-1, 0, 0) / JASNO,
};

/* ---------- wartość, która płynnie dochodzi do celu ---------- */
class Plynna {
  constructor(v) { this.v = v; this.a = v; this.b = v; this.t0 = 0; this.d = 0; this.k = plynnie; }
  cel(b, czas = CZAS, opoznienie = 0, krzywa = plynnie) {
    if (b === this.b) return;
    if (czas <= 0 && opoznienie <= 0) { this.skocz(b); return; }
    this.a = this.v; this.b = b; this.t0 = performance.now() + opoznienie; this.d = czas; this.k = krzywa;
  }
  skocz(b) { this.v = b; this.a = b; this.b = b; this.d = 0; }
  krok(t) {
    if (this.d <= 0) return false;
    const u = (t - this.t0) / this.d;
    if (u >= 1) { this.v = this.b; this.d = 0; return false; }
    if (u > 0) this.v = this.a + (this.b - this.a) * this.k(u);
    return true;
  }
}

/* ---------- tekstury: wspólne dla wszystkich modeli na stronie ---------- */
const plotnoPomocnicze = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const TEKSTURY = new Map();
const tekstura = (adres) => {
  let wpis = TEKSTURY.get(adres);
  if (wpis) return wpis;
  wpis = { poziomy: null, czekaja: new Set() };
  TEKSTURY.set(adres, wpis);
  if (!adres) return wpis;
  const obraz = new Image();
  obraz.decoding = "async";
  obraz.onload = () => {
    /* Trzy rozmiary (1024, 512, 256): mała tekstura na małym modelu nie migocze przy obrocie. */
    const poziomy = [];
    let zrodlo = obraz;
    [1024, 512, 256].forEach((bok) => {
      const c = plotnoPomocnicze(bok, bok);
      c.getContext("2d").drawImage(zrodlo, 0, 0, bok, bok);
      poziomy.push(c);
      zrodlo = c;
    });
    wpis.poziomy = poziomy;
    wpis.czekaja.forEach((f) => f());
    wpis.czekaja.clear();
  };
  obraz.src = adres;
  return wpis;
};

/* ---------- duszki: miękkie cienie i poświaty przygotowane raz (bez ctx.filter) ---------- */
let DUSZKI = null;
const duszki = () => {
  if (DUSZKI) return DUSZKI;
  const stopnie = (g, kolor, lista) => { lista.forEach(([t, a]) => g.addColorStop(t, `rgba(${kolor}, ${a})`)); return g; };
  const lustro = (pol) => pol.concat(pol.slice().reverse().map(([t, a]) => [1 - t, a]));
  const OBLOK = lustro([[0, 0], [0.07, 0.03], [0.14, 0.13], [0.22, 0.33], [0.3, 0.6], [0.38, 0.84], [0.46, 1]]);
  const SKRZYNKA = lustro([[0, 0], [0.04, 0.04], [0.09, 0.17], [0.15, 0.42], [0.21, 0.72], [0.27, 0.93], [0.33, 1]]);
  /* Miękki prostokąt: iloczyn dwóch łagodnych ramp, czyli rozmyty cień bez rozmywania. */
  const miekki = (kolor, rampa) => {
    const c = plotnoPomocnicze(96, 96);
    const k = c.getContext("2d");
    k.fillStyle = stopnie(k.createLinearGradient(0, 0, 96, 0), kolor, rampa);
    k.fillRect(0, 0, 96, 96);
    k.globalCompositeOperation = "destination-in";
    k.fillStyle = stopnie(k.createLinearGradient(0, 0, 0, 96), "0, 0, 0", rampa);
    k.fillRect(0, 0, 96, 96);
    return c;
  };
  /* Okrągła poświata na ścianie. */
  const krag = plotnoPomocnicze(128, 128);
  {
    const k = krag.getContext("2d");
    k.fillStyle = stopnie(k.createRadialGradient(64, 64, 0, 64, 64, 64), ZAR,
      [[0, 1], [0.12, 0.76], [0.28, 0.46], [0.46, 0.23], [0.64, 0.09], [0.82, 0.025], [1, 0]]);
    k.fillRect(0, 0, 128, 128);
  }
  /* Łuna wokół paska LED: jasna oś i miękkie końce. */
  const luna = plotnoPomocnicze(96, 48);
  {
    const k = luna.getContext("2d");
    k.fillStyle = stopnie(k.createLinearGradient(0, 0, 0, 48), "255, 196, 116",
      [[0, 0], [0.16, 0.03], [0.3, 0.14], [0.41, 0.42], [0.5, 1], [0.59, 0.42], [0.7, 0.14], [0.84, 0.03], [1, 0]]);
    k.fillRect(0, 0, 96, 48);
    k.globalCompositeOperation = "destination-in";
    k.fillStyle = stopnie(k.createLinearGradient(0, 0, 96, 0), "0, 0, 0", [[0, 0], [0.05, 1], [0.95, 1], [1, 0]]);
    k.fillRect(0, 0, 96, 48);
  }
  DUSZKI = {
    cien: miekki("0, 0, 0", OBLOK), styk: miekki("0, 0, 0", SKRZYNKA),
    plama: miekki(ZAR, OBLOK), posadzka: miekki("255, 208, 152", OBLOK), krag, luna,
  };
  return DUSZKI;
};

const INSTANCJE = new WeakMap();

const utworz = (plotno) => {
  const pusty = { ustaw() {}, zniszcz() {}, widok() {} };
  if (!plotno || typeof plotno.getContext !== "function") return pusty;
  const poprzedni = INSTANCJE.get(plotno);
  if (poprzedni) poprzedni.zniszcz();
  const ctx = plotno.getContext("2d");
  if (!ctx) return pusty;

  const spokojnie = (window.Czernecki && window.Czernecki.spokojnie)
    || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const D = duszki();
  const tekstury = {
    dab: tekstura(plotno.dataset.teksturaDab || ""),
    jesion: tekstura(plotno.dataset.teksturaJesion || ""),
  };
  tekstury.buk = tekstury.jesion;   // buk: słoje jesionu w kolorze buku (DREWNA.buk)

  /* ---------- stan ---------- */
  let stan = null;
  let koniec = false;
  let brudne = false;
  let widoczne = true;       // płótno jest w oknie przeglądarki
  let pokazane = false;      // płótno było już dobrze widoczne: można zagrać wejście
  let weszlo = false;        // schody już „wyrosły”
  let dpr = 1;
  let raf = 0;
  let ostatnia = 0;

  /* Długość stopnia i głębokość biegu: zmienia je konfigurator, a rysunek czyta je w każdej klatce. */
  let SZER = SZER0, BIEG = BIEG0;
  const p = {
    grubosc: new Plynna(30), nosekW: new Plynna(30), nosek: new Plynna(30),
    bryla: new Plynna(1), sciana: new Plynna(0), dywan: new Plynna(0), podst: new Plynna(1),
    led: new Plynna(0), mieszanka: new Plynna(1), kolor: new Plynna(0), surowe: new Plynna(0),
    r: new Plynna(255), g: new Plynna(255), b: new Plynna(255),
    dlug: new Plynna(BIEG0 * 9), wys: new Plynna(WYS * 9), szer: new Plynna(SZER0), bieg: new Plynna(BIEG0),
  };
  const lista = Object.keys(p).map((k) => p[k]);
  const kroki = Array.from({ length: MAKS }, () => new Plynna(0));
  const E = new Float64Array(MAKS + 1);
  const Z = new Float64Array(MAKS + 1);
  const Y = new Float64Array(MAKS + 1);
  let drewnoA = "dab";       // mieszamy teksturę A z B w proporcji p.mieszanka
  let drewnoB = "dab";

  /* ---------- kamera ---------- */
  let obrot = 0, celObrot = 0;             // stopnie względem widoku domyślnego
  let pochyl = POCHYL0, celPochyl = POCHYL0;
  let ped = 0;                             // bezwładność obrotu, stopnie na milisekundę
  let chwyt = null;
  let kolys = 0, faza = 0, kolysanie = !spokojnie;
  let ostatniDotyk = -1e9;
  /* Współczynniki rzutu (piksele urządzenia na milimetr) i początek układu. */
  let Xx = 0, Xy = 0, Yy = 0, Zx = 0, Zy = 0, ox = 0, oy = 0, bu = 0, bv = 0;
  const px = (x, z) => ox + x * Xx + z * Zx;
  const py = (x, y, z) => oy + x * Xy + y * Yy + z * Zy;

  /* Ustawia przekształcenie tak, żeby kwadrat 0..1 × 0..1 pokrył równoległobok
     o początku (x, y, z) i krawędziach u, v (w milimetrach). Zwraca false, gdy ściana jest widziana z kantu. */
  const uklad = (x, y, z, ux, uy, uz, vx, vy, vz) => {
    const a = ux * Xx + uz * Zx, b = ux * Xy + uy * Yy + uz * Zy;
    const c = vx * Xx + vz * Zx, d = vx * Xy + vy * Yy + vz * Zy;
    const lu = Math.hypot(a, b), lv = Math.hypot(c, d);
    if (lu < 0.3 || lv < 0.3 || Math.abs(a * d - b * c) < 0.3) return false;
    ctx.setTransform(a, b, c, d, px(x, z), py(x, y, z));
    bu = ZAKLAD / lu;
    bv = ZAKLAD / lv;
    return true;
  };
  const prosto = () => { ctx.setTransform(1, 0, 0, 1, 0, 0); };

  /* Gradienty w układzie jednostkowym: tworzymy je raz, a rozciąga je bieżące przekształcenie. */
  const gCien = ctx.createLinearGradient(0, 0, 0, 1);
  [[0, 1], [0.2, 0.68], [0.45, 0.34], [0.7, 0.12], [1, 0]].forEach(([t, a]) => gCien.addColorStop(t, `rgba(10, 5, 2, ${a})`));
  const gBlask = ctx.createLinearGradient(0, 0, 0, 1);
  [[0, 1], [0.3, 0.56], [0.65, 0.18], [1, 0]].forEach(([t, a]) => gBlask.addColorStop(t, `rgba(255, 246, 228, ${a})`));
  const gZar = ctx.createLinearGradient(0, 0, 0, 1);
  [[0, 1], [0.1, 0.8], [0.26, 0.48], [0.5, 0.2], [0.75, 0.06], [1, 0]].forEach(([t, a]) => gZar.addColorStop(t, `rgba(${ZAR}, ${a})`));

  /* ---------- materiał drewna ----------
     Naturalny: tekstura × lekki ton lakieru bezbarwnego. Bez lakieru (p.surowe): tekstura × ton surowego
     drewna i lekkie rozjaśnienie, bo matowa powierzchnia ma mniejszy kontrast.
     Barwiony: tekstura sprowadzona do szarości i rozjaśniona do bieli, a potem pomnożona przez barwę.
     Dzięki temu stopnie mają dokładnie kolor próbki z konfiguratora, a słoje zostają widoczne.
     Oba warianty przenikają się w proporcji p.kolor. */
  const mat = plotnoPomocnicze(256, 256);
  const mctx = mat.getContext("2d");
  const rob = plotnoPomocnicze(256, 256);
  const rctx = rob.getContext("2d");
  let matKlucz = "";
  let km = 0.2;              // piksele materiału na milimetr drewna
  let odbicie = 1;           // jak mocno drewno odbija światło LED (ciemne słabiej)
  const material = (skala) => {
    const bok = skala * TEX * 1.1 > 512 ? 1024 : skala * TEX * 1.1 > 256 ? 512 : 256;
    const poziom = bok === 1024 ? 0 : bok === 512 ? 1 : 2;
    const mieszanka = drewnoA === drewnoB ? 1 : p.mieszanka.v;
    const ile = p.kolor.v;
    const ton = [Math.round(p.r.v), Math.round(p.g.v), Math.round(p.b.v)];
    const a = tekstury[drewnoA], b = tekstury[drewnoB];
    const surowe = p.surowe.v;
    const sredni = mieszaj(DREWNA[drewnoA].sredni, DREWNA[drewnoB].sredni, mieszanka);
    const tonA = mieszaj(DREWNA[drewnoA].lakier, DREWNA[drewnoA].surowy, surowe);
    const tonB = mieszaj(DREWNA[drewnoB].lakier, DREWNA[drewnoB].surowy, surowe);
    const lakier = mieszaj(tonA, tonB, mieszanka);
    const naturalny = [sredni[0] * lakier[0] / 255, sredni[1] * lakier[1] / 255, sredni[2] * lakier[2] / 255];
    odbicie = 0.42 + 0.58 * luminancja(mieszaj(naturalny, ton, ile));
    km = bok / TEX;
    const klucz = [bok, drewnoA, drewnoB, mieszanka.toFixed(3), ile.toFixed(3), surowe.toFixed(3), ton.join(), a.poziomy ? 1 : 0, b.poziomy ? 1 : 0].join("|");
    if (klucz === matKlucz) return;
    matKlucz = klucz;
    if (mat.width !== bok) { mat.width = bok; mat.height = bok; rob.width = bok; rob.height = bok; }
    const kladz = (wpis, nazwa, alfa) => {
      rctx.globalAlpha = alfa;
      if (wpis.poziomy) rctx.drawImage(wpis.poziomy[poziom], 0, 0, bok, bok);
      else { rctx.fillStyle = rgb(DREWNA[nazwa].sredni); rctx.fillRect(0, 0, bok, bok); }
    };
    const zalej = (c, sposob, kolor) => { c.globalCompositeOperation = sposob; c.fillStyle = kolor; c.fillRect(0, 0, bok, bok); c.globalCompositeOperation = "source-over"; };
    rctx.globalCompositeOperation = "source-over";
    if (mieszanka < 0.997) kladz(a, drewnoA, 1);
    if (mieszanka > 0.003) kladz(b, drewnoB, mieszanka < 0.997 ? mieszanka : 1);
    rctx.globalAlpha = 1;
    mctx.globalCompositeOperation = "source-over";
    mctx.globalAlpha = 1;
    if (ile < 0.997) {
      mctx.drawImage(rob, 0, 0);
      zalej(mctx, "multiply", rgb(lakier));
      if (surowe > 0.003) zalej(mctx, "screen", rgb([255, 255, 255], 0.07 * surowe));
    }
    if (ile > 0.003) {
      if (tryb(rctx, "color")) {
        zalej(rctx, "color", "rgb(128, 128, 128)");
        /* rozjaśnienie: średnia jasność drewna trafia tuż pod biel, potem mocniejszy rysunek słojów */
        const dodge = clamp(1 - luminancja(sredni) / 0.985, 0, 0.6);
        if (tryb(rctx, "color-dodge")) zalej(rctx, "color-dodge", rgb([255, 255, 255], dodge));
        if (tryb(rctx, "color-burn")) zalej(rctx, "color-burn", "rgb(150, 150, 150)");
      }
      zalej(rctx, "multiply", rgb(ton));
      mctx.globalAlpha = ile;
      mctx.drawImage(rob, 0, 0);
      mctx.globalAlpha = 1;
    }
  };

  /* Ściana z drewna w bieżącym układzie. Wycinek tekstury (su, sv, sw, sh) podajemy w milimetrach.
     Wycinek nie wychodzi poza teksturę (TEX = 1280 mm), więc na stopniu dłuższym niż ok. 1,27 m słoje rozciągają się
     wzdłuż stopnia, przy 4 m około 3 razy. */
  const drewno = (su, sv, sw, sh, cien, alfa) => {
    ctx.globalAlpha = alfa;
    const w = Math.min(sw, TEX - su), h = Math.min(sh, TEX - sv);
    ctx.drawImage(mat, su * km, sv * km, Math.max(1, w * km), Math.max(1, h * km), -bu, -bv, 1 + 2 * bu, 1 + 2 * bv);
    if (cien < 0.995) {
      ctx.globalAlpha = alfa * (1 - cien);
      ctx.fillStyle = POLCIEN;
      ctx.fillRect(-bu, -bv, 1 + 2 * bu, 1 + 2 * bv);
    }
  };
  const gladz = (kolor, alfa) => {
    ctx.globalAlpha = alfa;
    ctx.fillStyle = kolor;
    ctx.fillRect(-bu, -bv, 1 + 2 * bu, 1 + 2 * bv);
  };
  /* Miękki cień albo plama światła w bieżącym układzie. */
  const zacien = (alfa) => { ctx.globalAlpha = alfa; ctx.fillStyle = gCien; ctx.fillRect(0, 0, 1, 1); };
  const duszek = (obraz, alfa) => { ctx.globalAlpha = alfa; ctx.drawImage(obraz, 0, 0, 1, 1); };
  /* Duszek pod całą długością stopnia. Pod stopniem dłuższym niż 1 m miękkie końce mają stałe „brzeg” milimetrów,
     jak pod stopniem 1 m, i rośnie tylko pełny środek; inaczej pod stopniem 4 m cień słabłby już ponad metr przed
     końcem. Pod stopniem do 1 m rysujemy zwykły duszek rozciągnięty na całą długość, więc końce są tam krótsze.
     Kawałki składamy w pomocniczym płótnie na całych pikselach, więc między nimi nie ma szwów. */
  const dlugie = {};
  const duszekDlugi = (nazwa, obraz, alfa, dlugosc, brzeg) => {
    const W = 256;
    const b = Math.max(1, Math.round(W * brzeg / dlugosc));
    if (b * 2 >= W) { duszek(obraz, alfa); return; }
    const pol = obraz.width / 2, h = obraz.height;
    const d = dlugie[nazwa] || (dlugie[nazwa] = { plotno: plotnoPomocnicze(W, h), b: -1 });
    if (d.b !== b) {
      const k = d.plotno.getContext("2d");
      k.clearRect(0, 0, W, h);
      k.drawImage(obraz, 0, 0, pol, h, 0, 0, b, h);
      k.drawImage(obraz, pol - 1, 0, 2, h, b, 0, W - 2 * b, h);
      k.drawImage(obraz, pol, 0, pol, h, W - b, 0, b, h);
      d.b = b;
    }
    duszek(d.plotno, alfa);
  };

  /* ---------- rysowanie klatki ---------- */
  const rysuj = () => {
    const SW = plotno.width, SH = plotno.height;
    prosto();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, SW, SH);
    if (!stan || SW < 8 || SH < 8) return;

    SZER = p.szer.v;
    BIEG = p.bieg.v;
    const gr = p.grubosc.v, nosekW = Math.max(gr, p.nosekW.v), nosek = p.nosek.v;
    const bryla = p.bryla.v, sciana = p.sciana.v, dywan = p.dywan.v, podst = p.podst.v, led = p.led.v;
    const przyg = 1 - 0.42 * led;          // przy włączonych LED-ach reszta sceny ciemnieje
    const polysk = 1 - p.surowe.v;         // surowe drewno nie błyszczy

    /* Bieg: sumy narastające rozmiarów stopni. */
    let n = 0, z = 0, y = 0;
    for (let i = 0; i < MAKS; i += 1) {
      const e = kroki[i].v;
      E[i] = e; Z[i] = z; z += BIEG * e; y += WYS * e; Y[i] = y;
      if (e > 0.002) n = i + 1;
    }
    Z[MAKS] = z;
    const dlug = z, wysok = y;
    if (!n) return;

    /* Kamera. Skalę liczymy bez kołysania, żeby model nie „oddychał”. */
    const amp = Math.min(3.2, Math.max(0, obrot - OBROT_MIN + 1), Math.max(0, OBROT_MAX - obrot + 1));
    const katO = (OBROT0 + obrot + amp * kolys * Math.sin(faza / 1650)) * RAD;
    const katP = (pochyl + 0.7 * kolys * Math.sin(faza / 2300 + 1)) * RAD;
    const so = Math.sin(katO), co = Math.cos(katO), sp = Math.sin(katP), cp = Math.cos(katP);
    const fo = (OBROT0 + obrot) * RAD, fp = pochyl * RAD;
    /* Przy składaniu stopnie znikają od góry wolniej, niż maleje docelowy wymiar biegu,
       więc kadr obejmuje też to, co jeszcze stoi. Inaczej kamera przycina górne stopnie. */
    const x0 = -PL_DAL * (1 - sciana), x1 = SZER + PL_BLISKO, y1 = Math.max(p.wys.v, wysok) + sciana * SC_GORA;
    const z0 = -PL_PRZOD, z1 = Math.max(p.dlug.v, dlug) + PL_TYL;
    const bw = (x1 - x0) * Math.abs(Math.cos(fo)) + (z1 - z0) * Math.abs(Math.sin(fo));
    const bh = y1 * Math.cos(fp) + ((z1 - z0) * Math.abs(Math.cos(fo)) + (x1 - x0) * Math.abs(Math.sin(fo))) * Math.sin(fp);
    const mB = clamp(0.065 * SW, 14 * dpr, 60 * dpr);
    const mG = clamp(0.085 * SH, 12 * dpr, 40 * dpr);
    const mD = clamp(0.13 * SH, 18 * dpr, 58 * dpr);
    const s = Math.min((SW - 2 * mB) / bw, (SH - mG - mD) / bh);
    Xx = s * co; Xy = s * so * sp; Yy = -s * cp; Zx = s * so; Zy = -s * co * sp;
    ox = SW / 2 - ((x0 + x1) / 2 * Xx + (z0 + z1) / 2 * Zx);
    oy = mG + (SH - mG - mD) / 2 - ((x0 + x1) / 2 * Xy + y1 / 2 * Yy + (z0 + z1) / 2 * Zy);

    material(s);
    const lw = dpr >= 1.5 ? 1.5 : 1;
    const prawa = so >= 0;                 // widać prawy bok biegu
    const bokWidac = Math.abs(so) > 0.012;
    const przodWidac = co > 0.012;
    const xb = prawa ? SZER : 0;           // bok bliższy kamerze
    const xa = SZER - xb;                  // bok dalszy
    const cBok = (prawa ? CIEN.prawy : CIEN.lewy) * przyg;
    const jasna = `rgba(255, 244, 224, ${(0.42 * (1 - 0.35 * led)).toFixed(3)})`;
    const ciemna = "rgba(12, 7, 3, .5)";

    /* --- 1. posadzka: ciemna płyta ze złotym obrysem, plama światła, cienie i światło pierwszego stopnia --- */
    const pz1 = dlug + PL_TYL;
    const zlotaLinia = (ax, bx) => {
      const g = ctx.createLinearGradient(Math.min(ax, bx), 0, Math.max(ax, bx) + 1, 0);
      g.addColorStop(0, "#b08a3e"); g.addColorStop(0.3, "#f0dca0"); g.addColorStop(0.55, "#cba55a");
      g.addColorStop(0.78, "#f7ebc6"); g.addColorStop(1, "#b48d42");
      return g;
    };
    const plyta = () => {
      prosto();
      ctx.beginPath();
      ctx.moveTo(px(x0, z0), py(x0, 0, z0)); ctx.lineTo(px(x1, z0), py(x1, 0, z0));
      ctx.lineTo(px(x1, pz1), py(x1, 0, pz1)); ctx.lineTo(px(x0, pz1), py(x0, 0, pz1));
      ctx.closePath();
    };
    plyta();
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = rgb(POSADZKA, 1 - 0.25 * led);
    ctx.fill();
    if (uklad(-1300, 0, -1250, SZER + 2600, 0, 0, 0, 0, dlug + 2100)) duszek(D.posadzka, 0.2 * (1 - 0.4 * led));
    if (uklad(-190, 0, -230, SZER + 420, 0, 0, 0, 0, dlug + 520)) duszekDlugi("styk", D.styk, lerp(0.42, 0.6, bryla), SZER + 420, 710);
    if (bryla > 0.004 && uklad(-50, 0, -65, SZER + 110, 0, 0, 0, 0, Math.min(dlug, SPOD * BIEG / WYS + 70) + 135)) duszekDlugi("stykBliski", D.styk, 0.7 * bryla, SZER + 110, 555);
    if (led > 0.004 && uklad(-60, 0, -330, SZER + 120, 0, 0, 0, 0, 400)) {
      ctx.globalCompositeOperation = "lighter";
      duszekDlugi("plama", D.plama, 0.46 * led * E[0], SZER + 120, 560);
    }
    ctx.restore();
    plyta();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = zlotaLinia(px(x0, z0), px(x1, pz1));
    ctx.lineWidth = lw;
    ctx.stroke();
    ctx.globalAlpha = 1;

    /* --- 2. ściana za schodami półkowymi --- */
    if (sciana > 0.004) {
      const zs0 = z0, zs1 = pz1, ys1 = wysok + SC_GORA;
      /* Gdy kamera przechodzi na drugą stronę ściany, ściana znika i zostaje sam złoty obrys. */
      const odslona = sciana * gladko(clamp((katO / RAD - 0.8) / 7));
      prosto();
      ctx.beginPath();
      ctx.moveTo(px(0, zs0), py(0, 0, zs0)); ctx.lineTo(px(0, zs0), py(0, ys1, zs0));
      ctx.lineTo(px(0, zs1), py(0, ys1, zs1)); ctx.lineTo(px(0, zs1), py(0, 0, zs1));
      ctx.closePath();
      if (odslona > 0.004) {
        const mur = ctx.createLinearGradient(0, py(0, ys1, zs1), 0, py(0, 0, zs0));
        mur.addColorStop(0, rgb(MUR[0], 1 - 0.3 * led));
        mur.addColorStop(1, rgb(MUR[1], 1 - 0.3 * led));
        ctx.globalAlpha = odslona * 0.96;
        ctx.fillStyle = mur;
        ctx.fill();
        for (let i = 0; i < n; i += 1) {
          const e = E[i];
          if (e < 0.05) continue;
          const t = gr * e, zf = Z[i] - nosek * e, gl = (BIEG + nosek) * e;
          /* cień wokół miejsca, w którym stopień wchodzi w ścianę */
          if (uklad(0, Y[i] + 85 * e, zf - 90 * e, 0, 0, gl + 190 * e, 0, -(t + 250 * e), 0)) {
            duszek(D.cien, 0.85 * odslona * e * (1 - 0.5 * led));
          }
          /* poświata LED na ścianie: światło spod stopnia i odbite od stopnia poniżej */
          if (led > 0.004 && uklad(0, Y[i] - t + 330 * e, zf - 400 * e, 0, 0, 900 * e, 0, -760 * e, 0)) {
            ctx.globalCompositeOperation = "lighter";
            duszek(D.krag, 0.5 * led * odslona * e);
            ctx.globalCompositeOperation = "source-over";
          }
        }
        prosto();
        ctx.beginPath();
        ctx.moveTo(px(0, zs0), py(0, 0, zs0)); ctx.lineTo(px(0, zs0), py(0, ys1, zs0));
        ctx.lineTo(px(0, zs1), py(0, ys1, zs1)); ctx.lineTo(px(0, zs1), py(0, 0, zs1));
        ctx.closePath();
      }
      ctx.globalAlpha = sciana * lerp(0.4, 0.78, odslona / Math.max(sciana, 0.001));
      ctx.strokeStyle = zlotaLinia(px(0, zs0), px(0, zs1));
      ctx.lineWidth = lw;
      ctx.stroke();
    }

    /* --- 3. bok płyty biegu (tynk): jedna łamana pod wszystkimi stopniami --- */
    if (bryla > 0.004 && bokWidac) {
      prosto();
      ctx.beginPath();
      ctx.moveTo(px(xb, 0), py(xb, 0, 0));
      for (let i = 0; i < n; i += 1) {
        const yy = Y[i] - gr * E[i];
        ctx.lineTo(px(xb, Z[i]), py(xb, yy, Z[i]));
        ctx.lineTo(px(xb, Z[i + 1]), py(xb, yy, Z[i + 1]));
      }
      const yk = wysok - SPOD;
      if (yk > 4) {
        ctx.lineTo(px(xb, dlug), py(xb, yk, dlug));
        ctx.lineTo(px(xb, SPOD * BIEG / WYS), py(xb, 0, SPOD * BIEG / WYS));
      } else ctx.lineTo(px(xb, dlug), py(xb, 0, dlug));
      ctx.closePath();
      ctx.globalAlpha = bryla;
      const gora = py(xb, wysok, dlug), dol = Math.max(py(xb, 0, 0), py(xb, 0, dlug));
      const g = ctx.createLinearGradient(0, gora, 0, dol + 1);
      const mocBoku = cBok / CIEN.prawy;
      g.addColorStop(0, rgb(TYNK_BOK[0], mocBoku));
      g.addColorStop(1, rgb(TYNK_BOK[1], mocBoku));
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = "rgba(12, 7, 3, .42)";
      ctx.stroke();
    }

    /* --- 4. stopnie od dołu do góry --- */
    for (let i = 0; i < n; i += 1) {
      const e = E[i];
      if (e < 0.002) continue;
      const yp = i ? Y[i - 1] : 0, yt = Y[i], zr = Z[i], zb = Z[i + 1];
      const t = gr * e, nh = nosekW * e, ns = nosek * e, zf = zr - ns;
      const gleb = BIEG + nosek;
      const dal = 1 - 0.11 * (n > 1 ? i / (n - 1) : 0);      // dalsze stopnie odrobinę gasną
      const ton = (1 + (los(i, 5) - 0.5) * 0.06) * przyg * dal;
      const su = 12 + los(i, 1) * Math.max(0, TEX - SZER - 24), sv = 12 + los(i, 2) * (TEX - 640);
      const wyzej = i + 1 < n ? E[i + 1] : 0;

      /* podstopień: tynk albo drewno; przy dywanowych tekstura biegnie dalej ze stopnia */
      const hr = yt - t - yp;
      if (bryla > 0.004 && hr > 0.5) {
        if (przodWidac && uklad(0, yt - t, zr, SZER, 0, 0, 0, -hr, 0)) {
          if (podst < 0.996) gladz(rgb(TYNK, CIEN.przod * przyg * dal), bryla);
          if (podst > 0.004) {
            if (dywan > 0.5) drewno(su, sv + gleb + gr, SZER, WYS - gr, CIEN.przod * ton, bryla * podst);
            else drewno(12 + los(i, 3) * Math.max(0, TEX - SZER - 24), 12 + los(i, 4) * (TEX - 230), SZER, WYS - gr, CIEN.przod * 0.88 * ton, bryla * podst);
          }
          /* cień noska na podstopniu i zaciemnienie przy stopniu poniżej */
          const pod = Math.min(hr, (24 + ns * 1.9) * e);
          if (nosek > 0.5 && uklad(0, yt - t, zr, SZER, 0, 0, 0, -pod, 0)) zacien(bryla * 0.62 * clamp(nosek / 30) * (1 - 0.7 * led));
          if (uklad(0, yp, zr, SZER, 0, 0, 0, Math.min(hr, 34 * e), 0)) zacien(bryla * 0.3);
          if (led > 0.004 && uklad(0, yt - t, zr, SZER, 0, 0, 0, -hr, 0)) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = led * bryla * e * 0.9 * lerp(1, odbicie, podst);
            ctx.fillStyle = gZar;
            ctx.fillRect(0, 0, 1, 1);
            ctx.globalCompositeOperation = "source-over";
          }
        }
        /* bok podstopnia: cienka deska, a przy dywanowych pełna grubość „dywanu” */
        if (bokWidac && podst > 0.004) {
          const rt = lerp(15, gr, dywan) * e, tp = i ? gr * E[i - 1] : 0;
          const hb = hr + dywan * tp;
          if (uklad(xb, yt - t, zr, 0, -hb, 0, 0, 0, rt)) drewno(10 + los(i, 8) * (TEX - 320), 10 + los(i, 9) * (TEX - 120), hb / e, 60, cBok * ton / przyg, bryla * podst);
        }
      }

      /* stopień: góra, czoło, bok */
      if (uklad(0, yt, zb, SZER, 0, 0, 0, 0, zf - zb)) {
        drewno(su, sv, SZER, gleb, CIEN.gora * ton, 1);
        /* połysk lakieru przy przedniej krawędzi */
        if (polysk > 0.004 && uklad(0, yt, zf, SZER, 0, 0, 0, 0, (zb - zf) * 0.6)) { ctx.globalAlpha = 0.075 * przyg * polysk; ctx.fillStyle = gBlask; ctx.fillRect(0, 0, 1, 1); }
        /* przy ścianie stopień ciemnieje: widać, że w nią wchodzi */
        if (sciana > 0.004 && uklad(0, yt, zf, 0, 0, zb - zf, 110 * e, 0, 0)) zacien(0.5 * sciana * (1 - 0.5 * led));
        if (wyzej > 0.01) {
          /* zaciemnienie pod kolejnym stopniem (przy półkowych głębszy cień w szczelinie) */
          if (uklad(0, yt, zb, SZER, 0, 0, 0, 0, -lerp(120, 64, bryla) * e)) zacien(lerp(0.44, 0.34, bryla) * wyzej * (1 - 0.6 * led));
          if (led > 0.004 && uklad(0, yt, zb, SZER, 0, 0, 0, 0, -Math.min(zb - zf, 215 * e))) {
            ctx.globalCompositeOperation = "lighter";
            ctx.globalAlpha = led * wyzej * 0.62 * odbicie;
            ctx.fillStyle = gZar;
            ctx.fillRect(0, 0, 1, 1);
            ctx.globalCompositeOperation = "source-over";
          }
        }
      }
      if (przodWidac && uklad(0, yt, zf, SZER, 0, 0, 0, -nh, 0)) {
        drewno(su, sv + gleb, SZER, nosekW, CIEN.przod * ton, 1);
        if (dywan * bryla < 0.99 && uklad(0, yt - nh, zf, SZER, 0, 0, 0, nh, 0)) zacien(0.16 * (1 - dywan * bryla));
      }
      if (bokWidac) {
        const sbu = 10 + los(i, 6) * (TEX - 180), sbv = 10 + los(i, 7) * (TEX - 520);
        if (uklad(xb, yt, zf, 0, -t, 0, 0, 0, zb - zf)) drewno(sbu, sbv, gr, gleb * 1.6, cBok * ton / przyg, 1);
        if (nh > t + 0.6) {
          const dl = Math.max(0, ns - 2 * e);
          if (uklad(xb, yt - t, zf, 0, -(nh - t), 0, 0, 0, dl)) drewno(sbu, sbv, nosekW - gr, dl / e * 1.6, cBok * ton / przyg, 1);
        }
      }

      /* krawędzie: ciemne linie rozdzielają ściany, jasne łapią światło na kantach */
      prosto();
      ctx.lineWidth = lw;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = ciemna;
      ctx.beginPath();
      if (przodWidac) {
        ctx.moveTo(px(xa, zf), py(xa, yt, zf)); ctx.lineTo(px(xa, zf), py(xa, yt - nh, zf));
        if (bryla > 0.5 && hr > 0.5) {
          ctx.moveTo(px(xb, zr), py(xb, yp, zr)); ctx.lineTo(px(xb, zr), py(xb, yt - t, zr));
        }
      }
      ctx.moveTo(px(xa, zf), py(xa, yt, zf)); ctx.lineTo(px(xa, zb), py(xa, yt, zb));
      if (bokWidac) {
        ctx.moveTo(px(xb, zf), py(xb, yt - nh, zf));
        if (nh > t + 0.6) {
          const dl = Math.max(0, ns - 2 * e);
          ctx.lineTo(px(xb, zf + dl), py(xb, yt - nh, zf + dl)); ctx.lineTo(px(xb, zf + dl), py(xb, yt - t, zf + dl));
        }
        ctx.lineTo(px(xb, zb), py(xb, yt - t, zb)); ctx.lineTo(px(xb, zb), py(xb, yt, zb));
      }
      ctx.stroke();
      if (przodWidac && dywan * bryla < 0.97) {
        ctx.globalAlpha = 1 - dywan * bryla;
        ctx.beginPath();
        ctx.moveTo(px(xa, zf), py(xa, yt - nh, zf)); ctx.lineTo(px(xb, zf), py(xb, yt - nh, zf));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = jasna;
      ctx.beginPath();
      if (przodWidac) { ctx.moveTo(px(xa, zf), py(xa, yt, zf)); ctx.lineTo(px(xb, zf), py(xb, yt, zf)); }
      if (bokWidac) { ctx.lineTo(px(xb, zb), py(xb, yt, zb)); }
      ctx.stroke();
      if (przodWidac && bokWidac) {
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.moveTo(px(xb, zf), py(xb, yt, zf)); ctx.lineTo(px(xb, zf), py(xb, yt - nh, zf));
        ctx.stroke();
      }
    }

    /* --- 5. paski LED pod przednią krawędzią stopni: łuna i jasna oś (światło dodawane) --- */
    if (led > 0.004 && przodWidac) {
      prosto();
      ctx.globalCompositeOperation = "lighter";
      const r = clamp(s * 46, 5 * dpr, 30 * dpr);
      ctx.lineCap = "round";
      for (let i = 0; i < n; i += 1) {
        const e = E[i];
        if (e < 0.05) continue;
        const yd = Y[i] - nosekW * e, zf = Z[i] - nosek * e, m = 16 * e;
        const ax = px(m, zf), ay = py(m, yd, zf), bx = px(SZER - m, zf), by = py(SZER - m, yd, zf);
        ctx.setTransform(bx - ax, by - ay, 0, 2 * r, ax, ay - r * 0.72);
        ctx.globalAlpha = led * e * 0.95;
        ctx.drawImage(D.luna, 0, 0, 1, 1);
        prosto();
        ctx.globalAlpha = led * e;
        ctx.strokeStyle = "#fff1d4";
        ctx.lineWidth = clamp(s * 7, 1.1 * dpr, 3.2 * dpr);
        ctx.beginPath();
        ctx.moveTo(ax, ay + ctx.lineWidth * 0.5); ctx.lineTo(bx, by + ctx.lineWidth * 0.5);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
      ctx.globalCompositeOperation = "source-over";
    }
    prosto();
    ctx.globalAlpha = 1;
  };

  /* ---------- pętla: rysujemy tylko wtedy, gdy coś się zmienia ---------- */
  const krok = (t, dt) => {
    let ruch = false;
    for (let i = 0; i < lista.length; i += 1) if (lista[i].krok(t)) ruch = true;
    for (let i = 0; i < MAKS; i += 1) if (kroki[i].krok(t)) ruch = true;
    if (!chwyt && ped) {
      celObrot = clamp(celObrot + ped * dt, OBROT_MIN, OBROT_MAX);
      obrot = celObrot;
      ped *= Math.exp(-dt / 300);
      if (Math.abs(ped) < 0.004 || celObrot === OBROT_MIN || celObrot === OBROT_MAX) ped = 0;
      ruch = true;
    }
    const w = 1 - Math.exp(-dt / 90);
    if (Math.abs(celObrot - obrot) > 0.02) { obrot += (celObrot - obrot) * w; ruch = true; } else obrot = celObrot;
    if (Math.abs(celPochyl - pochyl) > 0.02) { pochyl += (celPochyl - pochyl) * w; ruch = true; } else pochyl = celPochyl;
    /* Łagodne kołysanie, gdy nikt nie dotyka modelu. */
    const wolno = kolysanie && weszlo && !chwyt && t - ostatniDotyk > 2600;
    const celK = wolno ? 1 : 0;
    if (kolys !== celK) {
      kolys += (celK - kolys) * (1 - Math.exp(-dt / (celK ? 1700 : 240)));
      if (Math.abs(celK - kolys) < 0.003) kolys = celK;
      ruch = true;
    }
    if (kolys > 0) { faza += dt; ruch = true; }
    return ruch;
  };
  const popros = () => { if (!raf && !koniec && widoczne) raf = requestAnimationFrame(klatka); };
  const klatka = (t) => {
    raf = 0;
    if (koniec || !widoczne) { ostatnia = 0; return; }
    const dt = ostatnia ? Math.min(64, t - ostatnia) : 16;
    ostatnia = t;
    const ruch = krok(t, dt);
    if (brudne || ruch) { brudne = false; rysuj(); }
    /* Pętla czeka też na moment, w którym ma się zacząć kołysanie. */
    if (ruch || (kolysanie && stan && !chwyt)) popros(); else ostatnia = 0;
  };
  const odswiez = () => { brudne = true; popros(); };

  /* ---------- rozmiar płótna ---------- */
  const dopasuj = () => {
    const w = plotno.clientWidth, h = plotno.clientHeight;
    if (!w || !h) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const sw = Math.max(1, Math.round(w * dpr)), sh = Math.max(1, Math.round(h * dpr));
    if (plotno.width !== sw || plotno.height !== sh) {
      plotno.width = sw;
      plotno.height = sh;
      rysuj();            // od razu, żeby po zmianie rozmiaru nie mignęło puste płótno
    }
  };
  /* Jeśli rozmiar płótna na stronie wynika z jego atrybutów (brak rozmiaru w CSS), przypinamy go,
     bo inaczej zmiana rozdzielczości rozpychałaby układ strony. */
  const przypnij = () => {
    const w = plotno.clientWidth, h = plotno.clientHeight;
    if (!w || !h) return false;
    const aw = plotno.width, ah = plotno.height;
    plotno.width = aw + 16; plotno.height = ah + 48;
    const zmW = plotno.clientWidth !== w, zmH = plotno.clientHeight !== h;
    plotno.width = aw; plotno.height = ah;
    if (zmW) plotno.style.width = `${w}px`;
    if (zmH) { plotno.style.aspectRatio = `${w} / ${h}`; plotno.style.height = "auto"; }
    return true;
  };
  let przypiete = przypnij();
  const ro = "ResizeObserver" in window ? new ResizeObserver(() => {
    if (!przypiete) przypiete = przypnij();
    dopasuj();
  }) : null;
  if (ro) ro.observe(plotno);

  /* ---------- wejście: schody wyrastają stopień po stopniu, gdy model pojawi się w oknie ---------- */
  const wejdz = () => {
    if (weszlo || !stan) return;
    weszlo = true;
    const odstep = Math.min(55, 620 / stan.ile);
    for (let i = 0; i < MAKS; i += 1) {
      if (i < stan.ile) kroki[i].cel(1, spokojnie ? 0 : 640, spokojnie ? 0 : 120 + i * odstep, wyjscie);
      else kroki[i].skocz(0);
    }
    p.led.cel(stan.led ? 1 : 0, spokojnie ? 0 : 900, spokojnie ? 0 : 300 + stan.ile * odstep);
    ostatniDotyk = performance.now();
    odswiez();
  };
  const io = "IntersectionObserver" in window ? new IntersectionObserver((wpisy) => {
    const w = wpisy[wpisy.length - 1];
    widoczne = w.isIntersecting;
    if (!widoczne) return;
    if (w.intersectionRatio >= 0.25) { pokazane = true; wejdz(); }
    odswiez();
  }, { threshold: [0, 0.25] }) : null;
  if (io) io.observe(plotno); else pokazane = true;

  /* ---------- obracanie: wskaźnik, bezwładność, klawiatura ---------- */
  const czulosc = () => clamp(190 / Math.max(1, plotno.clientWidth), 0.2, 0.5);   // stopnie na piksel
  const chwyc = (z) => {
    if (z.pointerType === "mouse" && z.button !== 0) return;
    chwyt = { id: z.pointerId, x: z.clientX, y: z.clientY, t: performance.now(), v: 0, dotyk: z.pointerType === "touch" };
    try { plotno.setPointerCapture(z.pointerId); } catch (blad) { /* wskaźnik bez przechwytywania */ }
    plotno.classList.add("mod-chwyt");
    ped = 0;
    celObrot = obrot;
    celPochyl = pochyl;
    odswiez();
  };
  const ciagnij = (z) => {
    if (!chwyt || z.pointerId !== chwyt.id) return;
    const t = performance.now(), dt = Math.max(1, t - chwyt.t), k = czulosc();
    const dx = z.clientX - chwyt.x, dy = z.clientY - chwyt.y;
    chwyt.x = z.clientX; chwyt.y = z.clientY; chwyt.t = t;
    /* Przeciągnięcie w prawo obraca model za palcem, czyli kamera idzie w lewo. */
    const przed = obrot;
    obrot = clamp(obrot - dx * k, OBROT_MIN, OBROT_MAX);
    celObrot = obrot;
    chwyt.v = lerp(chwyt.v, (obrot - przed) / dt, 0.45);
    /* Na ekranie dotykowym ruch w pionie przewija stronę (touch-action: pan-y). */
    if (!chwyt.dotyk) { pochyl = clamp(pochyl + dy * k * 0.7, POCHYL_MIN, POCHYL_MAX); celPochyl = pochyl; }
    odswiez();
  };
  const pusc = (z) => {
    if (!chwyt || (z && z.pointerId !== chwyt.id)) return;
    const przerwa = performance.now() - chwyt.t;
    ped = z && z.type === "pointerup" && !spokojnie && przerwa < 90 ? clamp(chwyt.v, -0.6, 0.6) : 0;
    try { plotno.releasePointerCapture(chwyt.id); } catch (blad) { /* już puszczony */ }
    chwyt = null;
    plotno.classList.remove("mod-chwyt");
    ostatniDotyk = performance.now();
    odswiez();
  };
  const klawisz = (z) => {
    if (z.altKey || z.ctrlKey || z.metaKey) return;
    const krokO = z.shiftKey ? 15 : 6;
    if (z.key === "ArrowLeft") celObrot = clamp(celObrot + krokO, OBROT_MIN, OBROT_MAX);
    else if (z.key === "ArrowRight") celObrot = clamp(celObrot - krokO, OBROT_MIN, OBROT_MAX);
    else if (z.key === "ArrowUp") celPochyl = clamp(celPochyl + 4, POCHYL_MIN, POCHYL_MAX);
    else if (z.key === "ArrowDown") celPochyl = clamp(celPochyl - 4, POCHYL_MIN, POCHYL_MAX);
    else if (z.key === "Home") { celObrot = 0; celPochyl = POCHYL0; }
    else return;
    z.preventDefault();
    ped = 0;
    if (spokojnie) { obrot = celObrot; pochyl = celPochyl; }
    ostatniDotyk = performance.now();
    odswiez();
  };
  const wroc = () => { celObrot = 0; celPochyl = POCHYL0; ped = 0; ostatniDotyk = performance.now(); odswiez(); };
  const zdarzenia = [["pointerdown", chwyc], ["pointermove", ciagnij], ["pointerup", pusc], ["pointercancel", pusc],
    ["lostpointercapture", pusc], ["keydown", klawisz], ["dblclick", wroc]];
  zdarzenia.forEach(([nazwa, f]) => plotno.addEventListener(nazwa, f));

  /* Płótno ma dać się obsłużyć z klawiatury; atrybutów ustawionych przez stronę nie ruszamy. */
  const dodane = [];
  const dopisz = (nazwa, wartosc) => { if (!plotno.hasAttribute(nazwa)) { plotno.setAttribute(nazwa, wartosc); dodane.push(nazwa); } };
  dopisz("tabindex", "0");
  dopisz("role", "img");
  dopisz("aria-label", "Model schodów. Przeciągnij albo użyj strzałek, aby go obrócić.");
  plotno.classList.add("mod-plotno");
  const dotykPrzed = plotno.style.touchAction;
  plotno.style.touchAction = "pan-y";

  const poWczytaniu = () => { matKlucz = ""; odswiez(); };
  [tekstury.dab, tekstury.jesion].forEach((w) => { if (!w.poziomy) w.czekaja.add(poWczytaniu); });

  /* ---------- API ---------- */
  const ustaw = (nowy) => {
    if (koniec || !nowy) return;
    const pierwszy = !stan;
    const s = Object.assign({}, stan || { typ: "klasyczne", drewno: "dab", kolor: null, gr: 30, dl: 100, szer: 30, ile: 15, podstopnie: true, led: false, lakier: true }, nowy);
    if (!TYPY[s.typ]) s.typ = "klasyczne";
    if (!DREWNA[s.drewno]) s.drewno = "dab";
    s.ile = clamp(Math.round(Number(s.ile) || 15), 1, MAKS);
    const typ = TYPY[s.typ];
    const gr = s.typ === "polkowe" ? clamp(Number(s.gr) >= 60 ? Number(s.gr) : 100, 60, 140) : clamp(Number(s.gr) || 30, 15, 80);
    /* Stopnie bez lakieru mają barwę surowego drewna, nawet jeśli w stanie został wybrany kolor. */
    const ton = s.lakier !== false && s.kolor ? barwa(s.kolor.barwa) : null;
    /* Stopień szeroki na 30 cm to 270 mm biegu i 30 mm nosa, więc bieg rośnie razem z szerokością. */
    /* Konfigurator pozwala na stopień do 4 m. */
    s.dl = clamp(Math.round(Number(s.dl) || 100), 40, 400);
    s.szer = clamp(Math.round(Number(s.szer) || 30), 20, 50);
    const bieg = s.szer * 10 - 30;
    const czas = pierwszy || spokojnie ? 0 : CZAS;

    p.grubosc.cel(gr, czas);
    /* Stopień klasyczny 22 mm ma z przodu pogrubiony nosek 42 mm. */
    p.nosekW.cel(s.typ === "klasyczne" && gr < 28 ? 42 : gr, czas);
    p.nosek.cel(typ.nosek, czas);
    p.bryla.cel(typ.bryla, czas);
    p.sciana.cel(typ.sciana, czas);
    p.dywan.cel(typ.dywan, czas);
    if (s.typ !== "polkowe") p.podst.cel(s.typ === "dywanowe" || s.podstopnie ? 1 : 0, czas);
    if (ton) {
      /* Z koloru naturalnego barwa pojawia się przenikaniem; między barwami płynnie zmienia się sam kolor. */
      const odRazu = p.kolor.v < 0.01 && p.kolor.b === 0 ? 0 : czas;
      p.r.cel(ton[0], odRazu); p.g.cel(ton[1], odRazu); p.b.cel(ton[2], odRazu);
    }
    p.kolor.cel(ton ? 1 : 0, czas);
    p.surowe.cel(s.lakier === false ? 1 : 0, czas);
    /* Wymiary schodów. Cel, który przychodzi w trakcie ruchu (przytrzymany przycisk − / + daje nowy co 60 ms),
       nie zaczyna ruchu od zera, tylko go kontynuuje; inaczej model stałby w miejscu aż do puszczenia przycisku. */
    const doCelu = (w, v) => { if (v !== w.b) w.cel(v, czas, 0, w.krok(performance.now()) ? wyjscie : plynnie); };
    doCelu(p.szer, s.dl * 10);
    doCelu(p.bieg, bieg);
    doCelu(p.dlug, s.ile * bieg);
    doCelu(p.wys, s.ile * WYS);

    if (pierwszy) { drewnoA = s.drewno; drewnoB = s.drewno; p.mieszanka.skocz(1); }
    else if (s.drewno !== drewnoB) {
      if (p.mieszanka.v >= 0.5) drewnoA = drewnoB;
      drewnoB = s.drewno;
      p.mieszanka.skocz(0);
      p.mieszanka.cel(1, czas);
      if (!czas) p.mieszanka.skocz(1);
    }

    const stareIle = stan ? stan.ile : 0;
    stan = s;
    if (!weszlo) { if (pokazane || spokojnie) wejdz(); }
    else {
      p.led.cel(s.led ? 1 : 0, spokojnie ? 0 : 700);
      if (s.ile !== stareIle) {
        const ileZmian = Math.abs(s.ile - stareIle), odstep = Math.min(48, 300 / ileZmian);
        for (let i = 0; i < MAKS; i += 1) {
          const jest = i < s.ile;
          const kolej = jest ? i - stareIle : stareIle - 1 - i;      // rosną od dołu, składają się od góry
          kroki[i].cel(jest ? 1 : 0, spokojnie ? 0 : 420, spokojnie ? 0 : Math.max(0, kolej) * odstep, jest ? wyjscie : plynnie);
        }
      }
    }
    odswiez();
  };

  /* Ustawia widok z kodu: { obrot, pochylenie, natychmiast, kolysanie }. Kąt obrotu liczymy od widoku domyślnego. */
  const widok = (o = {}) => {
    if (koniec) return;
    if (typeof o.obrot === "number") celObrot = clamp(o.obrot, OBROT_MIN, OBROT_MAX);
    if (typeof o.pochylenie === "number") celPochyl = clamp(o.pochylenie, POCHYL_MIN, POCHYL_MAX);
    if (typeof o.kolysanie === "boolean") kolysanie = o.kolysanie && !spokojnie;
    if (o.natychmiast || spokojnie) { obrot = celObrot; pochyl = celPochyl; if (!kolysanie) kolys = 0; }
    ped = 0;
    ostatniDotyk = performance.now();
    odswiez();
  };

  const zniszcz = () => {
    if (koniec) return;
    koniec = true;
    if (raf) cancelAnimationFrame(raf);
    if (ro) ro.disconnect();
    if (io) io.disconnect();
    zdarzenia.forEach(([nazwa, f]) => plotno.removeEventListener(nazwa, f));
    [tekstury.dab, tekstury.jesion].forEach((w) => w.czekaja.delete(poWczytaniu));
    dodane.forEach((nazwa) => plotno.removeAttribute(nazwa));
    plotno.classList.remove("mod-plotno", "mod-chwyt");
    plotno.style.touchAction = dotykPrzed;
    prosto();
    ctx.clearRect(0, 0, plotno.width, plotno.height);
    mat.width = 1; mat.height = 1; rob.width = 1; rob.height = 1;
    INSTANCJE.delete(plotno);
  };

  const api = { ustaw, zniszcz, widok };
  INSTANCJE.set(plotno, api);
  dopasuj();
  return api;
};

window.CzerneckiModel = { utworz };

} catch (blad) { console.error("[s-model3d.js]", blad); }
})();

/* ===== s-powiekszenie.js ===== */
;(function () {
try {
/* Powiększenie: wspólna przeglądarka zdjęć, ładowana na każdej stronie.

   Umowa: <a data-powieksz="grupa" href="duże zdjęcie" data-podpis="podpis"><img alt="opis"></a>
   (taki odnośnik daje k.powieksz). Zdjęcia z tej samej grupy, które nie leżą w elemencie
   [hidden], przegląda się strzałkami. Ten sam plik powtórzony w grupie liczy się raz
   (taśmy na stronie głównej mają kopie zdjęć).

   Okno <dialog> powstaje przy pierwszym użyciu. Klawisze: strzałki, Home, End, Esc.
   Dotyk: przesunięcie palcem w bok. Kliknięcie w tło zamyka, kliknięcie w zdjęcie pokazuje następne.
   Po zamknięciu fokus wraca na miniaturę oglądanego zdjęcia.
   Zdarzenie "czernecki:powiekszenie" na document (detail.otwarte: true albo false)
   pozwala innym scenom wstrzymać ruch w tle. */
const { el, spokojnie } = window.Czernecki;
const SVG = "http://www.w3.org/2000/svg";
const KRESKI = {
  wstecz: "M20 12H4M10 6l-6 6 6 6",
  dalej: "M4 12h16M14 6l6 6-6 6",
  zamknij: "M6 6l12 12M18 6L6 18",
};

let okno = null;        // części okna, zbudowane przy pierwszym otwarciu
let lista = [];         // odnośniki oglądanej grupy, bez powtórzeń
let nr = 0;             // numer oglądanego zdjęcia
let warstwa = 0;        // która z dwóch warstw pokazuje bieżące zdjęcie
let zeton = 0;          // unieważnia wczytania, które skończyły się za późno
let zamykanie = 0;
let bezKlikow = 0;      // chwilę po przesunięciu palcem kliknięcia nic nie robią
const zapas = new Map(); // sąsiednie zdjęcia wczytane z wyprzedzeniem

const ikona = (nazwa) => {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const kreska = document.createElementNS(SVG, "path");
  kreska.setAttribute("d", KRESKI[nazwa]);
  svg.append(kreska);
  return svg;
};

const guzik = (klasa, nazwa, rysunek) => {
  const b = el("button", { type: "button", class: `pow-guzik ${klasa}`, "aria-label": nazwa });
  b.append(ikona(rysunek));
  return b;
};

const wczytajZapas = (i) => {
  const link = lista[((i % lista.length) + lista.length) % lista.length];
  if (!link || zapas.has(link.href)) return;
  const obraz = new Image();
  obraz.decoding = "async";
  obraz.src = link.href;
  zapas.set(link.href, obraz);
  if (zapas.size > 8) zapas.delete(zapas.keys().next().value);
};

/* Pokazuje zdjęcie nr i. kierunek: 1 = następne (wchodzi z prawej), -1 = poprzednie, 0 = w miejscu. */
const pokaz = (i, kierunek = 0) => {
  const ile = lista.length;
  nr = ((i % ile) + ile) % ile;
  const link = lista[nr];
  const mini = link.querySelector("img");
  const stara = okno.kadry[warstwa];
  warstwa = 1 - warstwa;
  const nowa = okno.kadry[warstwa];
  const moj = ++zeton;

  // Wymiary dużego zdjęcia znamy z atrybutów miniatury, więc ramka nie skacze podczas wczytywania.
  const szer = mini ? Number(mini.getAttribute("width")) : 0;
  const wys = mini ? Number(mini.getAttribute("height")) : 0;
  const wymiary = (s, w) => { nowa.style.setProperty("--pw", s); nowa.style.setProperty("--ph", w); };
  wymiary(szer || 4, wys || 3);

  // Do czasu wczytania dużego pliku w ramce widać miniaturę, którą przeglądarka już ma.
  const maly = mini ? (mini.currentSrc || mini.src) : "";
  nowa.style.backgroundImage = maly ? `url("${maly.replace(/["\\\n]/g, encodeURIComponent)}")` : "";
  const foto = el("img", { class: "pow-foto", alt: mini ? mini.alt : (link.dataset.podpis || ""), decoding: "async", draggable: "false" });
  const gotowe = () => {
    if (moj !== zeton) return;
    if (!(szer && wys) && foto.naturalWidth) wymiary(foto.naturalWidth, foto.naturalHeight);
    foto.classList.add("pow-foto--jest");
  };
  foto.addEventListener("load", gotowe);
  foto.src = link.href;
  nowa.replaceChildren(foto);
  if (foto.complete && foto.naturalWidth) gotowe();

  // Przejście: nowa warstwa startuje z boku bez animacji, potem obie zamieniają się miejscami.
  nowa.classList.add("pow-kadr--bez");
  nowa.classList.remove("pow-kadr--jest");
  nowa.style.setProperty("--pow-k", kierunek);
  nowa.style.removeProperty("--pow-dx");
  void nowa.offsetWidth;
  nowa.classList.remove("pow-kadr--bez");
  nowa.classList.add("pow-kadr--jest");
  nowa.removeAttribute("aria-hidden");
  if (stara !== nowa) {
    stara.style.setProperty("--pow-k", -kierunek);
    stara.classList.remove("pow-kadr--jest");
    stara.style.removeProperty("--pow-dx");
    stara.setAttribute("aria-hidden", "true");
  }

  const podpis = link.dataset.podpis || "";
  okno.podpis.textContent = podpis;
  okno.biezacy.textContent = String(nr + 1);
  okno.wszystkich.textContent = ` / ${ile}`;
  okno.glos.textContent = ile > 1 ? `Zdjęcie ${nr + 1} z ${ile}. ${podpis}` : podpis;
  if (ile > 1) { wczytajZapas(nr + 1); wczytajZapas(nr - 1); }
};

const zamknij = () => {
  if (!okno || !okno.dialog.open || okno.dialog.classList.contains("pow--zamyka")) return;
  const koniec = () => { okno.dialog.classList.remove("pow--zamyka"); if (okno.dialog.open) okno.dialog.close(); };
  if (spokojnie) { koniec(); return; }
  okno.dialog.classList.add("pow--zamyka");
  zamykanie = setTimeout(koniec, 310);
};

const zbuduj = () => {
  const dialog = el("dialog", { class: "pow", "aria-label": "Powiększone zdjęcie" });
  const scena = el("div", { class: "pow-scena", tabindex: "-1" });
  const pole = el("div", { class: "pow-pole" });
  const ramy = el("div", { class: "pow-okno" });
  const kadry = [el("div", { class: "pow-kadr" }), el("div", { class: "pow-kadr" })];
  ramy.append(...kadry);
  const zamknijB = guzik("pow-zamknij", "Zamknij powiększenie", "zamknij");
  const wstecz = guzik("pow-wstecz", "Poprzednie zdjęcie", "wstecz");
  const dalej = guzik("pow-dalej", "Następne zdjęcie", "dalej");
  pole.append(ramy, wstecz, dalej);
  const pasek = el("div", { class: "pow-pasek" });
  const podpis = el("p", { class: "pow-podpis" });
  const licznik = el("p", { class: "pow-licznik", "aria-hidden": "true" });
  const biezacy = el("span", { class: "pow-nr" });
  const wszystkich = el("span", { class: "pow-z" });
  licznik.append(biezacy, wszystkich);
  pasek.append(podpis, licznik);
  const glos = el("p", { class: "ukryte", "aria-live": "polite", "aria-atomic": "true" });
  scena.append(zamknijB, pole, pasek, glos);
  dialog.append(scena);
  document.body.append(dialog);

  const krok = (o) => { if (lista.length > 1) pokaz(nr + o, o); };

  dialog.addEventListener("click", (z) => {
    if (Date.now() < bezKlikow) return;
    const b = z.target.closest(".pow-guzik");
    if (b === zamknijB) zamknij();
    else if (b === wstecz) krok(-1);
    else if (b === dalej) krok(1);
    else if (z.target.closest(".pow-kadr")) krok(1);
    else if (!z.target.closest(".pow-pasek")) zamknij();
  });

  dialog.addEventListener("keydown", (z) => {
    if (z.metaKey || z.ctrlKey || z.altKey) return;
    const k = z.key;
    if (k === "ArrowRight") krok(1);
    else if (k === "ArrowLeft") krok(-1);
    else if (k === "Home") { if (lista.length > 1 && nr !== 0) pokaz(0, -1); }
    else if (k === "End") { if (lista.length > 1 && nr !== lista.length - 1) pokaz(lista.length - 1, 1); }
    else if (k === "Escape") zamknij();
    else if (k === " " && z.target.closest("button")) return;
    else if (!["ArrowUp", "ArrowDown", "PageUp", "PageDown", " "].includes(k)) return;
    z.preventDefault(); // strona pod spodem nie przewija się klawiszami
  });
  dialog.addEventListener("cancel", (z) => { z.preventDefault(); zamknij(); });

  /* Kółko i gładzik: strona pod spodem stoi. Poziomy ruch dwoma palcami zmienia zdjęcie,
     jedno zdjęcie na jeden gest (blokada puszcza, gdy gładzik ucichnie). */
  let droga = 0;
  let zajety = false;
  let cisza = 0;
  dialog.addEventListener("wheel", (z) => {
    if (z.ctrlKey) return; // szczypanie na gładziku: powiększanie strony zostaje
    z.preventDefault();
    clearTimeout(cisza);
    cisza = setTimeout(() => { zajety = false; droga = 0; }, 160);
    if (zajety || Math.abs(z.deltaX) <= Math.abs(z.deltaY)) return;
    droga += z.deltaX;
    if (Math.abs(droga) > 70) { zajety = true; krok(droga > 0 ? 1 : -1); droga = 0; }
  }, { passive: false });

  /* Dotyk: zdjęcie idzie za palcem, po puszczeniu zmienia się albo wraca na miejsce. */
  let gest = null;
  pole.addEventListener("pointerdown", (z) => {
    if (z.pointerType === "mouse" || !z.isPrimary || lista.length < 2) return;
    gest = { id: z.pointerId, x: z.clientX, y: z.clientY, dx: 0, czas: performance.now(), ruch: false };
  });
  pole.addEventListener("pointermove", (z) => {
    if (!gest || z.pointerId !== gest.id) return;
    const dx = z.clientX - gest.x;
    const dy = z.clientY - gest.y;
    if (!gest.ruch) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy)) return;
      gest.ruch = true;
      dialog.classList.add("pow--ciagnie");
      try { pole.setPointerCapture(z.pointerId); } catch (blad) { /* starsze przeglądarki */ }
    }
    gest.dx = dx;
    kadry[warstwa].style.setProperty("--pow-dx", `${dx.toFixed(1)}px`);
  });
  const puszczenie = (z) => {
    if (!gest || z.pointerId !== gest.id) return;
    const g = gest;
    gest = null;
    dialog.classList.remove("pow--ciagnie");
    if (!g.ruch) return;
    bezKlikow = Date.now() + 400;
    const szybko = Math.abs(g.dx) / Math.max(1, performance.now() - g.czas) > 0.45;
    if (z.type === "pointerup" && (Math.abs(g.dx) > 72 || (szybko && Math.abs(g.dx) > 26))) krok(g.dx < 0 ? 1 : -1);
    else kadry[warstwa].style.removeProperty("--pow-dx");
  };
  pole.addEventListener("pointerup", puszczenie);
  pole.addEventListener("pointercancel", puszczenie);

  dialog.addEventListener("close", () => {
    clearTimeout(zamykanie);
    zeton += 1;
    dialog.classList.remove("pow--zamyka", "pow--ciagnie");
    document.dispatchEvent(new CustomEvent("czernecki:powiekszenie", { detail: { otwarte: false } }));
    const link = lista[nr];
    if (!link || !link.isConnected) return;
    link.focus({ preventScroll: true });
    const r = link.getBoundingClientRect();
    if (r.bottom < 90 || r.top > innerHeight - 40) link.scrollIntoView({ block: "center" });
  });

  return { dialog, scena, kadry, podpis, biezacy, wszystkich, glos };
};

const otworz = (link) => {
  if (!okno) okno = zbuduj();
  clearTimeout(zamykanie);
  okno.dialog.classList.remove("pow--zamyka");
  const grupa = link.dataset.powieksz;
  const znane = new Set();
  lista = [...document.querySelectorAll("a[data-powieksz]")].filter((a) => {
    if (a.dataset.powieksz !== grupa || a.closest("[hidden]") || znane.has(a.href)) return false;
    znane.add(a.href);
    return true;
  });
  let start = lista.findIndex((a) => a.href === link.href);
  if (start < 0) { lista = [link]; start = 0; }
  okno.dialog.classList.toggle("pow--jedno", lista.length < 2);
  okno.kadry.forEach((k) => { k.classList.add("pow-kadr--bez"); k.classList.remove("pow-kadr--jest"); k.replaceChildren(); });
  pokaz(start, 0);
  if (!okno.dialog.open) okno.dialog.showModal();
  okno.scena.focus({ preventScroll: true });
  document.dispatchEvent(new CustomEvent("czernecki:powiekszenie", { detail: { otwarte: true } }));
};

/* Faza przechwytywania: jesteśmy przed skryptem przejść między stronami, który inaczej
   potraktowałby odnośnik do zdjęcia jak zwykłą podstronę. Klik z Cmd, Ctrl, Shift lub Alt
   i środkowym przyciskiem zostaje zwykłym odnośnikiem. */
document.addEventListener("click", (z) => {
  if (z.defaultPrevented || z.button !== 0 || z.metaKey || z.ctrlKey || z.shiftKey || z.altKey) return;
  const link = z.target instanceof Element ? z.target.closest("a[data-powieksz]") : null;
  if (!link || !link.href || typeof HTMLDialogElement !== "function") return;
  z.preventDefault();
  otworz(link);
}, true);

} catch (blad) { console.error("[s-powiekszenie.js]", blad); }
})();

/* ===== p-oferta.js ===== */
;(function () {
try {
/* Podstrona oferty. Bez JavaScriptu wszystko działa jak zwykła strona:
   galeria jest od razu cała, a przyciski „Poproś o wycenę” prowadzą do strony kontaktu.

   1. Długa galeria realizacji: przycisk „Pokaż wszystkie zdjęcia” odsłania resztę.
      Otwarcie powiększenia też ją odsłania, bo w powiększeniu przegląda się wszystkie zdjęcia,
      a po zamknięciu fokus wraca na miniaturę ostatnio oglądanego.
   2. „Poproś o wycenę”: formularz jest na dole tej samej strony, więc zamiast przechodzić
      do kontaktu wybieramy w nim temat (zdarzenie „czernecki:zapytanie”) i przewijamy do niego. */
const { $, $$ } = window.Czernecki;
const zwykly = (z) => !z.defaultPrevented && z.button === 0 && !(z.metaKey || z.ctrlKey || z.shiftKey || z.altKey);

$$("[data-of-galeria]").forEach((galeria) => {
  const guzik = $("[data-of-wiecej]", galeria.parentElement);
  if (!guzik) return;
  const rozwin = () => {
    if (galeria.classList.contains("of-gal--cala")) return null;
    const pierwsze = $$("a", galeria).find((a) => a.offsetParent === null);
    galeria.classList.add("of-gal--cala");
    guzik.parentElement.hidden = true;
    return pierwsze;
  };
  guzik.addEventListener("click", () => {
    const pierwsze = rozwin();
    if (pierwsze) pierwsze.focus({ preventScroll: true });
  });
  galeria.addEventListener("click", (z) => {
    if (z.button === 0 && !(z.metaKey || z.ctrlKey || z.shiftKey || z.altKey) && z.target.closest("a[data-powieksz]")) rozwin();
  });
});

const formularz = document.getElementById("formularz");
if (formularz) {
  $$("[data-of-zapytanie]").forEach((a) => a.addEventListener("click", (z) => {
    if (!zwykly(z)) return;
    z.preventDefault();
    const przed = scrollY;
    document.dispatchEvent(new CustomEvent("czernecki:zapytanie", { detail: { temat: a.dataset.ofZapytanie, opis: "" } }));
    // Gdyby scena kontaktu nie zareagowała, przewijamy sami: przycisk nigdy nie zostaje martwy.
    setTimeout(() => {
      const r = formularz.getBoundingClientRect();
      if (Math.abs(scrollY - przed) < 2 && (r.top > innerHeight * 0.6 || r.bottom < 0)) formularz.scrollIntoView({ block: "start" });
    }, 350);
  }));
}

} catch (blad) { console.error("[p-oferta.js]", blad); }
})();

/* ===== p-poradnik.js ===== */
;(function () {
try {
/* Poradnik: kalkulator wygodnych wymiarów i złoty znacznik w spisie treści. */
const { $, $$, el, naRuch } = window.Czernecki;

/* ---------- kalkulator wygodnych wymiarów ----------
   Dla wysokości H (cm) pokazuje warianty z wysokością stopnia od 15,5 do 19 cm.
   Te same obliczenia robi generator/tresc.py dla wartości początkowej. */
const wym = $("[data-wymiary]");
if (wym) {
  const pole = $("input", wym);
  const tabela = $(".tabela", wym);
  const cialo = $("tbody", wym);
  const info = $("#wys-info", wym);
  const tekstInfo = info.textContent;
  const lb = (x) => x.toFixed(1).replace(".", ",");
  const kom = (tekst) => el("td", {}, tekst);

  const wiersz = ([n, h], wybrany) => {
    const tr = el("tr");
    const th = el("th", { scope: "row" }, String(n));
    if (wybrany) {
      tr.className = "wybrany";
      th.append(" ", el("span", { class: "plakietka" }, "najbliżej 17 cm"));
    }
    tr.append(th,
      kom(`${lb(h)} cm`),
      kom(`${lb(60 - 2 * h)}–${lb(65 - 2 * h)} cm`),
      kom(`${Math.round((n - 1) * (63 - 2 * h))} cm`));
    return tr;
  };

  const brak = () => {
    const tr = el("tr", { class: "art-brak" });
    tr.append(el("th", { scope: "row" }, "–"), kom("–"), kom("–"), kom("–"));
    return tr;
  };

  const licz = () => {
    const H = parseFloat(String(pole.value).replace(",", "."));
    const poprawna = H >= 100 && H <= 600;
    pole.setAttribute("aria-invalid", String(!poprawna));
    info.classList.toggle("art-blad", !poprawna);
    info.textContent = poprawna ? tekstInfo : "Wpisz wysokość od 100 do 600 cm.";
    if (!poprawna) {
      // Zostawiamy wysokość tabeli, żeby tekst pod kalkulatorem nie skakał podczas pisania.
      tabela.style.minHeight = `${tabela.offsetHeight}px`;
      cialo.replaceChildren(brak());
      return;
    }
    const warianty = [];
    for (let n = Math.ceil(H / 19); n <= Math.floor(H / 15.5); n += 1) warianty.push([n, H / n]);
    const naj = warianty.reduce((a, b) => (Math.abs(b[1] - 17) < Math.abs(a[1] - 17) ? b : a), warianty[0]);
    cialo.replaceChildren(...warianty.map((w) => wiersz(w, w === naj)));
    tabela.style.minHeight = "";
  };
  pole.addEventListener("input", licz);
  pole.addEventListener("change", licz);
}

/* ---------- spis treści: złoty znacznik przy czytanym rozdziale ---------- */
const spis = $(".art-bok .spis");
if (spis) {
  const linki = $$('a[href^="#"]', spis);
  const pary = linki
    .map((a) => [a, document.getElementById(decodeURIComponent(a.getAttribute("href").slice(1)))])
    .filter(([, cel]) => cel);
  const znak = el("span", { class: "art-znak", "aria-hidden": "true" });
  spis.append(znak);
  let aktywny = -2;
  const ustaw = (nr) => {
    aktywny = nr;
    pary.forEach(([a], i) => {
      if (i === nr) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    });
    if (nr < 0) { znak.style.opacity = "0"; return; }
    const a = pary[nr][0];
    znak.style.opacity = "1";
    znak.style.transform = `translate3d(0, ${a.offsetTop + 4}px, 0) scaleY(${Math.max(a.offsetHeight - 8, 8)})`;
  };
  if (pary.length) naRuch(({ vh }) => {
    const prog = vh * 0.36;
    let nr = -1;
    for (let i = 0; i < pary.length; i += 1) {
      if (pary[i][1].getBoundingClientRect().top <= prog) nr = i; else break;
    }
    if (nr !== aktywny) ustaw(nr);
  });
  // Po zmianie szerokości okna pozycje odnośników się przesuwają.
  addEventListener("resize", () => { if (aktywny >= 0) ustaw(aktywny); });
}

} catch (blad) { console.error("[p-poradnik.js]", blad); }
})();

/* ===== p-realizacje.js ===== */
;(function () {
try {
/* Galeria realizacji: filtry kategorii.
   Filtr ukrywa pozycje atrybutem hidden, więc wspólne powiększenie (scena „powiekszenie”)
   przegląda tylko wybraną kategorię. Adres ?kat=stal otwiera galerię od razu z filtrem
   (tak linkują kategorie ze strony głównej). */
const { $, $$, naRuch, spokojnie } = window.Czernecki;
const siatka = $("[data-galeria]");
const pasek = $("[data-gal-filtry]");
if (siatka && pasek) {
  const pozycje = $$("li", siatka);
  const chipy = $$("[data-filtr]", pasek);
  const tasma = $(".gal-chipy", pasek);
  const stan = $("[data-gal-stan]");
  const zdjec = (n) => (n === 1 ? "zdjęcie" : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "zdjęcia" : "zdjęć"));
  let wybrana = "";
  let czeka = 0;

  /* Kolejność odsłaniania przy przewijaniu: od lewej kolumny do prawej. */
  const kolumny = () => {
    const widoczne = pozycje.filter((li) => !li.hidden);
    const lewe = [...new Set(widoczne.map((li) => li.offsetLeft))].sort((a, b) => a - b);
    widoczne.forEach((li) => li.style.setProperty("--k", lewe.indexOf(li.offsetLeft)));
  };

  const zaznacz = (kat) => chipy.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.filtr === kat)));

  const pokazChip = (kat) => {
    const chip = chipy.find((c) => c.dataset.filtr === kat);
    if (!chip || tasma.scrollWidth <= tasma.clientWidth) return;
    const lewo = chip.offsetLeft - tasma.offsetLeft - (tasma.clientWidth - chip.offsetWidth) / 2;
    tasma.scrollTo({ left: lewo, behavior: spokojnie ? "auto" : "smooth" });
  };

  const zastosuj = (kat) => {
    wybrana = kat;
    let ile = 0;
    pozycje.forEach((li) => {
      li.hidden = Boolean(kat) && !li.dataset.kat.split(" ").includes(kat);
      if (!li.hidden) ile += 1;
    });
    zaznacz(kat);
    kolumny();
    return ile;
  };

  const wybierz = (kat) => {
    if (kat === wybrana) return;
    clearTimeout(czeka);
    zaznacz(kat);
    pokazChip(kat);
    const zmiana = () => {
      const ile = zastosuj(kat);
      // Gdy początek siatki jest już nad paskiem filtrów, wracamy do pierwszych zdjęć.
      const gora = siatka.getBoundingClientRect().top;
      const prog = pasek.getBoundingClientRect().bottom + 18;
      if (gora < prog - 1) scrollTo({ top: scrollY + gora - prog, behavior: "instant" });
      siatka.classList.remove("gal-siatka--gasnie");
      const chip = chipy.find((c) => c.dataset.filtr === kat);
      const nazwa = chip ? chip.firstChild.textContent.trim() : "";
      if (stan) stan.textContent = `${nazwa}: ${ile} ${zdjec(ile)}`;
    };
    if (spokojnie) zmiana();
    else { siatka.classList.add("gal-siatka--gasnie"); czeka = setTimeout(zmiana, 210); }
    try { history.replaceState(null, "", kat ? `?kat=${encodeURIComponent(kat)}` : location.pathname); } catch (blad) { /* plik otwarty z dysku */ }
  };

  pasek.addEventListener("click", (z) => {
    const chip = z.target.closest("[data-filtr]");
    if (chip) wybierz(chip.dataset.filtr);
  });

  /* Pasek dostaje tło dopiero wtedy, gdy przyklei się pod górą strony. */
  let szerokosc = 0;
  let prog = 0;
  naRuch(({ vw }) => {
    if (vw !== szerokosc) { szerokosc = vw; prog = parseFloat(getComputedStyle(pasek).top) || 0; kolumny(); }
    pasek.classList.toggle("gal-filtry--przypiete", pasek.getBoundingClientRect().top <= prog + 0.5);
  });

  /* Zdjęcia wczytujemy z wyprzedzeniem, zanim dojedzie do nich odsłonięcie.
     Te, które jeszcze się wczytują, rozjaśniają się dopiero po wczytaniu. */
  const zawczasu = new IntersectionObserver((wpisy) => wpisy.forEach((w) => {
    if (!w.isIntersecting) return;
    zawczasu.unobserve(w.target);
    const img = $("img", w.target);
    if (img) img.loading = "eager";
  }), { rootMargin: "1500px 0px" });
  pozycje.forEach((li) => {
    zawczasu.observe(li);
    const img = $("img", li);
    if (!img || img.complete) return;
    const gotowe = () => li.classList.remove("gal-poz--czeka");
    li.classList.add("gal-poz--czeka");
    img.addEventListener("load", gotowe, { once: true });
    img.addEventListener("error", gotowe, { once: true });
  });

  const start = new URLSearchParams(location.search).get("kat");
  if (start && chipy.some((c) => c.dataset.filtr === start)) {
    zastosuj(start);
    const chip = chipy.find((c) => c.dataset.filtr === start);
    tasma.scrollLeft = chip.offsetLeft - tasma.offsetLeft - (tasma.clientWidth - chip.offsetWidth) / 2;
  } else {
    kolumny();
  }
}

} catch (blad) { console.error("[p-realizacje.js]", blad); }
})();