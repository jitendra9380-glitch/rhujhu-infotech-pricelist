/**
 * RHUJHU Infotech — Interactive Dealer Price List App
 */
(function () {
  const CFG = window.PORTAL_CONFIG || {};
  const INITIAL = window.__INITIAL_PRICE_LIST__ || { meta: {}, products: [] };

  const STORAGE_KEYS = {
    theme: "rhujhu_theme",
    bag: "rhujhu_quote_bag",
    compare: "rhujhu_compare",
    privacy: "rhujhu_customer_mode"
  };

  const state = {
    meta: INITIAL.meta || {},
    products: normalizeProducts(INITIAL.products || []),
    activeBrand: "asus-laptops",
    activeSegment: "All",
    search: "",
    cpu: "all",
    ram: "all",
    display: "all",
    perk: "all",
    sort: "segment",
    view: "grid",
    customerMode: localStorage.getItem(STORAGE_KEYS.privacy) === "1",
    compareIds: loadJson(STORAGE_KEYS.compare, []),
    bag: loadJson(STORAGE_KEYS.bag, {}),
    isLiveSynced: false
  };

  function normalizeProducts(list) {
    return list.map((p) => ({
      ...p,
      image: String(p.image || "").replace(/\.png$/i, ".jpg"),
      tags: Array.isArray(p.tags) ? p.tags : p.tags ? [p.tags] : [],
      accessories: Array.isArray(p.accessories)
        ? p.accessories
        : p.accessories
        ? [p.accessories]
        : []
    }));
  }

  function loadJson(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }

  function fmtINR(num) {
    const n = Number(num) || 0;
    return "₹" + Math.round(n).toLocaleString("en-IN");
  }

  function fmtPlain(num) {
    return String(Math.round(Number(num) || 0));
  }

  /**
   * Generates RHUJHU Infotech's signature 10-year-old dealer short description format:
   *   ASUS Vivobook Go 14 | E1404FA-EB1236WS
   *
   *   AMD Ryzen 3 30 | 8GB DDR5 | 512GB PCIE G3 SSD
   *   14.0" FHD Anti-Glare 250nits | Win 11 Home
   *   Office 24 + M365 | GREY GREEN
   *
   *   BILLING PRICE : 64725/- All WITH BAG
   *   16234/- All ACTIVATION
   *   NET NLC : 48491/- All WITH BAG
   *
   *   Activation Valid : 1st Jan - 15th Jan
   */
  function getBagLabel(p) {
    const bag = Number(p.bagExtra) || 0;
    if (bag === 0) return "No Bag";
    const s = `${p.segment} ${p.model}`.toUpperCase();
    if (bag === 1300 || /ROG|STRIX|ZEPHYRUS|SCAR/.test(s)) return "ROG Bag (₹1,300)";
    if (/TUF|^FA\d{3}|^FX\d{3}/.test(s)) return "TUF Bag (₹1,100)";
    if (/V16|V3607/.test(s)) return "V16 Bag (₹1,100)";
    if (bag === 1100) return "Premium Bag (₹1,100)";
    return "Vivobook Bag (₹750)";
  }

  function getBillingWithBag(p) {
    return (Number(p.billingPrice) || 0) + (Number(p.bagExtra) || 0);
  }

  function formatStorageShort(p) {
    const lbl = p.storageGB === 1024 ? "1TB" : `${p.storageGB}GB`;
    const gen = p.storageGen === "PCIe 4.0" ? "PCIE G4" : p.storageGen === "PCIe 3.0" ? "PCIE G3" : "PCIE";
    return `${lbl} ${gen} SSD`;
  }

  function formatDisplayShort(p) {
    const nits = (p.brightness || "").replace(/\s+nits/i, "nits").replace(/\s+HDR/i, " HDR");
    const type = p.isOLED ? "OLED" : "AG";
    const touch = p.isTouch ? " Touch" : "";
    const parts = [`${p.screenSize} ${p.resShort} ${type}${touch}`.trim()];
    if (nits) parts.push(nits);
    return parts.join(" ");
  }

  function buildShortSpecLines(p) {
    const line1Parts = [p.processor];
    if (p.evo) line1Parts.push("EVO");
    line1Parts.push(p.ram, formatStorageShort(p));

    const line2Parts = [formatDisplayShort(p)];
    if (p.colorGamut && p.isOLED) line2Parts.push(p.colorGamut);
    if (p.backlitKB) line2Parts.push("Backlit KB");
    if (p.fingerprint) line2Parts.push("FP");
    if (p.officialBattery && /WHrs/i.test(p.officialBattery)) {
      const m = p.officialBattery.match(/(\d+WHrs)/i);
      if (m) line2Parts.push(m[1]);
    }

    const line3Parts = [];
    line3Parts.push(p.hasOffice ? "MSO 24 + M365" : "Win 11 Home");
    if (p.accessories && p.accessories.length) line3Parts.push(p.accessories.join(" + "));
    line3Parts.push((p.colorName || "").toUpperCase());

    return [line1Parts.join(" | "), line2Parts.join(" | "), line3Parts.join(" | ")];
  }

  function getProductShareUrl(p) {
    const base = (CFG.siteBaseUrl || "").trim().replace(/\/+$/, "");
    const safeId = encodeURIComponent(p.partNumber || p.id);
    if (base) {
      return `${base}/p/${safeId}.html`;
    }
    const locBase =
      window.location.protocol.startsWith("http")
        ? `${window.location.origin}${window.location.pathname.replace(/\/[^/]*$/, "")}`
        : "";
    return locBase ? `${locBase}/p/${safeId}.html` : `#p=${safeId}`;
  }

  function buildWhatsAppShareHref(text) {
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  function buildDealerFormatText(p, customerOnly, includeLink = true) {
    const lines = buildShortSpecLines(p);
    const billingWithBag = getBillingWithBag(p);
    const header = `ASUS ${p.segment} | ${p.model}`;
    const linkBlock = includeLink ? ["", `🔗 View Full Specs & Rate:\n${getProductShareUrl(p)}`] : [];

    if (customerOnly) {
      return [
        header,
        "",
        lines[0],
        lines[1],
        lines[2],
        "",
        `SRP : ${fmtPlain(p.srp)}/-`,
        `Part No : ${p.partNumber}`,
        ...linkBlock
      ].join("\n");
    }
    return [
      header,
      "",
      lines[0],
      lines[1],
      lines[2],
      "",
      `BILLING PRICE : ${fmtPlain(billingWithBag)}/- All WITH BAG`,
      `${fmtPlain(p.activationOffer)}/- All ACTIVATION`,
      `NET NLC : ${fmtPlain(p.netNlc)}/- All WITH BAG`,
      "",
      `Activation Valid : ${p.schemeDates}`,
      ...linkBlock
    ].join("\n");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toast(msg) {
    const wrap = document.getElementById("toastContainer");
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function copyText(text, label) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => toast(label || "Copied to clipboard"),
        () => fallbackCopy(text, label)
      );
    } else {
      fallbackCopy(text, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      toast(label || "Copied!");
    } catch {
      toast("Unable to copy");
    }
    ta.remove();
  }

  // Init Branding & Theme
  function initBranding() {
    if (CFG.companyName) {
      document.getElementById("brandName").textContent = CFG.companyName;
      document.getElementById("footerCompany").textContent = CFG.companyName;
      document.title = `${CFG.companyName} — Daily Dealer Price List`;
    }
    if (CFG.brandBadge) {
      document.getElementById("brandBadge").textContent = CFG.brandBadge;
    }
    if (CFG.locationLabel) {
      document.getElementById("footerLocation").textContent = CFG.locationLabel;
    }
    document.getElementById("footerNote").textContent = CFG.priceNote || "";

    const waBtn = document.getElementById("footerWhatsApp");
    if (CFG.whatsappNumber) {
      waBtn.hidden = false;
      waBtn.href = `https://wa.me/${CFG.whatsappNumber}?text=${encodeURIComponent(
        `Hi ${CFG.companyName}, I want to enquire about today's dealer price list.`
      )}`;
    } else {
      waBtn.hidden = true;
    }

    const sheetLink = document.getElementById("footerSheetLink");
    if (CFG.googleSheetEditUrl) {
      sheetLink.href = CFG.googleSheetEditUrl;
    }

    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.setAttribute("data-theme", savedTheme || (prefersDark ? "dark" : "light"));

    applyCustomerMode();
    renderBrandsStrip();
  }

  function applyCustomerMode() {
    document.body.classList.toggle("customer-mode", state.customerMode);
    const btn = document.getElementById("customerModeBtn");
    btn.setAttribute("aria-pressed", String(state.customerMode));
    document.getElementById("customerModeLabel").textContent = state.customerMode
      ? "SRP Only"
      : "Dealer View";
    document.getElementById("mnavPrivacyLabel").textContent = state.customerMode
      ? "Show NLC"
      : "SRP Only";
    document.getElementById("mnavPrivacyBtn").classList.toggle("is-active", state.customerMode);
    updateKPIs();
  }

  function toggleCustomerMode() {
    state.customerMode = !state.customerMode;
    localStorage.setItem(STORAGE_KEYS.privacy, state.customerMode ? "1" : "0");
    applyCustomerMode();
    toast(
      state.customerMode
        ? "Customer Mode ON — Dealer prices hidden"
        : "Dealer View ON — All prices & margins visible"
    );
  }

  // Render Brand Portfolio Strip
  function renderBrandsStrip() {
    const strip = document.getElementById("brandsStrip");
    const brands = Array.isArray(CFG.brands) ? CFG.brands : [];
    strip.innerHTML = brands
      .map((b) => {
        const isLive = b.status === "live";
        const badgeText = isLive ? `LIVE • ${state.products.length} SKUs` : b.badge;
        return `
          <button type="button" class="brand-tile ${isLive ? "is-live is-active" : ""}" data-brand="${escapeHtml(b.id)}">
            <div class="brand-tile__top">
              <span class="brand-tile__name">
                <span class="brand-tile__dot" style="background:${escapeHtml(b.color)}"></span>
                ${escapeHtml(b.name)}
              </span>
              <span class="brand-tile__badge">${escapeHtml(badgeText)}</span>
            </div>
            <span class="brand-tile__cat">${escapeHtml(b.category)}</span>
          </button>
        `;
      })
      .join("");

    strip.querySelectorAll(".brand-tile").forEach((btn) => {
      btn.addEventListener("click", () => {
        const brand = brands.find((x) => x.id === btn.dataset.brand);
        if (!brand) return;
        if (brand.status === "live") {
          document.querySelector(".controls-section").scrollIntoView({ behavior: "smooth" });
        } else {
          openBrandModal(brand);
        }
      });
    });
  }

  function openBrandModal(brand) {
    const hasWa = Boolean(CFG.whatsappNumber);
    const body = document.getElementById("brandModalBody");
    body.innerHTML = `
      <span class="brand-modal-badge" style="color:${escapeHtml(brand.color)}">● ${escapeHtml(brand.name)}</span>
      <h2 class="brand-modal-title" id="brandModalTitle">${escapeHtml(brand.name)} — ${escapeHtml(brand.category)}</h2>
      <p class="brand-modal-desc">${escapeHtml(brand.description)}</p>
      <div class="brand-modal-box">
        <strong>Ready for Live Google Sheet Sync</strong><br />
        As soon as you share the Google Sheet for <strong>${escapeHtml(brand.name)}</strong>, this category will display daily dealer rates, photos, GST billing &amp; WhatsApp quote builder just like ASUS Laptops.
      </div>
      <div class="detail-actions">
        ${
          hasWa
            ? `<a class="btn btn-green" target="_blank" rel="noopener noreferrer" href="https://wa.me/${CFG.whatsappNumber}?text=${encodeURIComponent(
                `Hi ${CFG.companyName}, please share today's dealer price list for ${brand.name} (${brand.category}).`
              )}">Request Rate List</a>`
            : `<button type="button" class="btn btn-primary" id="copyBrandInquiryBtn">Copy Inquiry Text</button>`
        }
        <button type="button" class="btn btn-secondary" data-close="brandModal">Back to ASUS Laptops</button>
      </div>
    `;
    const copyBtn = document.getElementById("copyBrandInquiryBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        copyText(
          `Hi ${CFG.companyName}, please share today's dealer price list for ${brand.name} (${brand.category}).`,
          "Inquiry message copied!"
        );
      });
    }
    openModal("brandModal");
  }

  // KPI & Header Scheme Updates
  function updateKPIs() {
    const prods = state.products;
    if (!prods.length) return;
    const maxAct = Math.max(...prods.map((p) => p.activationOffer));
    const maxMar = Math.max(...prods.map((p) => p.totalMargin));
    const maxMarPct = Math.max(...prods.map((p) => p.totalMarginPct));
    const minNlc = Math.min(...prods.map((p) => p.netNlc));
    const minSrp = Math.min(...prods.map((p) => p.srp));
    const segs = [...new Set(prods.map((p) => p.segment))];

    document.getElementById("kpiTotalModels").textContent = prods.length;
    document.getElementById("kpiSegmentsSub").textContent = `${segs.length} Product Series`;
    document.getElementById("kpiMaxActivation").textContent = fmtINR(maxAct);
    document.getElementById("kpiMaxMargin").textContent = fmtINR(maxMar);
    document.getElementById("kpiMaxMarginPct").textContent = `Up to ${maxMarPct}% saving`;
    document.getElementById("kpiStartingPrice").textContent = state.customerMode
      ? fmtINR(minSrp)
      : fmtINR(minNlc);

    if (state.meta.schemeCode) {
      document.getElementById("schemeCodeBadge").textContent = state.meta.schemeCode;
    }
    if (state.meta.schemeDates) {
      document.getElementById("schemeHeadline").innerHTML = `<strong>New Year Deals</strong> — Activation Support Live • Valid ${escapeHtml(state.meta.schemeDates)}`;
      document.getElementById("heroSchemeValidity").textContent = `Valid: ${state.meta.schemeDates}`;
    }
    if (state.meta.lastSynced) {
      const d = new Date(state.meta.lastSynced);
      if (!isNaN(d.getTime())) {
        document.getElementById("heroUpdatedText").textContent = `Updated ${d.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric"
        })}`;
      }
    }
  }

  // Segment Tabs
  function renderSegmentTabs() {
    const counts = {};
    state.products.forEach((p) => {
      counts[p.segment] = (counts[p.segment] || 0) + 1;
    });
    const segments = ["All", ...Object.keys(counts)];
    const el = document.getElementById("segmentTabs");
    el.innerHTML = segments
      .map((seg) => {
        const count = seg === "All" ? state.products.length : counts[seg];
        const active = state.activeSegment === seg;
        return `
          <button type="button" role="tab" aria-selected="${active}" class="seg-pill ${active ? "is-active" : ""}" data-seg="${escapeHtml(seg)}">
            <span>${escapeHtml(seg)}</span>
            <span class="seg-pill__count">${count}</span>
          </button>
        `;
      })
      .join("");

    el.querySelectorAll(".seg-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeSegment = btn.dataset.seg;
        renderSegmentTabs();
        renderCatalog();
      });
    });
  }

  // Filtering & Sorting
  function getFilteredProducts() {
    const q = state.search.trim().toLowerCase();
    let list = state.products.filter((p) => {
      if (state.activeSegment !== "All" && p.segment !== state.activeSegment) return false;
      if (state.cpu !== "all" && p.processorBrand !== state.cpu) return false;
      if (state.ram !== "all" && String(p.ramGB) !== state.ram) return false;
      if (state.display === "oled" && !p.isOLED) return false;
      if (state.display === "touch" && !p.isTouch) return false;
      if (state.display === "14" && !p.screenSize.startsWith("14")) return false;
      if (state.display === "15.6" && !p.screenSize.startsWith("15.6")) return false;
      if (state.display === "16" && !p.screenSize.startsWith("16")) return false;

      if (state.perk === "super-margin" && p.totalMarginPct < 20) return false;
      if (state.perk === "mega-activation" && p.activationOffer < 15000) return false;
      if (state.perk === "office" && !p.hasOffice) return false;
      if (state.perk === "fingerprint" && !p.fingerprint) return false;
      if (state.perk === "backlit" && !p.backlitKB) return false;
      if (state.perk === "evo" && !p.evo) return false;
      if (state.perk === "accessories" && !p.accessories.length) return false;

      if (q) {
        const hay = `${p.segment} ${p.model} ${p.partNumber} ${p.processor} ${p.ram} ${p.storage} ${p.displayShort} ${p.colorName} ${p.office} ${p.tags.join(" ")}`.toLowerCase();
        return q.split(/\s+/).every((term) => hay.includes(term));
      }
      return true;
    });

    const sortKey = state.sort;
    if (sortKey === "nlc-asc") list.sort((a, b) => a.netNlc - b.netNlc);
    else if (sortKey === "nlc-desc") list.sort((a, b) => b.netNlc - a.netNlc);
    else if (sortKey === "margin-desc") list.sort((a, b) => b.totalMargin - a.totalMargin);
    else if (sortKey === "margin-pct-desc") list.sort((a, b) => b.totalMarginPct - a.totalMarginPct);
    else if (sortKey === "activation-desc") list.sort((a, b) => b.activationOffer - a.activationOffer);
    else if (sortKey === "model-asc") list.sort((a, b) => a.model.localeCompare(b.model));

    return list;
  }

  function hasActiveFilters() {
    return (
      state.activeSegment !== "All" ||
      state.search.trim() !== "" ||
      state.cpu !== "all" ||
      state.ram !== "all" ||
      state.display !== "all" ||
      state.perk !== "all" ||
      state.sort !== "segment"
    );
  }

  function resetFilters() {
    state.activeSegment = "All";
    state.search = "";
    state.cpu = "all";
    state.ram = "all";
    state.display = "all";
    state.perk = "all";
    state.sort = "segment";

    document.getElementById("searchInput").value = "";
    document.getElementById("mobileSearchInput").value = "";
    document.getElementById("searchClearBtn").hidden = true;
    document.getElementById("mobileSearchClearBtn").hidden = true;
    document.getElementById("cpuFilter").value = "all";
    document.getElementById("ramFilter").value = "all";
    document.getElementById("displayFilter").value = "all";
    document.getElementById("perkFilter").value = "all";
    document.getElementById("sortSelect").value = "segment";

    renderSegmentTabs();
    renderCatalog();
  }

  // Render Catalog (Grid or Table)
  function renderCatalog() {
    const list = getFilteredProducts();
    document.getElementById("resultsCount").innerHTML = `Showing <strong>${list.length}</strong> of ${state.products.length} models`;
    document.getElementById("resetFiltersBtn").hidden = !hasActiveFilters();

    const grid = document.getElementById("productGrid");
    const tableWrap = document.getElementById("tableWrap");
    const empty = document.getElementById("emptyState");

    if (!list.length) {
      grid.hidden = true;
      tableWrap.hidden = true;
      empty.hidden = false;
      return;
    }

    empty.hidden = true;
    if (state.view === "grid") {
      grid.hidden = false;
      tableWrap.hidden = true;
      renderGrid(list, grid);
    } else {
      grid.hidden = true;
      tableWrap.hidden = false;
      renderTable(list);
    }
    updateCompareTray();
    updateBagBadges();
  }

  function renderGrid(list, container) {
    container.innerHTML = list
      .map((p) => {
        const isCompared = state.compareIds.includes(p.id);
        const qtyInBag = state.bag[p.id] || 0;
        const specLines = buildShortSpecLines(p);
        const billingWithBag = getBillingWithBag(p);
        const badges = [];
        if (p.isOLED) badges.push(`<span class="micro-badge micro-badge--violet">OLED</span>`);
        if (p.evo) badges.push(`<span class="micro-badge micro-badge--blue">EVO</span>`);
        if (p.isTouch) badges.push(`<span class="micro-badge">Touch</span>`);
        if (p.accessories.length) {
          badges.push(`<span class="micro-badge micro-badge--amber">+${escapeHtml(p.accessories[0].split(" ")[0])}</span>`);
        }

        return `
          <article class="product-card" data-id="${escapeHtml(p.id)}">
            <div class="card-body">
              <div class="card-top-badges">
                <div class="badges-left">
                  <span class="color-chip-inline">
                    <span class="color-dot" style="background:${escapeHtml(p.colorHex)}"></span>
                    ${escapeHtml(p.colorName.toUpperCase())}
                  </span>
                  ${badges.join("")}
                </div>
                <div style="display:flex;align-items:center;gap:6px">
                  <span class="discount-ribbon dealer-only">${p.totalMarginPct}% OFF</span>
                  <button type="button" class="compare-check-inline ${isCompared ? "is-selected" : ""}" data-toggle-compare="${escapeHtml(p.id)}" title="${isCompared ? "Remove from compare" : "Add to compare"}" aria-label="Compare ${escapeHtml(p.model)}">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  </button>
                </div>
              </div>

              <div class="card-top-meta">
                <span class="card-segment">ASUS ${escapeHtml(p.segment)}</span>
                <button type="button" class="card-pn" data-copy-pn="${escapeHtml(p.partNumber)}" title="Click to copy part number">${escapeHtml(p.partNumber)}</button>
              </div>
              <h3 class="card-title" data-open-detail="${escapeHtml(p.id)}">${escapeHtml(p.model)}</h3>

              <div class="dealer-short-block" data-open-detail="${escapeHtml(p.id)}" title="Tap for full official specs">
                <span class="dealer-short-line">${escapeHtml(specLines[0])}</span>
                <span class="dealer-short-line">${escapeHtml(specLines[1])}</span>
                <span class="dealer-short-line dealer-short-color">${escapeHtml(specLines[2])}</span>
              </div>

              <div class="price-box">
                <div class="dealer-price-lines dealer-only">
                  <div class="dp-line">
                    <span class="dp-line__lbl">BILLING PRICE :</span>
                    <span class="dp-line__val">${fmtPlain(billingWithBag)}/- w/ Bag</span>
                  </div>
                  <div class="dp-line dp-line--act">
                    <span>ACTIVATION OFFER</span>
                    <span>${fmtPlain(p.activationOffer)}/- All</span>
                  </div>
                  <div class="dp-line dp-line--nlc">
                    <span class="dp-line__lbl">NET NLC :</span>
                    <span class="dp-line__val">${fmtPlain(p.netNlc)}/- w/ Bag</span>
                  </div>
                  <div class="dp-margin-tag">
                    <span>SRP: <span class="mono" style="text-decoration:line-through;color:var(--ink-3)">${fmtPlain(p.srp)}/-</span></span>
                    <span class="mono">Margin: ${fmtINR(p.totalMargin)}</span>
                  </div>
                  <div class="dp-valid">Activation Valid : <strong>${escapeHtml(p.schemeDates)}</strong></div>
                </div>

                <div class="customer-only" style="width:100%">
                  <div class="price-row-main">
                    <span class="price-srp-label" style="font-size:11px">SRP (MRP Guide)</span>
                    <span class="price-srp">${fmtINR(p.srp)}</span>
                  </div>
                </div>
              </div>

              <div class="card-actions-3">
                <button type="button" class="btn ${qtyInBag > 0 ? "btn-in-bag" : "btn-primary"}" data-add-bag="${escapeHtml(p.id)}">
                  ${qtyInBag > 0 ? `✓ Quote (${qtyInBag})` : "+ Quote"}
                </button>
                <a class="icon-wa-share" href="${escapeHtml(buildWhatsAppShareHref(buildDealerFormatText(p, state.customerMode, true)))}" target="_blank" rel="noopener noreferrer" title="Share on WhatsApp with Product Link" aria-label="Share ${escapeHtml(p.model)} on WhatsApp">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm0 18.15h-.01c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.188 8.188 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.183 8.183 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.21 8.23zm4.52-6.17c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.39-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.17-.48-.29z"/></svg>
                </a>
                <button type="button" class="icon-copy-wa" data-copy-wa="${escapeHtml(p.id)}" title="Copy WhatsApp Format + Link" aria-label="Copy WhatsApp format for ${escapeHtml(p.model)}">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
                <button type="button" class="btn btn-secondary" data-open-detail="${escapeHtml(p.id)}">Specs</button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    bindCatalogActions(container);
  }

  function renderTable(list) {
    const tbody = document.getElementById("rateTableBody");
    tbody.innerHTML = list
      .map((p) => {
        const qtyInBag = state.bag[p.id] || 0;
        const specLines = buildShortSpecLines(p);
        const billingWithBag = getBillingWithBag(p);
        return `
          <tr>
            <td class="col-model">
              <div class="table-model-cell" data-open-detail="${escapeHtml(p.id)}">
                <div>
                  <span class="table-model-name">ASUS ${escapeHtml(p.segment)} | ${escapeHtml(p.model)}</span>
                  <span class="table-model-sub">${escapeHtml(p.partNumber)} • Valid: ${escapeHtml(p.schemeDates)}</span>
                </div>
              </div>
            </td>
            <td class="col-spec">
              <span class="table-spec-main mono" style="font-size:11px">${escapeHtml(specLines[0])}</span>
              <span class="table-spec-sub mono" style="font-size:10.5px">${escapeHtml(specLines[1])} | ${escapeHtml(specLines[2])}</span>
            </td>
            <td class="col-num"><span class="num-srp">${fmtPlain(p.srp)}/-</span></td>
            <td class="col-num dealer-only"><span class="mono" style="font-weight:700">${fmtPlain(billingWithBag)}/-</span></td>
            <td class="col-num dealer-only"><span class="num-act">${fmtPlain(p.activationOffer)}/-</span></td>
            <td class="col-num dealer-only"><span class="num-nlc">${fmtPlain(p.netNlc)}/-</span></td>
            <td class="col-num dealer-only">
              <span class="num-margin">${fmtINR(p.totalMargin)}<small>${p.totalMarginPct}%</small></span>
            </td>
            <td class="col-act">
              <div style="display:flex;gap:5px;justify-content:flex-end">
                <a class="btn btn-sm btn-green" href="${escapeHtml(buildWhatsAppShareHref(buildDealerFormatText(p, state.customerMode, true)))}" target="_blank" rel="noopener noreferrer" title="Share on WhatsApp with link">Share</a>
                <button type="button" class="btn btn-sm btn-secondary" data-copy-wa="${escapeHtml(p.id)}" title="Copy WhatsApp Format + Link">Copy</button>
                <button type="button" class="btn btn-sm ${qtyInBag > 0 ? "btn-in-bag" : "btn-primary"}" data-add-bag="${escapeHtml(p.id)}">
                  ${qtyInBag > 0 ? `✓ (${qtyInBag})` : "+"}
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
    bindCatalogActions(tbody);
  }

  function bindCatalogActions(root) {
    root.querySelectorAll("[data-open-detail]").forEach((el) => {
      el.addEventListener("click", () => openDetailModal(el.dataset.openDetail));
    });
    root.querySelectorAll("[data-copy-pn]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        copyText(el.dataset.copyPn, `Part No. copied: ${el.dataset.copyPn}`);
      });
    });
    root.querySelectorAll("[data-copy-wa]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const p = state.products.find((x) => x.id === el.dataset.copyWa);
        if (!p) return;
        copyText(
          buildDealerFormatText(p, state.customerMode),
          `Copied ${p.model} in dealer WhatsApp format!`
        );
      });
    });
    root.querySelectorAll("[data-add-bag]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        addToBag(el.dataset.addBag);
      });
    });
    root.querySelectorAll("[data-toggle-compare]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleCompare(el.dataset.toggleCompare);
      });
    });
  }

  // Detail Modal
  function openDetailModal(id) {
    const p = state.products.find((x) => x.id === id);
    if (!p) return;
    const qtyInBag = state.bag[p.id] || 0;
    const features = [
      p.backlitKB ? "Backlit Keyboard" : "Standard Chiclet KB",
      p.fingerprint ? "Fingerprint Sensor" : "No Fingerprint",
      p.evo ? "Intel Evo Certified" : null,
      ...p.accessories
    ].filter(Boolean);

    const shareMsg = buildDealerFormatText(p, state.customerMode, true);
    const billingWithBag = getBillingWithBag(p);

    const body = document.getElementById("detailModalBody");
    body.innerHTML = `
      <div class="detail-grid detail-grid--single">
        <div class="detail-info">
          <div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:8px;">
              <span class="color-chip-inline">
                <span class="color-dot" style="background:${escapeHtml(p.colorHex)}"></span>
                ${escapeHtml(p.colorName)}
              </span>
              ${p.tags.map((t) => `<span class="micro-badge micro-badge--blue">${escapeHtml(t)}</span>`).join("")}
            </div>
            <span class="card-segment">${escapeHtml(p.segment)}</span>
            <h2 class="detail-title" id="detailModalTitle">${escapeHtml(p.model)}</h2>
            <div class="detail-pn-row" style="margin-top:8px">
              <button type="button" class="pn-copy-btn" id="detailCopyPnBtn">
                <span>PN: ${escapeHtml(p.partNumber)}</span>
                <span style="color:var(--accent)">Copy</span>
              </button>
              <span class="scheme-valid-pill dealer-only">${escapeHtml(p.schemeCode)} • ${escapeHtml(p.schemeDates)}</span>
            </div>
          </div>

          <div class="wa-format-box">
            <div class="wa-format-box__head">
              <span>Dealer / WhatsApp Short Format</span>
              <button type="button" class="btn btn-sm btn-green" id="detailCopyWaTopBtn">Copy Format</button>
            </div>
            <pre class="wa-format-pre">${escapeHtml(shareMsg)}</pre>
          </div>

          <div class="waterfall-card">
            <div class="wf-row">
              <span>SRP (Suggested Retail Price)</span>
              <strong>${fmtINR(p.srp)}</strong>
            </div>
            <div class="dealer-only" style="display:flex;flex-direction:column;gap:7px">
              <div class="wf-row wf-row--muted">
                <span>Base Billing (${fmtPlain(p.billingPrice)}/-) + ${escapeHtml(getBagLabel(p))}</span>
                <span>= ${fmtPlain(billingWithBag)}/-</span>
              </div>
              <div class="wf-row">
                <span>BILLING PRICE (All WITH BAG)</span>
                <strong>${fmtPlain(billingWithBag)}/-</strong>
              </div>
              <div class="wf-row wf-row--green">
                <span>ACTIVATION SUPPORT OFFER</span>
                <strong>−${fmtPlain(p.activationOffer)}/-</strong>
              </div>
              <div class="wf-divider"></div>
              <div class="wf-total">
                <span class="wf-total__label">NET NLC (All WITH BAG)</span>
                <span class="wf-total__val">${fmtPlain(p.netNlc)}/-</span>
              </div>
              <div class="wf-margin-banner">
                <span>Total Margin vs SRP (Valid: ${escapeHtml(p.schemeDates)})</span>
                <span class="mono">${fmtINR(p.totalMargin)} (${p.totalMarginPct}%)</span>
              </div>
            </div>
          </div>

          <div class="spec-table-grid">
            <div class="spec-item"><span class="spec-item__k">Processor</span><span class="spec-item__v">${escapeHtml(p.processor)}</span></div>
            <div class="spec-item"><span class="spec-item__k">Memory (RAM)</span><span class="spec-item__v">${escapeHtml(p.ram)} • ${escapeHtml(p.ramConfig)}</span></div>
            <div class="spec-item"><span class="spec-item__k">Storage</span><span class="spec-item__v">${escapeHtml(p.storage)}</span></div>
            <div class="spec-item"><span class="spec-item__k">Display</span><span class="spec-item__v">${escapeHtml(p.screenSize)} ${escapeHtml(p.resolution)}</span></div>
            <div class="spec-item"><span class="spec-item__k">Panel &amp; Color</span><span class="spec-item__v">${escapeHtml(p.panel)} • ${escapeHtml(p.brightness)} • ${escapeHtml(p.colorGamut)}</span></div>
            <div class="spec-item"><span class="spec-item__k">OS &amp; Office</span><span class="spec-item__v">${escapeHtml(p.os)} • ${escapeHtml(p.office)}</span></div>
            ${p.officialAiNpu ? `<div class="spec-item"><span class="spec-item__k">Graphics / AI Engine</span><span class="spec-item__v">${escapeHtml(p.officialAiNpu)}</span></div>` : ""}
            ${p.officialBattery ? `<div class="spec-item"><span class="spec-item__k">Battery &amp; Power</span><span class="spec-item__v">${escapeHtml(p.officialBattery)}</span></div>` : ""}
            ${p.officialPorts ? `<div class="spec-item"><span class="spec-item__k">Ports &amp; I/O</span><span class="spec-item__v">${escapeHtml(p.officialPorts)}</span></div>` : ""}
            ${p.officialConnectivity ? `<div class="spec-item"><span class="spec-item__k">Connectivity</span><span class="spec-item__v">${escapeHtml(p.officialConnectivity)}</span></div>` : ""}
            <div class="spec-item" style="grid-column:span 2"><span class="spec-item__k">Features &amp; Box Extras</span><span class="spec-item__v">${escapeHtml(features.join(" • "))}${p.officialExtras ? ` • ${escapeHtml(p.officialExtras)}` : ""}</span></div>
          </div>

          <div class="detail-actions">
            <button type="button" class="btn btn-primary" id="detailAddBagBtn">
              ${qtyInBag > 0 ? `✓ Add Another (${qtyInBag} in Quote)` : "+ Add to Quote Bag"}
            </button>
            <a class="btn btn-green" target="_blank" rel="noopener noreferrer" href="${escapeHtml(buildWhatsAppShareHref(shareMsg))}">
              Share on WhatsApp ↗
            </a>
          </div>
          ${
            p.officialUrl
              ? `<a class="official-link-bar" href="${escapeHtml(p.officialUrl)}" target="_blank" rel="noopener noreferrer">
                  <span><strong>✓ ${escapeHtml(p.officialMatchType || "Official ASUS Page")}</strong> — Verify full specs &amp; gallery on asus.com</span>
                  <span style="font-weight:800;color:var(--accent)">Open ↗</span>
                </a>`
              : ""
          }
        </div>
      </div>
    `;

    document.getElementById("detailCopyPnBtn").addEventListener("click", () => {
      copyText(p.partNumber, `Part No. copied: ${p.partNumber}`);
    });
    document.getElementById("detailCopyWaTopBtn").addEventListener("click", () => {
      copyText(shareMsg, "Dealer WhatsApp format copied!");
    });
    document.getElementById("detailAddBagBtn").addEventListener("click", () => {
      addToBag(p.id);
      openDetailModal(p.id);
    });

    openModal("detailModal");
  }

  // Compare Engine
  function toggleCompare(id) {
    const idx = state.compareIds.indexOf(id);
    if (idx >= 0) {
      state.compareIds.splice(idx, 1);
    } else {
      if (state.compareIds.length >= 3) {
        toast("You can compare up to 3 models at a time");
        return;
      }
      state.compareIds.push(id);
      toast("Added to comparison");
    }
    saveJson(STORAGE_KEYS.compare, state.compareIds);
    renderCatalog();
  }

  function updateCompareTray() {
    const count = state.compareIds.length;
    document.getElementById("compareCount").textContent = count;
    document.getElementById("compareTray").hidden = count === 0;
    const mDot = document.getElementById("mnavCompareCount");
    mDot.textContent = count;
    mDot.hidden = count === 0;
  }

  function openCompareModal() {
    const items = state.compareIds
      .map((id) => state.products.find((p) => p.id === id))
      .filter(Boolean);
    if (!items.length) {
      toast("Select 2–3 laptops to compare");
      return;
    }

    const bestMargin = Math.max(...items.map((p) => p.totalMargin));
    const lowestNlc = Math.min(...items.map((p) => p.netNlc));
    const bestAct = Math.max(...items.map((p) => p.activationOffer));

    const rows = [
      ["Part Number", (p) => `<span class="mono">${escapeHtml(p.partNumber)}</span>`],
      ["Segment", (p) => escapeHtml(p.segment)],
      ["Processor", (p) => escapeHtml(p.processor)],
      ["RAM", (p) => `${escapeHtml(p.ram)} (${escapeHtml(p.ramConfig)})`],
      ["Storage", (p) => escapeHtml(p.storage)],
      ["Display", (p) => `${escapeHtml(p.displayShort)}<br><small style="color:var(--ink-3)">${escapeHtml(p.brightness)} • ${escapeHtml(p.colorGamut)}</small>`],
      ["Color", (p) => `<span class="color-dot" style="display:inline-block;vertical-align:middle;margin-right:5px;background:${escapeHtml(p.colorHex)}"></span>${escapeHtml(p.colorName)}`],
      ["Office Bundle", (p) => escapeHtml(p.office)],
      ["Features", (p) => [p.backlitKB ? "Backlit KB" : null, p.fingerprint ? "Fingerprint" : null, p.evo ? "Intel Evo" : null, ...p.accessories].filter(Boolean).join(" • ") || "Standard"],
      ["SRP", (p) => `<strong class="mono">${fmtINR(p.srp)}</strong>`],
      ["Billing (GST)", (p) => `<span class="mono">${fmtINR(p.billingPrice)}</span>`, true],
      ["Bag Extra", (p) => `<span class="mono">+${fmtINR(p.bagExtra)}</span>`, true],
      ["Activation Offer", (p) => `<span class="mono" style="color:var(--green-ink);font-weight:700">−${fmtINR(p.activationOffer)}</span>${p.activationOffer === bestAct && items.length > 1 ? `<span class="compare-best">Best</span>` : ""}`, true],
      ["Net NLC (GST)", (p) => `<strong class="mono" style="font-size:15px">${fmtINR(p.netNlc)}</strong>${p.netNlc === lowestNlc && items.length > 1 ? `<span class="compare-best">Lowest</span>` : ""}`, true],
      ["Margin vs SRP", (p) => `<strong class="mono" style="color:var(--accent)">${fmtINR(p.totalMargin)} (${p.totalMarginPct}%)</strong>${p.totalMargin === bestMargin && items.length > 1 ? `<span class="compare-best">Top</span>` : ""}`, true]
    ];

    document.getElementById("compareModalBody").innerHTML = `
      <table class="compare-table">
        <thead>
          <tr>
            <th>Feature</th>
            ${items
              .map(
                (p) => `
              <th>
                <div class="compare-col-head">
                  <strong style="font-size:14px">${escapeHtml(p.model)}</strong>
                  <button type="button" class="subtle-action-btn" style="width:fit-content" data-rm-compare="${escapeHtml(p.id)}">Remove</button>
                </div>
              </th>`
              )
              .join("")}
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              ([label, fn, dealerOnly]) => `
            <tr class="${dealerOnly ? "dealer-only" : ""}">
              <td>${label}</td>
              ${items.map((p) => `<td>${fn(p)}</td>`).join("")}
            </tr>`
            )
            .join("")}
        </tbody>
      </table>
    `;

    document.querySelectorAll("[data-rm-compare]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.compareIds = state.compareIds.filter((x) => x !== btn.dataset.rmCompare);
        saveJson(STORAGE_KEYS.compare, state.compareIds);
        updateCompareTray();
        renderCatalog();
        if (state.compareIds.length) openCompareModal();
        else closeModal("compareModal");
      });
    });

    openModal("compareModal");
  }

  // Quote Bag Engine
  function addToBag(id) {
    state.bag[id] = (state.bag[id] || 0) + 1;
    saveJson(STORAGE_KEYS.bag, state.bag);
    updateBagBadges();
    renderCatalog();
    const p = state.products.find((x) => x.id === id);
    toast(`Added ${p ? p.model : "item"} to Quote Bag`);
  }

  function changeBagQty(id, delta) {
    const next = (state.bag[id] || 0) + delta;
    if (next <= 0) delete state.bag[id];
    else state.bag[id] = next;
    saveJson(STORAGE_KEYS.bag, state.bag);
    updateBagBadges();
    renderBagDrawer();
    renderCatalog();
  }

  function getBagEntries() {
    return Object.entries(state.bag)
      .map(([id, qty]) => {
        const p = state.products.find((x) => x.id === id);
        return p ? { product: p, qty } : null;
      })
      .filter(Boolean);
  }

  function updateBagBadges() {
    const totalQty = getBagEntries().reduce((sum, e) => sum + e.qty, 0);
    document.getElementById("bagCountBadge").textContent = totalQty;
    const mDot = document.getElementById("mnavBagCount");
    mDot.textContent = totalQty;
    mDot.hidden = totalQty === 0;
  }

  function buildQuoteText(entries) {
    let tSrp = 0, tBillBag = 0, tAct = 0, tNlc = 0, tQty = 0;
    const blocks = [`*${CFG.companyName} — DAILY DEALER QUOTE*`, `Date: ${new Date().toLocaleDateString("en-IN")}`, ""];
    entries.forEach(({ product: p, qty }) => {
      const bBag = getBillingWithBag(p);
      tQty += qty;
      tSrp += p.srp * qty;
      tBillBag += bBag * qty;
      tAct += p.activationOffer * qty;
      tNlc += p.netNlc * qty;
      blocks.push(
        buildDealerFormatText(p, state.customerMode),
        `QTY : ${qty} Unit(s)${state.customerMode ? "" : ` | LINE NET NLC : ${fmtPlain(p.netNlc * qty)}/-`}`,
        "────────────────────"
      );
    });
    blocks.push(`TOTAL QTY : ${tQty} Units`);
    if (state.customerMode) {
      blocks.push(`TOTAL SRP : ${fmtPlain(tSrp)}/-`);
    } else {
      blocks.push(
        `TOTAL BILLING (All w/ Bag) : ${fmtPlain(tBillBag)}/-`,
        `TOTAL ACTIVATION OFFER : ${fmtPlain(tAct)}/-`,
        `NET PAYABLE NLC (All w/ Bag) : ${fmtPlain(tNlc)}/-`,
        `TOTAL MARGIN vs SRP : ${fmtINR(tSrp - tNlc)}`
      );
    }
    return blocks.join("\n");
  }

  function copyAllBroadcast() {
    const list = getFilteredProducts();
    if (!list.length) {
      toast("No products to copy");
      return;
    }
    const header = [
      `*${CFG.companyName} — DAILY RATE LIST*`,
      `Date: ${new Date().toLocaleDateString("en-IN")} | Models: ${list.length}`,
      ""
    ];
    const body = list.map((p) => buildDealerFormatText(p, state.customerMode)).join("\n\n────────────────────\n\n");
    copyText(
      header.join("\n") + body,
      `Copied all ${list.length} models in dealer WhatsApp format!`
    );
  }

  function renderBagDrawer() {
    const entries = getBagEntries();
    const body = document.getElementById("bagDrawerBody");
    const footer = document.getElementById("bagDrawerFooter");

    if (!entries.length) {
      body.innerHTML = `<div class="bag-empty"><h3>Your Quote Bag is empty</h3><p>Tap <strong>+ Add to Quote</strong> on any laptop to build a multi-SKU dealer order summary.</p></div>`;
      footer.innerHTML = `<button type="button" class="btn btn-secondary" data-close="bagDrawer">Continue Browsing</button>`;
      footer.querySelector("[data-close]").addEventListener("click", () => closeModal("bagDrawer"));
      return;
    }

    let tSrp = 0, tBill = 0, tBag = 0, tAct = 0, tNlc = 0, tQty = 0;
    body.innerHTML = entries
      .map(({ product: p, qty }) => {
        tQty += qty;
        tSrp += p.srp * qty;
        tBill += p.billingPrice * qty;
        tBag += p.bagExtra * qty;
        tAct += p.activationOffer * qty;
        tNlc += p.netNlc * qty;
        return `
          <div class="bag-item">
            <div>
              <div class="bag-item__title">ASUS ${escapeHtml(p.segment)} | ${escapeHtml(p.model)}</div>
              <div class="bag-item__sub">${escapeHtml(p.partNumber)} • ${escapeHtml(p.colorName)}</div>
              <div class="bag-item__bottom">
                <div class="qty-stepper">
                  <button type="button" data-qty-dec="${escapeHtml(p.id)}">−</button>
                  <span>${qty}</span>
                  <button type="button" data-qty-inc="${escapeHtml(p.id)}">+</button>
                </div>
                <strong class="mono">${fmtINR((state.customerMode ? p.srp : p.netNlc) * qty)}</strong>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    body.querySelectorAll("[data-qty-dec]").forEach((b) =>
      b.addEventListener("click", () => changeBagQty(b.dataset.qtyDec, -1))
    );
    body.querySelectorAll("[data-qty-inc]").forEach((b) =>
      b.addEventListener("click", () => changeBagQty(b.dataset.qtyInc, 1))
    );

    const quoteMsg = buildQuoteText(entries);
    footer.innerHTML = `
      <div class="bag-totals">
        <div class="bag-totals__row"><span>Total Units</span><strong>${tQty}</strong></div>
        <div class="bag-totals__row"><span>Total SRP Value</span><strong>${fmtINR(tSrp)}</strong></div>
        <div class="bag-totals__row dealer-only"><span>Billing (GST Incl.)</span><strong>${fmtINR(tBill)}</strong></div>
        <div class="bag-totals__row dealer-only"><span>Bag Extra</span><strong>+${fmtINR(tBag)}</strong></div>
        <div class="bag-totals__row bag-totals__row--green dealer-only"><span>Activation Support</span><strong>−${fmtINR(tAct)}</strong></div>
        <div class="bag-totals__row bag-totals__row--grand dealer-only"><span>Net Payable NLC</span><strong>${fmtINR(tNlc)}</strong></div>
        <div class="bag-totals__row bag-totals__row--green dealer-only"><span>Margin Potential</span><strong>${fmtINR(tSrp - tNlc)}</strong></div>
      </div>
      <div class="bag-footer-actions">
        ${
          CFG.whatsappNumber
            ? `<a class="btn btn-green" target="_blank" rel="noopener noreferrer" href="https://wa.me/${CFG.whatsappNumber}?text=${encodeURIComponent(quoteMsg)}">Send on WhatsApp</a>`
            : `<button type="button" class="btn btn-green" id="copyQuoteBtn">Copy Quote</button>`
        }
        <button type="button" class="btn btn-secondary" id="clearBagBtn">Clear Bag</button>
      </div>
    `;

    const copyBtn = document.getElementById("copyQuoteBtn");
    if (copyBtn) copyBtn.addEventListener("click", () => copyText(quoteMsg, "Dealer quote copied!"));
    document.getElementById("clearBagBtn").addEventListener("click", () => {
      state.bag = {};
      saveJson(STORAGE_KEYS.bag, state.bag);
      updateBagBadges();
      renderBagDrawer();
      renderCatalog();
    });
  }

  // Export CSV
  function exportFilteredCsv() {
    const list = getFilteredProducts();
    const cols = state.customerMode
      ? ["Segment", "Model", "Part Number", "Processor", "RAM", "Storage", "Display", "Color", "Office", "SRP"]
      : ["Segment", "Model", "Part Number", "Processor", "RAM", "Storage", "Display", "Color", "Office", "SRP", "Billing Price (GST)", "Bag Extra", "Activation Offer", "Net NLC (GST)", "Total Margin", "Margin %", "Scheme Valid"];
    const lines = [cols.join(",")];
    list.forEach((p) => {
      const vals = state.customerMode
        ? [p.segment, p.model, p.partNumber, p.processor, p.ram, p.storage, p.displayShort, p.colorName, p.office, p.srp]
        : [p.segment, p.model, p.partNumber, p.processor, p.ram, p.storage, p.displayShort, p.colorName, p.office, p.srp, p.billingPrice, p.bagExtra, p.activationOffer, p.netNlc, p.totalMargin, `${p.totalMarginPct}%`, p.schemeDates];
      lines.push(vals.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `RHUJHU-Infotech-ASUS-PriceList-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("Downloaded filtered price list CSV");
  }

  // Live Google Sheet Sync
  async function syncFromSheet(manual) {
    const btn = document.getElementById("syncBtn");
    const status = document.getElementById("syncStatusText");
    btn.classList.add("is-syncing");
    status.textContent = "Syncing...";

    const result = await window.SheetSync.fetchLivePayload(CFG);
    btn.classList.remove("is-syncing");

    if (result.ok && result.payload) {
      state.meta = result.payload.meta;
      state.products = normalizeProducts(result.payload.products);
      state.isLiveSynced = true;
      btn.classList.add("is-live");
      status.textContent = "Live Synced";
      updateKPIs();
      renderBrandsStrip();
      renderSegmentTabs();
      renderCatalog();
      if (manual) toast(`Synced ${state.products.length} live models from Google Sheet!`);
    } else {
      status.textContent = "Snapshot Ready";
      if (manual) {
        toast("Sheet is private — set sharing to 'Anyone with link (Viewer)' for live sync");
      }
    }
  }

  // Modal helpers
  function openModal(id) {
    document.getElementById(id).hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeModal(id) {
    document.getElementById(id).hidden = true;
    if (document.querySelectorAll(".modal-backdrop:not([hidden]), .drawer-backdrop:not([hidden])").length === 0) {
      document.body.style.overflow = "";
    }
  }

  function setView(view) {
    state.view = view;
    document.getElementById("viewGridBtn").classList.toggle("is-active", view === "grid");
    document.getElementById("viewTableBtn").classList.toggle("is-active", view === "table");
    document.querySelectorAll("[data-mnav='grid'], [data-mnav='table']").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.mnav === view);
    });
    renderCatalog();
  }

  // Bind Global Events
  function bindEvents() {
    const syncSearch = (val) => {
      state.search = val;
      document.getElementById("searchInput").value = val;
      document.getElementById("mobileSearchInput").value = val;
      document.getElementById("searchClearBtn").hidden = !val;
      document.getElementById("mobileSearchClearBtn").hidden = !val;
      renderCatalog();
    };

    document.getElementById("searchInput").addEventListener("input", (e) => syncSearch(e.target.value));
    document.getElementById("mobileSearchInput").addEventListener("input", (e) => syncSearch(e.target.value));
    document.getElementById("searchClearBtn").addEventListener("click", () => syncSearch(""));
    document.getElementById("mobileSearchClearBtn").addEventListener("click", () => syncSearch(""));

    document.getElementById("cpuFilter").addEventListener("change", (e) => { state.cpu = e.target.value; renderCatalog(); });
    document.getElementById("ramFilter").addEventListener("change", (e) => { state.ram = e.target.value; renderCatalog(); });
    document.getElementById("displayFilter").addEventListener("change", (e) => { state.display = e.target.value; renderCatalog(); });
    document.getElementById("perkFilter").addEventListener("change", (e) => { state.perk = e.target.value; renderCatalog(); });
    document.getElementById("sortSelect").addEventListener("change", (e) => { state.sort = e.target.value; renderCatalog(); });

    document.getElementById("resetFiltersBtn").addEventListener("click", resetFilters);
    document.getElementById("emptyResetBtn").addEventListener("click", resetFilters);
    document.getElementById("brandHome").addEventListener("click", (e) => { e.preventDefault(); resetFilters(); window.scrollTo({ top: 0, behavior: "smooth" }); });

    document.getElementById("viewGridBtn").addEventListener("click", () => setView("grid"));
    document.getElementById("viewTableBtn").addEventListener("click", () => setView("table"));
    document.getElementById("customerModeBtn").addEventListener("click", toggleCustomerMode);
    document.getElementById("printBtn").addEventListener("click", () => window.print());
    document.getElementById("exportCsvBtn").addEventListener("click", exportFilteredCsv);
    document.getElementById("copyAllBroadcastBtn").addEventListener("click", copyAllBroadcast);
    document.getElementById("syncBtn").addEventListener("click", () => syncFromSheet(true));

    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(STORAGE_KEYS.theme, next);
    });

    document.getElementById("openBagBtn").addEventListener("click", () => { renderBagDrawer(); openModal("bagDrawer"); });
    document.getElementById("openCompareModalBtn").addEventListener("click", openCompareModal);
    document.getElementById("clearCompareBtn").addEventListener("click", () => {
      state.compareIds = [];
      saveJson(STORAGE_KEYS.compare, state.compareIds);
      renderCatalog();
    });

    // KPI Quick Filters
    document.querySelectorAll(".kpi-card[data-quick]").forEach((card) => {
      card.addEventListener("click", () => {
        resetFilters();
        const q = card.dataset.quick;
        if (q === "mega-act") {
          state.perk = "mega-activation";
          state.sort = "activation-desc";
          document.getElementById("perkFilter").value = "mega-activation";
          document.getElementById("sortSelect").value = "activation-desc";
        } else if (q === "best-margin") {
          state.sort = "margin-desc";
          document.getElementById("sortSelect").value = "margin-desc";
        } else if (q === "low-price") {
          state.sort = "nlc-asc";
          document.getElementById("sortSelect").value = "nlc-asc";
        }
        renderCatalog();
        document.querySelector(".controls-section").scrollIntoView({ behavior: "smooth" });
      });
    });

    // Mobile Bottom Nav
    document.querySelectorAll("[data-mnav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const action = btn.dataset.mnav;
        if (action === "grid" || action === "table") {
          setView(action);
          document.querySelector(".controls-section").scrollIntoView({ behavior: "smooth" });
        } else if (action === "compare") openCompareModal();
        else if (action === "bag") { renderBagDrawer(); openModal("bagDrawer"); }
        else if (action === "privacy") toggleCustomerMode();
      });
    });

    // Close modals/drawers
    document.addEventListener("click", (e) => {
      const closeTarget = e.target.closest("[data-close]");
      if (closeTarget) closeModal(closeTarget.dataset.close);
      if (e.target.classList.contains("modal-backdrop") || e.target.classList.contains("drawer-backdrop")) {
        closeModal(e.target.id);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        ["detailModal", "compareModal", "bagDrawer", "brandModal"].forEach((id) => {
          if (!document.getElementById(id).hidden) closeModal(id);
        });
      }
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
        e.preventDefault();
        const deskSearch = document.getElementById("searchInput");
        const mobSearch = document.getElementById("mobileSearchInput");
        (window.innerWidth >= 901 ? deskSearch : mobSearch).focus();
      }
    });
  }

  // Open product directly if shared link includes #p=<ID> or ?model=<MODEL>
  function handleDeepLink() {
    const hash = window.location.hash || "";
    const params = new URLSearchParams(window.location.search || "");
    let key = "";
    if (hash.startsWith("#p=")) {
      key = decodeURIComponent(hash.slice(3)).trim();
    } else if (params.get("p")) {
      key = params.get("p").trim();
    } else if (params.get("model")) {
      key = params.get("model").trim();
    }
    if (!key) return;
    const match = state.products.find(
      (p) =>
        p.id.toLowerCase() === key.toLowerCase() ||
        p.partNumber.toLowerCase() === key.toLowerCase() ||
        p.model.toLowerCase() === key.toLowerCase()
    );
    if (match) {
      openDetailModal(match.id);
    }
  }

  // Boot
  initBranding();
  updateKPIs();
  renderSegmentTabs();
  renderCatalog();
  bindEvents();
  handleDeepLink();

  if (CFG.autoSyncOnLoad) {
    syncFromSheet(false);
  }
})();
