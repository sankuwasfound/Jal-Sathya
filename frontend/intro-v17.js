(() => {
  const cases = [
    {
      type: "FIELD REPORT / 01",
      title: "The meter was authorised.\nThe water wasn't measured.",
      place: "Bengaluru · 2021",
      tag: "METER BYPASSING",
      source: "The New Indian Express · 23 June 2021 and 4 August 2021",
      summary: "BWSSB reported households attaching an additional pipeline to a legitimate Cauvery connection, allowing water to flow around the meter.",
      facts: [
        ["1,602", "illegal connections detected by August 2021"],
        ["978", "bypass connections in East Bengaluru among 1.7 lakh inspected"],
        ["624", "bypass connections in West Bengaluru among 1 lakh inspected"]
      ],
      detail: "In an initial one-week drive, 91 bypass connections were found among 5,000 inspected. BWSSB proposed a ₹10,000 penalty in addition to six times the regular water bill. Areas named included Lakshmi Layout, Vinayaka Nagar, Bilkalli, Madeena Nagar, Agara Village, Bandepalya, Mangammanapalya and Kumara Park West.",
      image: "https://cf-images.assettype.com/TNIE%2Fimport%2F2021%2F8%2F4%2Foriginal%2FBWSSB_line.jpg?auto=format%2Ccompress&fit=max&w=1200",
      photoCaption: "Illegal line attached to an authorised BWSSB line · The New Indian Express",
      photoSource: "https://www.newindianexpress.com/cities/bengaluru/2021/Aug/04/bwssb-to-levy-rs-10k-fine-for-illegal-connections-2339847.html",
      sourceNote: "Reported figures and article photograph from The New Indian Express. Photo credit: Express."
    },
    {
      type: "CITY-WIDE INVESTIGATION / 02",
      title: "56,000 unauthorised\nconnections reported.",
      place: "Bengaluru · 2022",
      tag: "CITY-WIDE SCALE",
      source: "The New Indian Express · 12 June 2022",
      summary: "BWSSB reported unauthorised connections, meter-bypass cases and FIRs across the city—evidence of a network-level infrastructure challenge.",
      facts: [
        ["56,000", "unauthorised connections reported"],
        ["5,156", "meter-bypass connections reported"],
        ["2,806", "FIRs registered over approximately 2.5 years"]
      ],
      detail: "The report also cited a reduction in unaccounted-for water from 37% to 31%, and 197 MLD of additional water reportedly recovered. Bengaluru was receiving approximately 1,450 MLD from TK Halli at that time. These figures describe different categories and must not be added together as separate theft cases.",
      image: "https://media.newindianexpress.com/TNIE%2Fimport%2F2022%2F6%2F13%2Foriginal%2FNew_Project_12.jpg?auto=format%2Ccompress&fit=max&w=1200",
      photoCaption: "Representative image published with the 2022 report · The New Indian Express",
      photoSource: "https://www.newindianexpress.com/cities/bengaluru/2022/Jun/12/bangalore-water-supply-and-sewerage-boardfiles-2806-cases-over-illegal-water-usage-2464884.html",
      sourceNote: "Reported by The New Indian Express, 12 June 2022. Its published photo is marked representative; figures are reproduced as reported, not independently re-audited."
    },
    {
      type: "DOCUMENTED INVESTIGATION / 03",
      title: "A hidden valve.\nA pipeline around the meter.",
      place: "RT Nagar, Bengaluru · 2015",
      tag: "RESTAURANT WATER THEFT",
      source: "The New Indian Express · 6 October 2015",
      summary: "During an inspection at Nandini Deluxe, officials found water still entering an underground sump even though the meter-side valve was closed.",
      facts: [
        ["48,34,390 L", "alleged unmetered consumption"],
        ["Jul 2006 – Dec 2014", "period stated in the report"],
        ["₹24,13,334", "recovery demanded, including a ₹5,000 fine"]
      ],
      detail: "Officials reported an unauthorised pipeline with a valve hidden behind a brick masonry pillar. The restaurant challenged the recovery notice; the Karnataka High Court referred the matter to the appellate authority rather than deciding the underlying billing dispute in that hearing.",
      image: "https://nandhini.com/wp-content/uploads/2025/10/RT-Nagar.png",
      photoCaption: "Current exterior of the RT Nagar branch · Nandhini Deluxe",
      photoSource: "https://nandhini.com/contact-us/",
      sourceNote: "Location-context photograph from the restaurant's official website, published in 2025. It is not a photograph of the 2015 inspection; the water-theft account is sourced separately to The New Indian Express."
    },
    {
      type: "PUBLIC HEALTH / 04",
      title: "An illegal connection\nput drinking water at risk.",
      place: "Hegde Nagar, Bengaluru · 2024",
      tag: "SEWAGE CROSS-CONNECTION",
      source: "The New Indian Express · 14 November 2024",
      summary: "BWSSB reportedly found that an apartment's sanitary line had been illegally connected to a Cauvery Stage V drinking-water pipeline after a pipeline burst investigation.",
      facts: [
        ["Water quality", "risk of contamination to a drinking-water line"],
        ["Neighbourhood", "damage to nearby properties was reported"],
        ["Response", "BWSSB announced plans for criminal and civil action"]
      ],
      detail: "The report said sewage gases accumulated and contributed to the pipeline bursting. This is not a conventional meter-theft case; it shows how unauthorised connections can endanger an entire neighbourhood.",
      image: "https://newstrailindia.com/admin/uploads/1731563307_6.png",
      photoCaption: "Royal Bliss apartment and exposed pipeline at the Hegde Nagar incident · NEWSTRAIL",
      photoSource: "https://www.newstrailindia.com/inner.php?id=24778",
      sourceNote: "This is an incident photograph published by NEWSTRAIL on 14 November 2024. The BWSSB investigation is also reported by The New Indian Express on 14 November 2024."
    },
    {
      final: true,
      type: "THE RESPONSE / JALSATYA",
      title: "The solution is\nJalSatya.",
      place: "A smarter way to protect every litre.",
      tag: "INTRODUCING JALSATYA",
      summary: "A connected water-network intelligence platform that brings meter telemetry, device verification, anomaly detection and billing visibility into one place.",
      facts: [
        ["MONITOR", "Track flow and consumption across connected meters"],
        ["DETECT", "Flag unusual patterns for investigation"],
        ["VERIFY", "Reject forged, tampered and replayed device packets"]
      ],
      detail: "JalSatya is a research prototype. Its demo network uses simulated telemetry; field deployment requires validated sensors, utility integration and on-site verification.",
      sourceNote: "JalSatya · Karnataka Water Intelligence Prototype"
    }
  ];

  let index = 0;
  const root = document.getElementById("case-intro");
  if (!root) return;
  const stage = document.getElementById("case-stage");
  const counter = document.getElementById("case-counter");
  const progress = document.getElementById("case-progress-fill");
  const prev = document.getElementById("case-prev");
  const next = document.getElementById("case-next");
  const loading = document.getElementById("karnataka-loading");
  const login = document.getElementById("login-screen");

  const esc = (value) => String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  function render() {
    const item = cases[index];
    counter.textContent = `${String(index + 1).padStart(2,"0")} / ${String(cases.length).padStart(2,"0")}`;
    progress.style.width = `${((index + 1) / cases.length) * 100}%`;
    prev.disabled = index === 0;
    next.innerHTML = index === cases.length - 1 ? 'ENTER JALSATYA <span>→</span>' : (item.final ? 'CONTINUE <span>→</span>' : 'NEXT CASE <span>→</span>');
    const facts = item.facts.map((f, i) => `<div class="case-stat"><strong>${esc(f[0])}</strong><span>${esc(f[1])}</span></div>`).join("");
    const image = item.image ? `<div class="case-photo" data-image="${esc(item.image)}"><img src="${esc(item.image)}" alt="${esc(item.photoCaption || ("Article photograph for " + item.place))}" referrerpolicy="no-referrer" loading="eager" onload="this.parentElement.classList.add('has-photo')" onerror="this.parentElement.classList.add('no-photo');this.remove()"><div class="photo-placeholder"><span>CASE PHOTOGRAPH</span><strong>IMAGE UNAVAILABLE</strong><small>Open the linked source article to view the original image</small></div><div class="photo-caption">${esc(item.photoCaption || item.place)}${item.photoSource ? ` · <a href="${esc(item.photoSource)}" target="_blank" rel="noopener noreferrer">Open article ↗</a>` : ""}</div></div>` : `<div class="case-photo solution-photo"><div class="solution-mark">J<span>S</span></div><div class="photo-caption">KARNATAKA WATER INTELLIGENCE</div></div>`;
    stage.innerHTML = `
      <div class="case-copy ${item.final ? "is-final" : ""}">
        <div class="case-type"><i></i>${esc(item.type)}</div>
        <div class="case-place">${esc(item.place)}</div>
        <h1>${esc(item.title).replace(/\n/g,"<br>")}</h1>
        <span class="case-tag">${esc(item.tag)}</span>
        <p class="case-summary">${esc(item.summary)}</p>
        <div class="case-stats">${facts}</div>
        <p class="case-detail">${esc(item.detail)}</p>
        <div class="case-source">${esc(item.source || "")}<br><small>${esc(item.sourceNote)}</small></div>
      </div>
      ${image}
    `;
    stage.classList.remove("case-enter");
    requestAnimationFrame(() => stage.classList.add("case-enter"));
  }
  function enterPortal() {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fadeDuration = reducedMotion ? 0 : 360;
    const loadingDuration = reducedMotion ? 650 : 1500;
    root.classList.add("leaving");
    setTimeout(() => {
      root.classList.add("hidden");
      loading.classList.remove("hidden");
      setTimeout(() => {
        loading.classList.add("loaded");
        setTimeout(() => {
          loading.classList.add("hidden");
          login.classList.add("login-ready");
        }, reducedMotion ? 0 : 560);
      }, loadingDuration);
    }, fadeDuration);
  }
  function forward() {
    if (index < cases.length - 1) { index++; render(); }
    else enterPortal();
  }
  prev.addEventListener("click", () => { if (index > 0) { index--; render(); } });
  next.addEventListener("click", forward);
  document.addEventListener("keydown", event => {
    if (root.classList.contains("hidden")) return;
    if (event.target.closest("input, textarea, select, button, a")) return;
    if (event.key === "ArrowRight" || event.key === " ") { event.preventDefault(); forward(); }
    if (event.key === "ArrowLeft" && index > 0) { index--; render(); }
  });
  const picker = document.getElementById("demo-account-picker");
  if (picker) {
    const demoAccounts = [
      ["Ananya Rao","9000000001"],["Rohan Shetty","9000000002"],["Meera Nair","9000000003"],["Arjun Kumar","9000000004"],
      ["Kavya Hegde","9000000005"],["Vikram Das","9000000006"],["Sana Fathima","9000000007"],["Nikhil Gowda","9000000008"]
    ];
    picker.innerHTML = `<strong>Quick-fill customer demo</strong><div class="demo-account-list">${demoAccounts.map(a => `<button type="button" data-phone="${a[1]}">${a[0]}</button>`).join("")}</div><small>Shared demo password: demo123</small>`;
    picker.addEventListener("click", event => {
      const button = event.target.closest("button[data-phone]");
      if (!button) return;
      document.getElementById("login-phone").value = button.dataset.phone;
      document.getElementById("login-secret").value = "demo123";
      document.querySelector('input[name="login-method"][value="password"]').checked = true;
    });
  }
  render();
})();
