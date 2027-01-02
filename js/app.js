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
    privacy: "rhujhu_customer_mode",
    auth: "rhuju_google_user"
  };

  const state = {
    meta: INITIAL.meta || {},
    products: normalizeProducts(INITIAL.products || []),
    activeBrand: "all",
    activeSegment: "All",
    search: "",
    cpu: "all",
    ram: "all",
    ssd: "all",
    display: "all",
    color: "all",
    gpu: [],
    keyboard: [],
    mouse: [],
    panelTags: [],
    bagTier: [],
    priceTier: [],
    sort: "segment",
    view: "grid",
    customerMode: sessionStorage.getItem("rhuju_dealer_unlocked") !== "1" || localStorage.getItem(STORAGE_KEYS.privacy) === "1",
    compareIds: loadJson(STORAGE_KEYS.compare, []),
    bag: loadJson(STORAGE_KEYS.bag, {}),
    isLiveSynced: false
  };

  function normalizeProducts(list) {
    const stockMap = window.__STOCK_MAP__ || null;
    const hasStockFilter = stockMap && Object.keys(stockMap).length > 0;
    const filtered = hasStockFilter
      ? list.filter((p) => {
          const key = String(p.model || "").toUpperCase().trim();
          return (Number(stockMap[key]) || 0) > 0;
        })
      : list;
    return filtered.map((p) => {
      const rawSpec = String(p.rawSpec || "");
      const specAll = `${rawSpec} ${p.processor || ""} ${p.ram || ""} ${p.storage || ""}`;
      const specNoGpu = rawSpec.replace(/rtx\s*\d{4}(?:\s*ti)?\s*[-:]?\s*\d+\s*gb?(?:\s*gddr\d)?/gi, "");
      const isChrome = /chrome/i.test(rawSpec) || /chrome/i.test(String(p.segment || "")) || /^cx\d/i.test(String(p.model || ""));
      let cleanProc = String(p.processor || "").trim();
      if (!cleanProc || /intel\)$/i.test(cleanProc) || /non-intel/i.test(cleanProc)) {
        const nm = rawSpec.match(/\b(N50|N100|N200|N4500)\b/i);
        cleanProc = nm ? `Intel Processor ${nm[1].toUpperCase()}` : cleanProc.replace(/[()]+/g, "").trim() || "Intel Processor";
      }

      // Extract true RAM from specNoGpu (never GPU VRAM)
      let ramGB = Number(p.ramGB) || 0;
      let cleanRam = String(p.ram || "").trim();
      const ramTypedM = specNoGpu.match(/(?:(LPDDR5X|LPDDR5|PDDR5X|DDR5|DDR4)\s*(8|12|16|24|32|64)\s*G(?:B)?|\b(8|12|16|24|32|64)\s*G(?:B)?(?:\s*\([^)]+\))?\s*(LPDDR5X|LPDDR5|DDR5|DDR4))/i);
      const ramPlainM = specNoGpu.match(/(?:^|[/|])\s*(8|16|24|32|64)\s*G(?:B)?\s*(?:[/|]|$)/i);
      if (ramTypedM) {
        const rNum = Number(ramTypedM[2] || ramTypedM[3]);
        const rType = String(ramTypedM[1] || ramTypedM[4] || "DDR5").toUpperCase().replace(/^PDDR5X$/, "LPDDR5X");
        ramGB = rNum;
        cleanRam = `${rNum}GB ${rType}`;
      } else if (ramPlainM) {
        ramGB = Number(ramPlainM[1]);
        cleanRam = `${ramGB}GB RAM`;
      } else if (!ramGB && cleanRam) {
        const rm = cleanRam.match(/(\d+)\s*GB(?:\s*\+\s*(\d+)\s*GB|\s*\*2)?/i);
        if (rm) ramGB = rm[2] ? Number(rm[1]) + Number(rm[2]) : /\*2/i.test(rm[0]) ? Number(rm[1]) * 2 : Number(rm[1]);
      }

      // Extract true Storage from specNoGpu (never 8GB VRAM)
      let cleanStorage = String(p.storage || "").trim();
      const emmcM = specNoGpu.match(/\b(64|128|256)\s*G(?:B)?\s*EMMC\b/i);
      const ssdCapM = specNoGpu.match(/\b(256|512)\s*(?:G(?:B)?\s*)?(?:PCIE|NVME|SSD|G4|G3)\b|\b(1|2)\s*T(?:B)?(?:\s*(?:PCIE|NVME|SSD|G4|G3))?(?=\s*[/|]|$)/i);
      const ssdPlainM = specNoGpu.match(/(?:^|[/|])\s*(256|512)\s*(?=[/|]|$)|(?:^|[/|])\s*(1|2)\s*T(?:B)?\s*(?=[/|]|$)/i);
      if (emmcM) {
        cleanStorage = `${emmcM[1]}GB eMMC`;
      } else if (ssdCapM) {
        const cap = ssdCapM[1] ? `${ssdCapM[1]}GB` : `${ssdCapM[2]}TB`;
        const gen = /4\.0|G4/i.test(specNoGpu) ? "PCIe 4.0 " : (/3\.0|G3/i.test(specNoGpu) ? "PCIe 3.0 " : "");
        cleanStorage = `${cap} ${gen}SSD`;
      } else if (ssdPlainM && (/^8GB/i.test(cleanStorage) || !cleanStorage)) {
        const cap = ssdPlainM[1] ? `${ssdPlainM[1]}GB` : `${ssdPlainM[2]}TB`;
        cleanStorage = `${cap} PCIe SSD`;
      }

      let cleanScreen = String(p.screenSize || "").trim();
      const scrM = rawSpec.match(/\b(13\.3|13\.4|14\.0|14|15\.6|16\.0|16|17\.3|18\.0|23\.8|24(?:\.0)?|27(?:\.0)?)\s*(?:"|''|-?inch|\bFHD|\bWUXGA|\bWQXGA|\bTouch|\bOLED|\b4K|\b2\.5K|\s*\/)/i);
      if (scrM) {
        cleanScreen = `${scrM[1]}"`;
      }
      if (String(p.deviceType || "").toLowerCase() === "desktop" && !/aio|all-in-one/i.test(`${p.category} ${p.segment}`) && !/^(v440|v470|vm240|vm441)/i.test(String(p.model || ""))) {
        cleanScreen = "-";
      }
      let cleanColor = String(p.colorName || "").trim();
      if (/pure\s*grey/i.test(rawSpec)) cleanColor = "PURE GREY";
      else if (/mineral\s*grey/i.test(rawSpec)) cleanColor = "MINERAL GREY";
      else if (/transparent\s*silver/i.test(rawSpec)) cleanColor = "TRANSPARENT SILVER";
      const isTrialOnly = /free\s*trial|ms\s*30d/i.test(rawSpec) && !/office\s*(?:home|2024|2021|\+|h&s)|mso/i.test(rawSpec);
      const cleanOs = isChrome ? "Chrome OS" : (p.os || "Windows 11 Home");
      const cleanHasOffice = isChrome || isTrialOnly ? false : (p.hasOffice != null ? p.hasOffice : /OFFICE|MSO|M365/i.test(String(p.office || "")));
      const cleanOffice = isChrome ? "-" : (isTrialOnly ? "MS 30D Free Trial" : (p.office || "-"));

      let storageGB = emmcM ? Number(emmcM[1]) : 0;
      if (!storageGB && cleanStorage) {
        const sm = String(cleanStorage).match(/(\d+)\s*(TB|GB|T|G)/i);
        if (sm) {
          const val = Number(sm[1]);
          storageGB = /^T/i.test(sm[2]) ? val * 1024 : val;
        }
      }
      const resShort = p.resShort || p.resolution || (/\b3K\b/i.test(specAll) ? "3K" : /WUXGA|FHD\+/i.test(specAll) ? "FHD+" : /WQXGA|QHD/i.test(specAll) ? "QHD+" : "FHD");
      const processorBrand =
        p.processorBrand ||
        (/AMD|RYZEN|R[3579]-/i.test(cleanProc) ? "AMD" : /SNAPDRAGON|QUALCOMM/i.test(cleanProc) ? "Snapdragon" : "Intel");
      const storageGen = emmcM
        ? "eMMC"
        : p.storageGen || (/4\.0|G4|GEN\s*4/i.test(specAll) ? "PCIe 4.0" : /3\.0|G3|GEN\s*3/i.test(specAll) ? "PCIe 3.0" : "");
      const specNoNonTouch = specAll.replace(/non[-\s]*touch/gi, "");
      const realTouch =
        /\b(touch|touchscreen)\b/i.test(specNoNonTouch) ||
        /flip/i.test(String(p.segment || "")) ||
        /^(tp\d|ux84|ht74)/i.test(String(p.model || ""));
      const rawTags = Array.isArray(p.tags) ? p.tags : p.tags ? [p.tags] : [];
      const cleanTags = realTouch ? rawTags : rawTags.filter((t) => !/^touch$/i.test(String(t || "").trim()));
      return {
        ...p,
        processor: cleanProc,
        ram: cleanRam,
        storage: cleanStorage,
        screenSize: cleanScreen,
        displayShort: cleanScreen || p.displayShort || "-",
        colorName: cleanColor,
        os: cleanOs,
        office: cleanOffice,
        image: String(p.image || "").replace(/\.png$/i, ".jpg"),
        processorBrand,
        ramGB,
        storageGB,
        storageGen,
        resShort,
        isOLED: p.isOLED != null ? p.isOLED : /OLED/i.test(specAll),
        isTouch: realTouch,
        hasOffice: cleanHasOffice,
        displayShort: p.displayShort || p.screenSize || "-",
        keyboard: p.keyboard || (p.backlitKB ? "Backlit KB" : "Standard KB"),
        mouse: p.mouse || "",
        bagExtra: p.bagExtra != null ? p.bagExtra : (p.bagPrice || 0),
        tags: cleanTags,
        accessories: (Array.isArray(p.accessories)
          ? p.accessories
          : p.accessories
          ? [p.accessories]
          : []
        ).filter((a) => !/^(no|no\s*bag|no\s*kit|n\/a|-|0)$/i.test(String(a || "").trim()))
      };
    });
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

  function renderBagIconPill(p, compact) {
    const bag = Number(p.bagExtra) || 0;
    if (bag > 0) {
      const tip = getBagLabel(p);
      return `<span class="bag-pill bag-pill--with" title="With ${escapeHtml(tip)}"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>${compact ? "" : `<span>+₹${bag}</span>`}</span>`;
    }
    if (isAioProduct(p) || isDesktopNoColor(p) || p.deviceType === "Accessories") return "";
    return `<span class="bag-pill bag-pill--without" title="Without Bag"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="2" y1="3" x2="22" y2="21"/></svg>${compact ? "" : `<span>No Bag</span>`}</span>`;
  }

  function getBillingWithBag(p) {
    if (p.billingBase != null) return Number(p.billingPrice) || 0;
    return (Number(p.billingPrice) || 0) + (Number(p.bagExtra) || 0);
  }

  function formatStorageShort(p) {
    if (p.deviceType === "Accessories") return p.storage || "";
    if (!p.storageGB) return p.storage || "512GB SSD";
    const lbl = p.storageGB >= 1024 ? `${Math.round(p.storageGB / 1024)}TB` : `${p.storageGB}GB`;
    if (p.storageGen === "eMMC") return `${lbl} eMMC`;
    const gen = p.storageGen === "PCIe 4.0" ? "PCIE G4" : p.storageGen === "PCIe 3.0" ? "PCIE G3" : "PCIE";
    return `${lbl} ${gen} SSD`;
  }

  function formatDisplayShort(p) {
    if (p.deviceType === "Accessories") return p.rawSpec || p.ram || "";
    if (isDesktopNoColor(p)) {
      const m = String(p.rawSpec || "").match(/\b(9L|15L|20L)\b/i);
      return m ? `${m[1].toUpperCase()} Tower Desktop` : "Tower Desktop";
    }
    if (isAioProduct(p)) {
      const scr = p.screenSize && p.screenSize !== "-" ? `${p.screenSize} ` : "";
      const touch = p.isTouch ? " Touch" : "";
      return `${scr}${p.resShort || "FHD"}${touch} All-in-One`.trim();
    }
    const nits = (p.brightness || "").replace(/\s+nits/i, "nits").replace(/\s+HDR/i, " HDR");
    const type = p.isOLED ? "OLED" : "AG";
    const touch = p.isTouch ? " Touch" : "";
    const res = p.resShort || p.resolution || "FHD";
    const scr = p.screenSize && p.screenSize !== "-" ? `${p.screenSize} ` : "";
    const parts = [`${scr}${res} ${type}${touch}`.trim()];
    if (nits) parts.push(nits);
    return parts.join(" ");
  }

  function getOfficialSeriesName(p) {
    if (p.deviceType === "Accessories") return "";
    const m = String(p.model || "").toUpperCase();
    const seg = String(p.segment || "");
    if (m.startsWith("E1404")) return "ASUS Vivobook Go 14";
    if (m.startsWith("E1504")) return "ASUS Vivobook Go 15";
    if (m.startsWith("X1404") || m.startsWith("M1407")) return "ASUS Vivobook 14";
    if (m.startsWith("X1504")) return "ASUS Vivobook 15";
    if (m.startsWith("X1605") || m.startsWith("X1607") || m.startsWith("X1652") || m.startsWith("M1605") || m.startsWith("M1607")) return "ASUS Vivobook 16";
    if (m.startsWith("S3407")) return "ASUS Vivobook S14";
    if (m.startsWith("S3607") || m.startsWith("S5608") || m.startsWith("S5652") || m.startsWith("M3607")) return "ASUS Vivobook S16";
    if (m.startsWith("TP3407")) return "ASUS Vivobook 14 Flip";
    if (m.startsWith("TP5408")) return "ASUS Vivobook 16 Flip";
    if (m.startsWith("UX3405") || m.startsWith("UX3407") || m.startsWith("UX3480")) return "ASUS Zenbook 14";
    if (m.startsWith("UX5406")) return "ASUS Zenbook S 14";
    if (m.startsWith("UM5606")) return "ASUS Zenbook S 16";
    if (m.startsWith("UX8406")) return "ASUS Zenbook DUO";
    if (m.startsWith("UN5401")) return "ASUS Zenbook 14X";
    if (m.startsWith("V3607")) return "ASUS Gaming V16";
    if (m.startsWith("FA401")) return "ASUS TUF Gaming A14";
    if (m.startsWith("FA506")) return "ASUS TUF Gaming A15";
    if (m.startsWith("FA607") || m.startsWith("FA608")) return "ASUS TUF Gaming A16";
    if (m.startsWith("FX607") || m.startsWith("FX608") || m.startsWith("FX610") || m.startsWith("FX688")) return "ASUS TUF Gaming F16";
    if (m.startsWith("FX677")) return "ASUS TUF Gaming F17";
    if (m.startsWith("G614") || m.startsWith("G615")) return "ASUS ROG Strix G16";
    if (m.startsWith("G835")) return "ASUS ROG Strix SCAR 18";
    if (m.startsWith("GA403") || m.startsWith("GU405")) return "ASUS ROG Zephyrus G14";
    if (m.startsWith("GU605") || m.startsWith("GU606")) return "ASUS ROG Zephyrus G16";
    if (m.startsWith("RC73")) return "ASUS ROG Ally X";
    if (m.startsWith("CX1505")) return "ASUS Chromebook CX15";
    if (m.startsWith("HT7407")) return "ASUS ProArt PZ13";
    if (m.startsWith("V440")) return "ASUS AiO V440";
    if (m.startsWith("V470")) return "ASUS AiO V470";
    if (m.startsWith("VM240")) return "ASUS AiO M240";
    if (m.startsWith("VM441")) return "ASUS AiO M441";
    if (m.startsWith("T500")) return "ASUS Desktop T500";
    if (m.startsWith("V501") || m.startsWith("VM501")) return "ASUS Desktop V501";
    if (m.startsWith("T3201")) return "ASUS Desktop T3201";
    return /^asus\b/i.test(seg) ? seg : `ASUS ${seg}`;
  }

  function getAccessoryShortCode(p) {
    if (p.deviceType !== "Accessories") return "";
    return String(p.model || "").trim().split(/[\s(/]+/)[0] || "";
  }

  function getOfficialDisplayTitle(p) {
    if (p.deviceType === "Accessories") return p.model;
    const series = getOfficialSeriesName(p);
    return series ? `${series} ${p.model}` : p.model;
  }

  function getOfficialHeadline(p) {
    if (p.deviceType === "Accessories") return p.rawSpec || p.model;
    const series = getOfficialSeriesName(p);
    const m = String(p.model || "").toUpperCase();
    const isGaming = /^(FA|FX|G6|G8|GA|GU|V36|RC)/.test(m);
    const isCreator = /^(UX|UM|UN|HT)/.test(m);
    const isAio = isAioProduct(p);
    const isDt = p.deviceType === "Desktop" && !isAio;
    const role = isAio
      ? "All-in-One Desktop PC"
      : isDt
      ? "Tower Desktop PC"
      : isGaming
      ? "Gaming Laptop"
      : isCreator
      ? "Thin & Light Creator Laptop"
      : m.startsWith("CX")
      ? "Chromebook"
      : "Everyday & Student Laptop";
    const inch = parseFloat(String(p.screenSize || "").replace(/[^\d.]/g, "")) || 0;
    const cm = inch ? `${(inch * 2.54).toFixed(2)} cm (${inch}")` : "";
    const disp = [cm, p.isOLED ? "OLED" : "FHD"].filter(Boolean).join(" ");
    const osText = p.hasOffice ? "Windows 11 Home / Office Home 2024 + M365 Basic" : (p.os || "Windows 11 Home");
    const specBundle = [p.ram, p.storage, disp, osText].filter(Boolean).join(" / ");
    return `${series}, ${role}, ${p.processor} (${specBundle}) ${p.model}`;
  }

  function getOfficialDescription(p) {
    if (p.deviceType === "Accessories") return "";
    const series = getOfficialSeriesName(p);
    const m = String(p.model || "").toUpperCase();
    if (isAioProduct(p)) {
      return `Streamline your workspace with the ${series} All-in-One PC, combining a sleek space-saving NanoEdge display with reliable ${p.processor} performance for home, office, and business productivity.`;
    }
    if (p.deviceType === "Desktop") {
      return `Built for dependable everyday computing and business workflows, the ${series} desktop delivers responsive ${p.processor} power, fast PCIe SSD storage, and versatile connectivity.`;
    }
    if (/^(FA|FX|G6|G8|GA|GU|V36)/.test(m)) {
      return `Dominate gaming, streaming, and heavy creative workloads with the ${series}, powered by ${p.processor}, high-refresh visuals, and advanced thermal cooling engineered for sustained performance.`;
    }
    if (/^(UX|UM|UN|HT)/.test(m)) {
      return `Crafted for mobility and precision, the ${series} pairs an ultraportable chassis with ${p.processor} efficiency and crisp visuals so you stay productive anywhere.`;
    }
    return `Elevate your daily workflow and conquer everyday tasks with the ${series} laptop, your dependable tool for seamless productivity at home, in the office, or on the go.`;
  }

  function renderFeatureSymbols(p) {
    if (p.deviceType === "Accessories") return "";
    const procLabel = /ultra/i.test(p.processor)
      ? "Core Ultra"
      : /ryzen/i.test(p.processor)
      ? "AMD Ryzen"
      : /snapdragon/i.test(p.processor)
      ? "Snapdragon"
      : /\bN\d{2,4}\b/i.test(p.processor)
      ? "Intel N-Series"
      : "Intel Core";
    const osLabel = p.hasOffice ? "Office 24 + M365" : (p.os || "Win 11 Home");
    if (isDesktopNoColor(p)) {
      const towerM = String(p.rawSpec || "").match(/\b(9L|15L|20L)\b/i);
      const chassis = towerM ? `${towerM[1].toUpperCase()} Tower` : "Tower Desktop";
      const ssdShort = formatStorageShort(p);
      const hasGpu = p.gpu && p.gpu !== "-" && !/uma|integrated/i.test(p.gpu);
      return `<div class="feature-symbol-strip">
        <span class="feat-sym">⚡ ${escapeHtml(procLabel)}</span>
        <span class="feat-sym">💾 ${escapeHtml(ssdShort)}</span>
        <span class="feat-sym">${hasGpu ? "🎮" : "🖥️"} ${escapeHtml(hasGpu ? p.gpu : chassis)}</span>
        <span class="feat-sym">📦 ${escapeHtml(osLabel)}</span>
      </div>`;
    }
    if (isAioProduct(p)) {
      const scrAio = p.screenSize && p.screenSize !== "-" ? `${p.screenSize} FHD` : "FHD AIO";
      const camLabel = p.isTouch ? "Touch" : (/5\.?0?m/i.test(p.rawSpec || "") ? "5M IR Cam" : "HD Cam");
      return `<div class="feature-symbol-strip">
        <span class="feat-sym">⚡ ${escapeHtml(procLabel)}</span>
        <span class="feat-sym">🖥️ ${escapeHtml(scrAio)}</span>
        <span class="feat-sym">${p.isTouch ? "👆" : "📷"} ${escapeHtml(camLabel)}</span>
        <span class="feat-sym">📦 ${escapeHtml(osLabel)}</span>
      </div>`;
    }
    const dispLabel = p.isOLED ? "OLED" : (/144hz|165hz|240hz/i.test(p.rawSpec || "") ? "144Hz" : "FHD");
    const isGaming = /^(FA|FX|G6|G8|GA|GU|V36)/i.test(p.model || "");
    const thirdLabel = p.isTouch ? "Touch" : (isGaming ? "Cooling" : "Privacy Shutter");
    const thirdIcon = p.isTouch ? "👆" : (isGaming ? "❄️" : "📷");
    return `<div class="feature-symbol-strip">
      <span class="feat-sym">⚡ ${escapeHtml(procLabel)}</span>
      <span class="feat-sym">🖥️ ${escapeHtml(dispLabel)}</span>
      <span class="feat-sym">${thirdIcon} ${escapeHtml(thirdLabel)}</span>
      <span class="feat-sym">📦 ${escapeHtml(osLabel)}</span>
    </div>`;
  }

  function isAioProduct(p) {
    const cat = String(p.category || "").toLowerCase();
    const seg = String(p.segment || "").toLowerCase();
    const model = String(p.model || "").toLowerCase();
    return (
      cat.includes("aio") ||
      cat.includes("all-in-one") ||
      seg.includes("aio") ||
      model.startsWith("v440") ||
      model.startsWith("v470") ||
      model.startsWith("vm240") ||
      model.startsWith("vm441")
    );
  }

  function matchesBrandFilter(p, brandId) {
    if (brandId === "asus-laptops") return p.deviceType === "Laptop";
    if (brandId === "asus-desktops") return p.deviceType === "Desktop" && !isAioProduct(p);
    if (brandId === "asus-aio") return isAioProduct(p);
    if (brandId === "asus-accessories") return p.deviceType === "Accessories";
    return true;
  }

  function isDesktopNoColor(p) {
    const dt = String(p.deviceType || "").toLowerCase();
    const cat = String(p.category || "").toLowerCase();
    const seg = String(p.segment || "").toLowerCase();
    if (isAioProduct(p)) return false;
    return dt === "desktop" || cat.includes("desktop") || seg.includes("desktop");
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
    line3Parts.push(p.hasOffice ? "MSO 24 + M365" : (p.os || "Win 11 Home"));
    if (p.deviceType !== "Accessories" && p.accessories && p.accessories.length) line3Parts.push(p.accessories.join(" + "));
    if (!isDesktopNoColor(p) && !(p.deviceType === "Accessories" && /^cool\s*silver$/i.test(p.colorName || "")) && p.colorName) {
      line3Parts.push((p.colorName || "").toUpperCase());
    }

    return [line1Parts.join(" | "), line2Parts.join(" | "), line3Parts.join(" | ")];
  }

  function getProductShareUrl(p) {
    const base = (CFG.siteBaseUrl || "").trim().replace(/\/+$/, "");
    const safeId = encodeURIComponent(p.id || p.partNumber);
    if (base) {
      return `${base}/#p=${safeId}`;
    }
    const locBase =
      window.location.protocol.startsWith("http")
        ? `${window.location.origin}${window.location.pathname.replace(/\/[^/]*$/, "")}`
        : "";
    return locBase ? `${locBase}/#p=${safeId}` : `#p=${safeId}`;
  }

  function buildWhatsAppShareHref(text) {
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  function buildWhatsAppDirectHref(p) {
    const waNum = (CFG.whatsappNumber || "919016173099").replace(/[^\d]/g, "");
    const title = getOfficialDisplayTitle(p);
    const specs = buildShortSpecLines(p).join(" | ");
    const msg = `Hi ${CFG.companyName || "RHUJU Infotech"}, I want to enquire about:\n*${title}*\nPART NO : ${p.partNumber}\n${specs}\nPlease share availability & best deal.`;
    return `https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`;
  }

  function getCallHref() {
    const num = (CFG.whatsappNumber || "919016173099").replace(/[^\d]/g, "");
    const ten = num.length > 10 ? num.slice(-10) : num;
    return `tel:+91${ten}`;
  }

  function cleanRawSpecForWa(p) {
    if (p.rawSpec) {
      return p.rawSpec
        .split("/")
        .map((s) => s.trim())
        .filter(Boolean)
        .join(" / ");
    }
    return buildShortSpecLines(p).join(" / ");
  }

  function buildDealerFormatText(p, customerOnly, includeLink = Boolean(CFG.includeProductLinkInShare)) {
    const specLine = cleanRawSpecForWa(p);
    const billingWithBag = getBillingWithBag(p);
    const bagSuffix = Number(p.bagExtra) > 0 ? " All WITH BAG" : " All";
    const header = `*${getOfficialDisplayTitle(p)}*`;
    const pnLine = `PART NO : ${p.partNumber}`;
    const linkBlock = includeLink ? ["", `🔗 View Full Specs & Rate:\n${getProductShareUrl(p)}`] : [];

    if (customerOnly) {
      return [
        header,
        "",
        pnLine,
        "",
        specLine,
        "",
        ...(p.mrp > 0 ? [`SRP: ${fmtPlain(p.mrp)}/-`] : []),
        `*Supported Retail SRP: ${fmtPlain(p.srp)}/-*`,
        ...linkBlock
      ].join("\n");
    }
    return [
      header,
      "",
      pnLine,
      "",
      specLine,
      "",
      `BILLING PRICE: ${fmtPlain(billingWithBag)}/-${bagSuffix}`,
      `${fmtPlain(p.activationOffer)}/- All WINDOWS ACTIVATION`,
      `*NET NLC: ${fmtPlain(p.netNlc)}/-${bagSuffix}*`,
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

    const gbpBtn = document.getElementById("footerBusinessProfile");
    if (gbpBtn) {
      if (CFG.googleBusinessProfileUrl) {
        gbpBtn.hidden = false;
        gbpBtn.href = CFG.googleBusinessProfileUrl;
      } else {
        gbpBtn.hidden = true;
      }
    }

    const sheetLink = document.getElementById("footerSheetLink");
    if (sheetLink && CFG.googleSheetEditUrl) {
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
    if (state.customerMode) {
      // Unlocking Dealer View requires password 1356
      const modal = document.getElementById("dealerPinModal");
      const inp = document.getElementById("dealerPinInput");
      const err = document.getElementById("dealerPinError");
      if (modal && inp) {
        if (err) err.hidden = true;
        inp.value = "";
        openModal("dealerPinModal");
        setTimeout(() => inp.focus(), 80);
        return;
      }
    }
    state.customerMode = true;
    localStorage.setItem(STORAGE_KEYS.privacy, "1");
    applyCustomerMode();
    toast("Customer Mode ON — Dealer prices hidden");
  }

  // Render Brand Portfolio Strip
  function renderBrandsStrip() {
    const strip = document.getElementById("brandsStrip");
    const brands = Array.isArray(CFG.brands) ? CFG.brands : [];
    strip.innerHTML = brands
      .map((b) => {
        const isLive = b.status === "live";
        const skuCount = b.id && b.status === "live"
          ? state.products.filter((p) => matchesBrandFilter(p, b.id)).length
          : state.products.length;
        const badgeText = isLive ? `LIVE • ${skuCount} SKUs` : b.badge;
        const isActive = state.activeBrand === b.id;
        return `
          <button type="button" class="brand-tile ${isLive ? "is-live" : ""} ${isActive ? "is-active" : ""}" data-brand="${escapeHtml(b.id)}">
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
          state.activeBrand = state.activeBrand === brand.id ? "all" : brand.id;
          state.activeSegment = "All";
          renderBrandsStrip();
          renderBrandsStrip();
    renderSegmentTabs();
          renderCatalog();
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
    if (!document.getElementById("kpiTotalModels")) return;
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

    const heroValidEl = document.getElementById("heroSchemeValidity");
    if (heroValidEl && state.meta.schemeDates) {
      heroValidEl.textContent = `Valid: ${state.meta.schemeDates}`;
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
    const brandProducts = state.products.filter((p) => matchesBrandFilter(p, state.activeBrand));
    const counts = {};
    brandProducts.forEach((p) => {
      counts[p.segment] = (counts[p.segment] || 0) + 1;
    });
    const segments = ["All", ...Object.keys(counts)];
    if (state.activeSegment !== "All" && !counts[state.activeSegment]) {
      state.activeSegment = "All";
    }
    const el = document.getElementById("segmentTabs");
    el.innerHTML = segments
      .map((seg) => {
        const count = seg === "All" ? brandProducts.length : counts[seg];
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
        renderBrandsStrip();
    renderSegmentTabs();
        renderCatalog();
      });
    });
  }

  // Dynamic Color Dropdown + Multi-Facet Main Filter Drawer
  function populateQuickFilterOptions() {
    const colorSel = document.getElementById("colorFilter");
    const colors = [...new Set(state.products.map((p) => p.colorName).filter(Boolean))].sort();
    colorSel.innerHTML =
      `<option value="all">Color: All (${colors.length})</option>` +
      colors.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    colorSel.value = state.color;

    const cpuSel = document.getElementById("cpuFilter");
    const cpus = [...new Set(state.products.map((p) => p.processorBrand).filter(Boolean))].sort();
    cpuSel.innerHTML =
      `<option value="all">Processor: All</option>` +
      cpus.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    cpuSel.value = state.cpu;

    const ramSel = document.getElementById("ramFilter");
    const rams = [...new Set(state.products.map((p) => p.ramGB).filter(Boolean))].sort((a, b) => a - b);
    ramSel.innerHTML =
      `<option value="all">RAM: All</option>` +
      rams.map((r) => `<option value="${r}">${r}GB RAM</option>`).join("");
    ramSel.value = state.ram;

    const ssdSel = document.getElementById("ssdFilter");
    const ssds = [...new Set(state.products.map((p) => p.storageGB).filter(Boolean))].sort((a, b) => a - b);
    ssdSel.innerHTML =
      `<option value="all">SSD: All</option>` +
      ssds
        .map((s) => `<option value="${s}">${s >= 1024 ? `${s / 1024}TB` : `${s}GB`} SSD</option>`)
        .join("");
    ssdSel.value = state.ssd;
  }

  function countMatches(predicate) {
    return state.products.filter(predicate).length;
  }

  function renderFilterDrawer() {
    const body = document.getElementById("filtersDrawerBody");
    const cpus = [...new Set(state.products.map((p) => p.processorBrand).filter(Boolean))].sort();
    const rams = [...new Set(state.products.map((p) => p.ramGB).filter(Boolean))].sort((a, b) => a - b);
    const ssds = [...new Set(state.products.map((p) => p.storageGB).filter(Boolean))].sort((a, b) => a - b);
    const gpus = [...new Set(state.products.map((p) => p.gpu).filter(Boolean))].sort();
    const screens = [...new Set(state.products.map((p) => p.screenSize).filter(Boolean))].sort();
    const kbs = [...new Set(state.products.map((p) => p.keyboard).filter(Boolean))].sort();
    const mice = [...new Set(state.products.map((p) => p.mouse).filter(Boolean))].sort();
    const colors = [...new Set(state.products.map((p) => p.colorName).filter(Boolean))].sort();

    const groups = [
      {
        title: "Processor (CPU)",
        items: cpus.map((v) => ({
          label: v,
          selected: state.cpu === v,
          count: countMatches((p) => p.processorBrand === v),
          onClick: () => {
            state.cpu = state.cpu === v ? "all" : v;
            document.getElementById("cpuFilter").value = state.cpu;
          }
        }))
      },
      {
        title: "Memory (RAM)",
        items: rams.map((v) => ({
          label: `${v}GB RAM`,
          selected: state.ram === String(v),
          count: countMatches((p) => p.ramGB === v),
          onClick: () => {
            state.ram = state.ram === String(v) ? "all" : String(v);
            document.getElementById("ramFilter").value = state.ram;
          }
        }))
      },
      {
        title: "Storage (SSD)",
        items: ssds.map((v) => ({
          label: v >= 1024 ? `${v / 1024}TB SSD` : `${v}GB SSD`,
          selected: state.ssd === String(v),
          count: countMatches((p) => p.storageGB === v),
          onClick: () => {
            state.ssd = state.ssd === String(v) ? "all" : String(v);
            document.getElementById("ssdFilter").value = state.ssd;
          }
        }))
      },
      {
        title: "Graphics Card (GPU)",
        items: gpus.map((v) => ({
          label: v,
          selected: state.gpu.includes(v),
          count: countMatches((p) => p.gpu === v),
          onClick: () => toggleArrayFilter(state.gpu, v)
        }))
      },
      {
        title: "Screen Size",
        items: screens.map((v) => ({
          label: v,
          selected: state.display === v.replace('"', ""),
          count: countMatches((p) => p.screenSize === v),
          onClick: () => {
            const raw = v.replace('"', "");
            const clean = raw.endsWith(".0") ? raw.slice(0, -2) : raw;
            state.display = state.display === clean ? "all" : clean;
            document.getElementById("displayFilter").value =
              ["all", "14", "15.6", "16", "oled", "touch"].includes(state.display) ? state.display : "all";
          }
        }))
      },
      {
        title: "Display Panel & Refresh",
        items: [
          { key: "oled", label: "OLED Display", count: countMatches((p) => p.isOLED) },
          { key: "touch", label: "Touchscreen", count: countMatches((p) => p.isTouch) },
          { key: "antiglare", label: "Anti-Glare", count: countMatches((p) => !p.isOLED) },
          { key: "wuxga", label: "WUXGA (16:10)", count: countMatches((p) => p.resShort === "WUXGA") }
        ]
          .filter((x) => x.count > 0)
          .map((x) => ({
            ...x,
            selected: state.panelTags.includes(x.key),
            onClick: () => toggleArrayFilter(state.panelTags, x.key)
          }))
      },
      {
        title: "Keyboard & Input",
        items: kbs.map((v) => ({
          label: v,
          selected: state.keyboard.includes(v),
          count: countMatches((p) => p.keyboard === v),
          onClick: () => toggleArrayFilter(state.keyboard, v)
        }))
      },
      {
        title: "Mouse & Pointer",
        items: mice.map((v) => ({
          label: v,
          selected: state.mouse.includes(v),
          count: countMatches((p) => p.mouse === v),
          onClick: () => toggleArrayFilter(state.mouse, v)
        }))
      },
      {
        title: "Color",
        items: colors.map((v) => {
          const sample = state.products.find((p) => p.colorName === v);
          return {
            label: v,
            hex: sample ? sample.colorHex : "",
            selected: state.color === v,
            count: countMatches((p) => p.colorName === v),
            onClick: () => {
              state.color = state.color === v ? "all" : v;
              document.getElementById("colorFilter").value = state.color;
            }
          };
        })
      },
      {
        title: "Features, Software & Box Perks",
        items: [
          { key: "office", label: "Office 2024 + M365", count: countMatches((p) => p.hasOffice) },
          { key: "fingerprint", label: "Fingerprint Sensor", count: countMatches((p) => p.fingerprint) },
          { key: "evo", label: "Intel Evo Certified", count: countMatches((p) => p.evo) },
          { key: "accessories", label: "Stylus / Sleeve Included", count: countMatches((p) => p.accessories.length > 0) }
        ]
          .filter((x) => x.count > 0)
          .map((x) => ({
            ...x,
            selected: state.panelTags.includes(x.key),
            onClick: () => toggleArrayFilter(state.panelTags, x.key)
          }))
      },
      {
        title: "Bag Tier & Price / Margin",
        items: [
          { key: "750", label: "Vivobook Bag (₹750)", count: countMatches((p) => p.bagExtra === 750) },
          { key: "1100", label: "V16 / TUF / Premium Bag (₹1,100)", count: countMatches((p) => p.bagExtra === 1100) },
          { key: "1300", label: "ROG Bag (₹1,300)", count: countMatches((p) => p.bagExtra === 1300) },
          { key: "super-margin", label: "Super Margin (20%+)", count: countMatches((p) => p.totalMarginPct >= 20) },
          { key: "mega-activation", label: "Activation ₹15K+", count: countMatches((p) => p.activationOffer >= 15000) }
        ]
          .filter((x) => x.count > 0)
          .map((x) => ({
            ...x,
            selected: state.bagTier.includes(x.key),
            onClick: () => toggleArrayFilter(state.bagTier, x.key)
          }))
      },
      {
        title: "Net NLC Budget Range",
        items: [
          { key: "under-60k", label: "Under ₹60,000", count: countMatches((p) => p.netNlc < 60000) },
          { key: "60k-100k", label: "₹60,000 – ₹1,00,000", count: countMatches((p) => p.netNlc >= 60000 && p.netNlc <= 100000) },
          { key: "above-100k", label: "Above ₹1,00,000", count: countMatches((p) => p.netNlc > 100000) }
        ]
          .filter((x) => x.count > 0)
          .map((x) => ({
            ...x,
            selected: state.priceTier.includes(x.key),
            onClick: () => toggleArrayFilter(state.priceTier, x.key)
          }))
      }
    ].filter((g) => g.items.length > 0);

    body.innerHTML = groups
      .map(
        (g, gi) => `
        <div class="filter-group">
          <div class="filter-group__title">${escapeHtml(g.title)}</div>
          <div class="filter-chips-wrap">
            ${g.items
              .map(
                (it, ii) => `
              <button type="button" class="f-chip ${it.selected ? "is-selected" : ""}" data-fg="${gi}" data-fi="${ii}">
                ${it.hex ? `<span class="color-dot" style="background:${escapeHtml(it.hex)}"></span>` : ""}
                <span>${escapeHtml(it.label)}</span>
                <span class="f-chip__count">${it.count}</span>
              </button>`
              )
              .join("")}
          </div>
        </div>`
      )
      .join("");

    body.querySelectorAll(".f-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const g = groups[Number(btn.dataset.fg)];
        const it = g && g.items[Number(btn.dataset.fi)];
        if (it && it.onClick) {
          it.onClick();
          renderFilterDrawer();
          renderCatalog();
        }
      });
    });

    const filteredCount = getFilteredProducts().length;
    document.getElementById("drawerApplyFiltersBtn").textContent = `Show ${filteredCount} Model${filteredCount === 1 ? "" : "s"}`;
  }

  function toggleArrayFilter(arr, val) {
    const idx = arr.indexOf(val);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(val);
  }

  function renderActiveTagsBar() {
    const bar = document.getElementById("activeTagsBar");
    const chips = [];
    if (state.cpu !== "all") chips.push({ label: state.cpu, clear: () => { state.cpu = "all"; document.getElementById("cpuFilter").value = "all"; } });
    if (state.ram !== "all") chips.push({ label: `${state.ram}GB RAM`, clear: () => { state.ram = "all"; document.getElementById("ramFilter").value = "all"; } });
    if (state.ssd !== "all") chips.push({ label: `${Number(state.ssd) >= 1024 ? "1TB" : state.ssd + "GB"} SSD`, clear: () => { state.ssd = "all"; document.getElementById("ssdFilter").value = "all"; } });
    if (state.display !== "all") chips.push({ label: `Screen: ${state.display}`, clear: () => { state.display = "all"; document.getElementById("displayFilter").value = "all"; } });
    if (state.color !== "all") chips.push({ label: state.color, clear: () => { state.color = "all"; document.getElementById("colorFilter").value = "all"; } });
    state.gpu.forEach((v) => chips.push({ label: v, clear: () => toggleArrayFilter(state.gpu, v) }));
    state.keyboard.forEach((v) => chips.push({ label: v, clear: () => toggleArrayFilter(state.keyboard, v) }));
    state.mouse.forEach((v) => chips.push({ label: v, clear: () => toggleArrayFilter(state.mouse, v) }));
    state.panelTags.forEach((v) => chips.push({ label: v.toUpperCase(), clear: () => toggleArrayFilter(state.panelTags, v) }));
    state.bagTier.forEach((v) => chips.push({ label: `Tag: ${v}`, clear: () => toggleArrayFilter(state.bagTier, v) }));
    state.priceTier.forEach((v) => chips.push({ label: `Price: ${v}`, clear: () => toggleArrayFilter(state.priceTier, v) }));

    const countBadge = document.getElementById("activeFilterCount");
    countBadge.textContent = chips.length;
    countBadge.hidden = chips.length === 0;

    if (!chips.length) {
      bar.hidden = true;
      bar.innerHTML = "";
      return;
    }
    bar.hidden = false;
    bar.innerHTML = chips
      .map((c, idx) => `<span class="active-tag-chip">${escapeHtml(c.label)}<button type="button" data-clear-chip="${idx}" aria-label="Remove filter">&times;</button></span>`)
      .join("");
    bar.querySelectorAll("[data-clear-chip]").forEach((b) => {
      b.addEventListener("click", () => {
        chips[Number(b.dataset.clearChip)].clear();
        renderCatalog();
        if (!document.getElementById("filtersDrawer").hidden) renderFilterDrawer();
      });
    });
  }

  // Filtering & Sorting
  function getFilteredProducts() {
    const q = state.search.trim().toLowerCase();
    let list = state.products.filter((p) => {
      if (!matchesBrandFilter(p, state.activeBrand)) return false;
      if (state.activeSegment !== "All" && p.segment !== state.activeSegment) return false;
      if (state.cpu !== "all" && p.processorBrand !== state.cpu) return false;
      if (state.ram !== "all" && String(p.ramGB) !== state.ram) return false;
      if (state.ssd !== "all" && String(p.storageGB) !== state.ssd) return false;
      if (state.color !== "all" && p.colorName !== state.color) return false;

      if (state.display === "oled" && !p.isOLED) return false;
      if (state.display === "touch" && !p.isTouch) return false;
      if (state.display === "14" && !p.screenSize.startsWith("14")) return false;
      if (state.display === "15.6" && !p.screenSize.startsWith("15.6")) return false;
      if (state.display === "16" && !p.screenSize.startsWith("16")) return false;

      if (state.gpu.length && !state.gpu.includes(p.gpu)) return false;
      if (state.keyboard.length && !state.keyboard.includes(p.keyboard)) return false;
      if (state.mouse.length && !state.mouse.includes(p.mouse)) return false;

      if (state.panelTags.length) {
        const ok = state.panelTags.every((t) => {
          if (t === "oled") return p.isOLED;
          if (t === "touch") return p.isTouch;
          if (t === "antiglare") return !p.isOLED;
          if (t === "wuxga") return p.resShort === "WUXGA";
          if (t === "office") return p.hasOffice;
          if (t === "fingerprint") return p.fingerprint;
          if (t === "evo") return p.evo;
          if (t === "accessories") return p.accessories.length > 0;
          return true;
        });
        if (!ok) return false;
      }

      if (state.bagTier.length) {
        const ok = state.bagTier.every((t) => {
          if (t === "750") return p.bagExtra === 750;
          if (t === "1100") return p.bagExtra === 1100;
          if (t === "1300") return p.bagExtra === 1300;
          if (t === "super-margin") return p.totalMarginPct >= 20;
          if (t === "mega-activation") return p.activationOffer >= 15000;
          return true;
        });
        if (!ok) return false;
      }

      if (state.priceTier.length) {
        const matchesAnyTier = state.priceTier.some((t) => {
          if (t === "under-60k") return p.netNlc < 60000;
          if (t === "60k-100k") return p.netNlc >= 60000 && p.netNlc <= 100000;
          if (t === "above-100k") return p.netNlc > 100000;
          return true;
        });
        if (!matchesAnyTier) return false;
      }

      if (q) {
        const hay = `${p.segment} ${p.model} ${p.partNumber} ${p.processor} ${p.ram} ${p.storage} ${p.gpu} ${p.keyboard} ${p.mouse} ${p.displayShort} ${p.colorName} ${p.office} ${p.tags.join(" ")}`.toLowerCase();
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
      state.ssd !== "all" ||
      state.display !== "all" ||
      state.color !== "all" ||
      state.gpu.length > 0 ||
      state.keyboard.length > 0 ||
      state.mouse.length > 0 ||
      state.panelTags.length > 0 ||
      state.bagTier.length > 0 ||
      state.priceTier.length > 0 ||
      state.sort !== "segment"
    );
  }

  function resetFilters() {
    state.activeBrand = "all";
    state.activeSegment = "All";
    state.search = "";
    state.cpu = "all";
    state.ram = "all";
    state.ssd = "all";
    state.display = "all";
    state.color = "all";
    state.gpu = [];
    state.keyboard = [];
    state.mouse = [];
    state.panelTags = [];
    state.bagTier = [];
    state.priceTier = [];
    state.sort = "segment";

    document.getElementById("searchInput").value = "";
    document.getElementById("mobileSearchInput").value = "";
    document.getElementById("searchClearBtn").hidden = true;
    document.getElementById("mobileSearchClearBtn").hidden = true;
    document.getElementById("cpuFilter").value = "all";
    document.getElementById("ramFilter").value = "all";
    document.getElementById("ssdFilter").value = "all";
    document.getElementById("displayFilter").value = "all";
    document.getElementById("colorFilter").value = "all";
    document.getElementById("sortSelect").value = "segment";

    renderBrandsStrip();
    renderSegmentTabs();
    renderCatalog();
    if (!document.getElementById("filtersDrawer").hidden) renderFilterDrawer();
  }

  // Render Catalog (Grid or Table)
  function renderCatalog() {
    const list = getFilteredProducts();
    document.getElementById("resultsCount").innerHTML = `Showing <strong>${list.length}</strong> of ${state.products.length} models`;
    document.getElementById("resetFiltersBtn").hidden = !hasActiveFilters();
    renderActiveTagsBar();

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
        if (p.deviceType !== "Accessories" && p.accessories.length) {
          badges.push(`<span class="micro-badge micro-badge--amber">+${escapeHtml(p.accessories[0].split(" ")[0])}</span>`);
        }

        return `
          <article class="product-card" data-id="${escapeHtml(p.id)}">
            <div class="card-body">
              <div class="card-top-badges">
                <div class="badges-left">
                  ${
                    isDesktopNoColor(p) || (p.deviceType === "Accessories" && /^cool\s*silver$/i.test(p.colorName || ""))
                      ? ""
                      : `<span class="color-chip-inline">
                    <span class="color-dot" style="background:${escapeHtml(p.colorHex)}"></span>
                    ${escapeHtml(p.colorName.toUpperCase())}
                  </span>`
                  }
                  ${badges.join("")}
                </div>
                <div style="display:flex;align-items:center;gap:6px">
                  ${p.deviceType === "Accessories" ? "" : `<span class="discount-ribbon dealer-only">${p.totalMarginPct}% OFF</span>`}
                  <button type="button" class="compare-check-inline ${isCompared ? "is-selected" : ""}" data-toggle-compare="${escapeHtml(p.id)}" title="${isCompared ? "Remove from compare" : "Add to compare"}" aria-label="Compare ${escapeHtml(p.model)}">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  </button>
                </div>
              </div>

              <div class="card-top-meta">
                <div>
                  <span class="card-segment">${escapeHtml(/^asus\b/i.test(p.segment || "") ? p.segment : `ASUS ${p.segment}`)}</span>
                  ${p.deviceType === "Accessories" ? `<div class="acc-short-code" style="font-size:13.5px;font-weight:800;color:var(--ink);margin-top:3px;line-height:1.25;">${escapeHtml(p.model)}</div>` : ""}
                </div>
                <button type="button" class="card-pn" data-copy-pn="${escapeHtml(p.partNumber)}" title="Click to copy part number">${escapeHtml(p.partNumber)}</button>
              </div>
              ${
                p.deviceType === "Accessories" && p.image
                  ? `<div class="acc-thumb-wrap" data-open-detail="${escapeHtml(p.id)}"><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.model)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.style.display='none'" /></div>`
                  : ""
              }
              ${p.deviceType === "Accessories" ? "" : `<h3 class="card-title" data-open-detail="${escapeHtml(p.id)}">${escapeHtml(getOfficialDisplayTitle(p))}</h3>`}
              ${renderFeatureSymbols(p)}

              <div class="dealer-short-block" data-open-detail="${escapeHtml(p.id)}" title="Tap for full official specs">
                ${specLines[0] && specLines[0] !== "-" ? `<span class="dealer-short-line">${escapeHtml(specLines[0])}</span>` : ""}
                ${specLines[1] && specLines[1] !== "-" ? `<span class="dealer-short-line">${escapeHtml(specLines[1])}</span>` : ""}
                ${specLines[2] && specLines[2] !== "-" ? `<span class="dealer-short-line dealer-short-color">${escapeHtml(specLines[2])}</span>` : ""}
              </div>

              <div class="price-box">
                <div class="dealer-price-lines dealer-only">
                  ${
                    p.deviceType === "Accessories"
                      ? `
                  <div class="dp-line">
                    <span class="dp-line__lbl">BAU SRP :</span>
                    <span class="dp-line__val">${fmtPlain(p.srp)}/-</span>
                  </div>
                  <div class="dp-line dp-line--nlc">
                    <span class="dp-line__lbl">T3 DBP :</span>
                    <span class="dp-line__val">${fmtPlain(p.t3BillingPrice || p.netNlc)}/-</span>
                  </div>`
                      : `
                  <div class="dp-line">
                    <span class="dp-line__lbl">BILLING PRICE :</span>
                    <span class="dp-line__val">${fmtPlain(billingWithBag)}/- ${renderBagIconPill(p, true)}</span>
                  </div>
                  <div class="dp-line dp-line--act">
                    <span>ACTIVATION OFFER</span>
                    <span>${fmtPlain(p.activationOffer)}/- All</span>
                  </div>
                  <div class="dp-line dp-line--nlc">
                    <span class="dp-line__lbl">NET NLC :</span>
                    <span class="dp-line__val">${fmtPlain(p.netNlc)}/- ${renderBagIconPill(p, false)}</span>
                  </div>`
                  }
                  <div class="dp-margin-tag">
                    <span>MRP: <span class="mono" style="text-decoration:line-through;color:var(--ink-3)">${fmtPlain(p.mrp || p.srp)}/-</span></span>
                    <span class="mono">Retail SRP: ${fmtPlain(p.srp)}/-</span>
                  </div>
                  <div class="dp-valid">Activation Valid : <strong>${escapeHtml(p.schemeDates)}</strong></div>
                </div>

                <div class="customer-only" style="width:100%">
                  <div class="price-row-main">
                    <span class="price-srp-label" style="font-size:11px">Retail SRP</span>
                    <span class="price-srp">${fmtINR(p.srp)}</span>
                  </div>
                  ${p.mrp && p.mrp > p.srp ? `<div style="font-size:10px;color:var(--ink-3);text-align:right;margin-top:2px">MRP: <span style="text-decoration:line-through">${fmtINR(p.mrp)}</span></div>` : ""}
                </div>
              </div>

              ${renderCardWarrantyPill(p)}

              <div class="card-actions-split">
                <button type="button" class="btn ${qtyInBag > 0 ? "btn-in-bag" : "btn-primary"}" data-add-bag="${escapeHtml(p.id)}">
                  ${qtyInBag > 0 ? `✓ In Order (${qtyInBag})` : "+ Punch Order"}
                </button>
                <button type="button" class="btn btn-secondary" data-open-detail="${escapeHtml(p.id)}">Specs</button>
              </div>
              <div class="card-quick-contact">
                <a class="qc-btn qc-btn--call" href="${escapeHtml(getCallHref())}" title="Call RHUJU Infotech">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                  <span>Call</span>
                </a>
                <a class="qc-btn qc-btn--wa" href="${escapeHtml(buildWhatsAppDirectHref(p))}" target="_blank" rel="noopener noreferrer" title="Message RHUJU Infotech on WhatsApp">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm0 18.15h-.01c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.188 8.188 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.183 8.183 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.21 8.23zm4.52-6.17c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.39-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.17-.48-.29z"/></svg>
                  <span>WhatsApp</span>
                </a>
                <a class="qc-btn qc-btn--icon" href="${escapeHtml(buildWhatsAppShareHref(buildDealerFormatText(p, state.customerMode)))}" target="_blank" rel="noopener noreferrer" title="Share product on WhatsApp" aria-label="Share ${escapeHtml(p.model)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>
                </a>
                <button type="button" class="qc-btn qc-btn--icon" data-copy-wa="${escapeHtml(p.id)}" title="Copy Format" aria-label="Copy format for ${escapeHtml(p.model)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
                </button>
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
            <td class="col-num dealer-only"><span class="num-nlc">${fmtPlain(p.netNlc)}/-</span> ${renderBagIconPill(p, true)}</td>
            <td class="col-num dealer-only">
              <span class="num-margin">${fmtINR(p.totalMargin)}<small>${p.totalMarginPct}%</small></span>
            </td>
            <td class="col-act">
              <div style="display:flex;gap:5px;justify-content:flex-end">
                <a class="btn btn-sm btn-secondary" href="${escapeHtml(getCallHref())}" title="Call RHUJU Infotech">Call</a>
                <a class="btn btn-sm btn-green" href="${escapeHtml(buildWhatsAppDirectHref(p))}" target="_blank" rel="noopener noreferrer" title="WhatsApp RHUJU Infotech">WA</a>
                <a class="btn btn-sm btn-secondary" href="${escapeHtml(buildWhatsAppShareHref(buildDealerFormatText(p, state.customerMode)))}" target="_blank" rel="noopener noreferrer" title="Share on WhatsApp">Share</a>
                <button type="button" class="btn btn-sm ${qtyInBag > 0 ? "btn-in-bag" : "btn-primary"}" data-add-bag="${escapeHtml(p.id)}">
                  ${qtyInBag > 0 ? `✓ (${qtyInBag})` : "+ Order"}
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

    const shareMsg = buildDealerFormatText(p, state.customerMode);
    const billingWithBag = getBillingWithBag(p);

    const warrantyRow = p.deviceType === "Accessories" ? null : getWarrantyExtendForProduct(p);
    const body = document.getElementById("detailModalBody");
    body.innerHTML = `
      <div class="detail-grid detail-grid--single">
        <div class="detail-info">
          <div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:8px;">
              ${
                isDesktopNoColor(p)
                  ? ""
                  : `<span class="color-chip-inline">
                <span class="color-dot" style="background:${escapeHtml(p.colorHex)}"></span>
                ${escapeHtml(p.colorName)}
              </span>`
              }
              ${p.tags.map((t) => `<span class="micro-badge micro-badge--blue">${escapeHtml(t)}</span>`).join("")}
            </div>
            <span class="card-segment">${escapeHtml(getOfficialSeriesName(p) || p.segment)}</span>
            <h2 class="detail-title" id="detailModalTitle">${escapeHtml(getOfficialDisplayTitle(p))}</h2>
            ${
              p.deviceType === "Accessories" && p.image
                ? `<div class="detail-acc-thumb"><img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.model)}" referrerpolicy="no-referrer" onerror="this.parentElement.style.display='none'" /></div>`
                : ""
            }
            ${renderFeatureSymbols(p)}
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
            ${p.mrp > 0 ? `
            <div class="wf-row">
              <span>SRP</span>
              <strong style="color:var(--ink-3);text-decoration:line-through;">${fmtINR(p.mrp)}</strong>
            </div>` : ""}
            <div class="wf-row">
              <span>${p.deviceType === "Accessories" ? "BAU Supported Retail SRP" : "Supported Retail SRP"}</span>
              <strong>${fmtINR(p.srp)}</strong>
            </div>
            <div class="dealer-only" style="display:flex;flex-direction:column;gap:7px">
              ${
                p.deviceType === "Accessories"
                  ? `
              <div class="wf-row">
                <span>T3 DBP (GST Included)</span>
                <strong>${fmtPlain(p.t3BillingPrice || p.netNlc)}/-</strong>
              </div>`
                  : `
              ${
                Number(p.bagExtra) > 0 && !isAioProduct(p) && !isDesktopNoColor(p)
                  ? `<div class="wf-row wf-row--muted">
                <span>Base Billing (${fmtPlain(p.billingBase != null ? p.billingBase : p.billingPrice)}/-) + ${escapeHtml(getBagLabel(p))}</span>
                <span>= ${fmtPlain(billingWithBag)}/-</span>
              </div>`
                  : ""
              }
              <div class="wf-row">
                <span>BILLING PRICE</span>
                <strong style="display:inline-flex;align-items:center;gap:6px">${fmtPlain(billingWithBag)}/- ${renderBagIconPill(p, true)}</strong>
              </div>
              <div class="wf-row wf-row--green">
                <span>ACTIVATION SUPPORT OFFER</span>
                <strong>−${fmtPlain(p.activationOffer)}/-</strong>
              </div>
              <div class="wf-divider"></div>
              <div class="wf-total">
                <span class="wf-total__label">NET NLC</span>
                <span class="wf-total__val" style="display:inline-flex;align-items:center;gap:7px">${fmtPlain(p.netNlc)}/- ${renderBagIconPill(p, false)}</span>
              </div>
              <div class="wf-margin-banner">
                <span>Activation Valid Timeline</span>
                <span class="mono">${escapeHtml(p.schemeDates)}</span>
              </div>`
              }
            </div>
          </div>

          ${
            p.deviceType === "Accessories"
              ? `<div class="spec-table-grid">
                  <div class="spec-item"><span class="spec-item__k">Category</span><span class="spec-item__v">${escapeHtml(p.segment)}</span></div>
                  <div class="spec-item"><span class="spec-item__k">Product Line</span><span class="spec-item__v">${escapeHtml(p.chassis || p.ram)}</span></div>
                  <div class="spec-item"><span class="spec-item__k">Color</span><span class="spec-item__v">${escapeHtml(p.colorName)}</span></div>
                  <div class="spec-item"><span class="spec-item__k">Status / Type</span><span class="spec-item__v">${escapeHtml(p.storage || "Official ASUS")}</span></div>
                  <div class="spec-item" style="grid-column:span 2"><span class="spec-item__k">Official Specification</span><span class="spec-item__v">${escapeHtml(p.rawSpec || p.model)}</span></div>
                </div>`
              : `<div class="spec-table-grid">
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
          </div>`
          }

          <div class="detail-actions">
            <button type="button" class="btn btn-primary" id="detailAddBagBtn">
              ${qtyInBag > 0 ? `✓ Add More (${qtyInBag} in Order)` : "+ Punch Order"}
            </button>
            <a class="btn btn-green" target="_blank" rel="noopener noreferrer" href="${escapeHtml(buildWhatsAppDirectHref(p))}">
              WhatsApp RHUJU ↗
            </a>
            <a class="btn btn-secondary" href="${escapeHtml(getCallHref())}">
              Call 90161 73099
            </a>
            <a class="btn btn-secondary" target="_blank" rel="noopener noreferrer" href="${escapeHtml(buildWhatsAppShareHref(shareMsg))}">
              Share on WhatsApp ↗
            </a>
          </div>
          ${buildMarketingPosterHtml(p)}
          ${
            p.deviceType === "Accessories"
              ? `<div class="warranty-detail-card">
                  <div class="warranty-detail-card__head">
                    <span>🚚 <strong>ASUS Free Doorstep Replacement (Pick-Up &amp; Return)</strong></span>
                    <a class="warranty-link-btn" href="https://www.asus.com/in/content/accessories-doorstep-replacement/" target="_blank" rel="noopener noreferrer">Official Page ↗</a>
                  </div>
                  <div class="warranty-detail-card__grid">
                    <span><strong>Warranty:</strong> ${escapeHtml(p.processor || "ASUS Official Warranty")}</span>
                    <span><strong>Toll-Free:</strong> <a href="tel:18002090365" style="color:inherit;font-weight:800;">📞 1800-209-0365</a></span>
                    <span style="grid-column:1 / -1;"><strong>Support Timeline:</strong> Monday – Saturday, 9:00 AM – 6:00 PM (Excl. Sundays &amp; Holidays)</span>
                  </div>
                  <div class="warranty-detail-card__sub">
                    <strong>How It Works:</strong> 1. Call 1800-209-0365 &amp; verify warranty → 2. Free Doorstep Pick-Up → 3. ASUS Service &amp; QC (Repair/Replace) → 4. Free Doorstep Return (Eligible: Mice, Keyboards, Adapters, Docks, Dongles &amp; Backpacks).
                  </div>
                </div>`
              : warrantyRow
              ? `<div class="warranty-detail-card">
                  <div class="warranty-detail-card__head">
                    <span>🛡️ <strong>ASUS Warranty Extension Offer</strong> (${escapeHtml(warrantyRow.segment)} • ${WARRANTY_EXTEND_DURATION})</span>
                    <button type="button" class="warranty-link-btn" id="detailWarrantyTcBtn">Full Table &amp; T&amp;C →</button>
                  </div>
                  <div class="warranty-detail-card__grid">
                    ${warrantyRow.wep1 !== "-" ? `<span>1 Yr WEP: <strong>₹${escapeHtml(warrantyRow.wep1)}</strong></span>` : ""}
                    ${warrantyRow.wep1Ladp2 !== "-" ? `<span>1 Yr WEP + 2 Yr LADP: <strong>₹${escapeHtml(warrantyRow.wep1Ladp2)}</strong></span>` : ""}
                    ${warrantyRow.wep2 !== "-" ? `<span>2 Yrs WEP: <strong>₹${escapeHtml(warrantyRow.wep2)}</strong></span>` : ""}
                    ${warrantyRow.wep2Ladp3 !== "-" ? `<span>2 Yrs WEP + 3 Yr LADP: <strong>₹${escapeHtml(warrantyRow.wep2Ladp3)}</strong></span>` : ""}
                  </div>
                  <div class="warranty-detail-card__sub">Pay just ₹100 more on Extended Warranty to get Accidental Damage Protection (LADP) • T&amp;C Apply</div>
                </div>`
              : ""
          }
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

    document.getElementById("detailDownloadPosterBtn")?.addEventListener("click", () => {
      downloadMarketingPosterPng(p, false);
    });
    document.getElementById("detailSharePosterBtn")?.addEventListener("click", () => {
      downloadMarketingPosterPng(p, true);
    });

    document.getElementById("detailWarrantyTcBtn")?.addEventListener("click", () => {
      closeModal("detailModal");
      openLegalModal("warranty");
    });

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
      ["RAM", (p) => p.ramConfig ? `${escapeHtml(p.ram)} (${escapeHtml(p.ramConfig)})` : escapeHtml(p.ram)],
      ["Storage", (p) => escapeHtml(p.storage)],
      ["Display", (p) => {
        const sub = [p.brightness, p.colorGamut].filter((v) => v && v !== "-").map(escapeHtml).join(" • ");
        return `${escapeHtml(formatDisplayShort(p))}${sub ? `<br><small style="color:var(--ink-3)">${sub}</small>` : ""}`;
      }],
      ["Color", (p) => isDesktopNoColor(p) ? "—" : `<span class="color-dot" style="display:inline-block;vertical-align:middle;margin-right:5px;background:${escapeHtml(p.colorHex)}"></span>${escapeHtml(p.colorName)}`],
      ["Office Bundle", (p) => escapeHtml(p.office)],
      ["Features", (p) => [p.backlitKB ? "Backlit KB" : null, p.fingerprint ? "Fingerprint" : null, p.evo ? "Intel Evo" : null, ...p.accessories].filter(Boolean).join(" • ") || "Standard"],
      ["SRP", (p) => `<strong class="mono">${fmtINR(p.srp)}</strong>`],
      ["Billing (GST)", (p) => `<span class="mono">${fmtINR(p.billingBase != null ? p.billingBase : p.billingPrice)}</span>`, true],
      ["Bag Extra", (p) => `<span class="mono">+${fmtINR(p.bagExtra)}</span>`, true],
      ["Activation Offer", (p) => `<span class="mono" style="color:var(--green-ink);font-weight:700">−${fmtINR(p.activationOffer)}</span>${p.activationOffer === bestAct && items.length > 1 ? `<span class="compare-best">Best</span>` : ""}`, true],
      ["Net NLC (GST)", (p) => `<strong class="mono" style="font-size:15px">${fmtINR(p.netNlc)}</strong>${p.netNlc === lowestNlc && items.length > 1 ? `<span class="compare-best">Lowest</span>` : ""}`, true],
      ["Activation Valid", (p) => escapeHtml(p.schemeDates), true]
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
                  <strong style="font-size:14px">${escapeHtml(getOfficialDisplayTitle(p))}</strong>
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
    const entries = getBagEntries();
    const totalQty = entries.reduce((sum, e) => sum + e.qty, 0);
    document.getElementById("bagCountBadge").textContent = totalQty;
    const mDot = document.getElementById("mnavBagCount");
    mDot.textContent = totalQty;
    mDot.hidden = totalQty === 0;
    const floatBar = document.getElementById("mobileFloatingPoBar");
    const floatTxt = document.getElementById("mobileFloatingPoText");
    if (floatBar && floatTxt) {
      if (totalQty === 0) {
        floatBar.hidden = true;
      } else {
        const totalVal = entries.reduce((sum, e) => {
          const unit = state.customerMode ? (e.product.srp || 0) : (e.product.netNlc || 0);
          return sum + unit * e.qty;
        }, 0);
        floatTxt.textContent = `🛒 ${totalQty} ${totalQty === 1 ? "Unit" : "Units"} • ₹${fmtPlain(totalVal)} (GST Incl.)`;
        floatBar.hidden = false;
      }
    }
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
      body.innerHTML = `<div class="bag-empty"><h3>No items in Order List</h3><p>Tap <strong>+ Punch Order</strong> on any laptop, desktop, or accessory to punch your B2B order directly to RHUJU Infotech.</p></div>`;
      footer.innerHTML = `<button type="button" class="btn btn-secondary" data-close="bagDrawer">Continue Browsing</button>`;
      footer.querySelector("[data-close]").addEventListener("click", () => closeModal("bagDrawer"));
      return;
    }

    let tSrp = 0, tBill = 0, tBag = 0, tAct = 0, tNlc = 0, tQty = 0;
    body.innerHTML = entries
      .map(({ product: p, qty }) => {
        tQty += qty;
        tSrp += p.srp * qty;
        tBill += (p.billingBase != null ? p.billingBase : p.billingPrice) * qty;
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

    const savedDealer = loadJson("rhujhu_dealer_profile", {
      firm: "",
      city: "",
      phone: "",
      gstin: "",
      branch: "Varachha Head Office (Surat)"
    });
    const quoteMsg = buildQuoteText(entries);
    const buildPoMessage = () => {
      const firm = (document.getElementById("poFirmInput")?.value || savedDealer.firm || "Dealer").trim();
      const city = (document.getElementById("poCityInput")?.value || savedDealer.city || "").trim();
      const phone = (document.getElementById("poPhoneInput")?.value || savedDealer.phone || "").trim();
      const gstin = (document.getElementById("poGstinInput")?.value || savedDealer.gstin || "").trim();
      const branch = document.getElementById("poBranchSelect")?.value || savedDealer.branch || "Varachha Head Office (Surat)";
      saveJson("rhujhu_dealer_profile", { firm, city, phone, gstin, branch });
      const header = [
        `*${CFG.companyName} — DIRECT DEALER PURCHASE ORDER*`,
        `Firm/Dealer: ${firm}${city ? ` (${city})` : ""}`,
        phone ? `Mobile: ${phone}` : null,
        gstin ? `GSTIN: ${gstin}` : null,
        `Dispatch Preference: ${branch}`,
        "────────────────────"
      ].filter(Boolean).join("\n");
      return `${header}\n\n${quoteMsg}`;
    };

    footer.innerHTML = `
      <div class="po-form-grid">
        <input type="text" id="poFirmInput" class="po-input" placeholder="Dealer / Firm Name *" value="${escapeHtml(savedDealer.firm)}" />
        <input type="text" id="poCityInput" class="po-input" placeholder="City / State *" value="${escapeHtml(savedDealer.city)}" />
        <input type="tel" id="poPhoneInput" class="po-input" placeholder="Dealer Mobile *" value="${escapeHtml(savedDealer.phone)}" />
        <input type="text" id="poGstinInput" class="po-input" placeholder="GSTIN (Optional)" value="${escapeHtml(savedDealer.gstin)}" />
        <select id="poBranchSelect" class="po-input po-input--full">
          <option value="Varachha Head Office (Surat)" ${savedDealer.branch === "Varachha Head Office (Surat)" ? "selected" : ""}>Dispatch: Varachha HO (Surat)</option>
          <option value="Nanpura Branch (Surat)" ${savedDealer.branch === "Nanpura Branch (Surat)" ? "selected" : ""}>Dispatch: Nanpura Branch (Surat)</option>
          <option value="Pan-India Courier / Transport" ${savedDealer.branch === "Pan-India Courier / Transport" ? "selected" : ""}>Dispatch: Pan-India Transport / Courier</option>
        </select>
      </div>
      <div class="bag-totals">
        <div class="bag-totals__row"><span>Total Units</span><strong>${tQty}</strong></div>
        <div class="bag-totals__row"><span>Total Retail SRP</span><strong>${fmtINR(tSrp)}</strong></div>
        <div class="bag-totals__row dealer-only"><span>Billing (GST Incl.)</span><strong>${fmtINR(tBill)}</strong></div>
        <div class="bag-totals__row dealer-only"><span>Bag Extra</span><strong>+${fmtINR(tBag)}</strong></div>
        <div class="bag-totals__row bag-totals__row--green dealer-only"><span>Activation Support</span><strong>−${fmtINR(tAct)}</strong></div>
        <div class="bag-totals__row bag-totals__row--grand dealer-only"><span>Net Payable NLC</span><strong>${fmtINR(tNlc)}</strong></div>
      </div>
      <div class="bag-footer-actions">
        <button type="button" class="btn btn-green" id="punchOrderWaBtn">Punch Order (WhatsApp)</button>
        <button type="button" class="btn btn-primary" id="punchOrderEmailBtn">Email PO (Gmail)</button>
        <button type="button" class="btn btn-secondary" id="punchOrderMailtoBtn">Mail App</button>
        <button type="button" class="btn btn-secondary" id="copyQuoteBtn">Copy PO</button>
        <button type="button" class="btn btn-secondary" id="clearBagBtn" style="grid-column: 1 / -1;">Clear Order</button>
      </div>
    `;

    document.getElementById("punchOrderWaBtn").addEventListener("click", () => {
      const firm = (document.getElementById("poFirmInput")?.value || "").trim();
      if (!firm) {
        toast("Please enter your Dealer / Firm Name first");
        document.getElementById("poFirmInput")?.focus();
        return;
      }
      const poText = buildPoMessage();
      window.open(`https://wa.me/${CFG.whatsappNumber || "919016173099"}?text=${encodeURIComponent(poText)}`, "_blank", "noopener,noreferrer");
      toast("Opening WhatsApp to punch your PO!");
    });
    document.getElementById("punchOrderEmailBtn").addEventListener("click", () => {
      const firm = (document.getElementById("poFirmInput")?.value || "").trim();
      if (!firm) {
        toast("Please enter your Dealer / Firm Name first");
        document.getElementById("poFirmInput")?.focus();
        return;
      }
      const poText = buildPoMessage();
      const to = CFG.supportEmail || "Rhuju.jitendrapatil@gmail.com";
      const cc = CFG.secondaryEmail || "rhujuinfotech@gmail.com";
      const subj = `Dealer PO: ${firm} (${tQty} Units) - ${CFG.companyName}`;
      const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&cc=${encodeURIComponent(cc)}&su=${encodeURIComponent(subj)}&body=${encodeURIComponent(poText)}`;
      navigator.clipboard?.writeText(poText).catch(() => {});
      window.open(gmailUrl, "_blank", "noopener,noreferrer");
      toast("Gmail Compose opened & PO copied!");
    });
    document.getElementById("punchOrderMailtoBtn").addEventListener("click", () => {
      const firm = (document.getElementById("poFirmInput")?.value || "").trim();
      if (!firm) {
        toast("Please enter your Dealer / Firm Name first");
        document.getElementById("poFirmInput")?.focus();
        return;
      }
      const poText = buildPoMessage();
      const to = CFG.supportEmail || "Rhuju.jitendrapatil@gmail.com";
      const cc = CFG.secondaryEmail || "rhujuinfotech@gmail.com";
      const subj = `Dealer PO: ${firm} (${tQty} Units) - ${CFG.companyName}`;
      window.location.href = `mailto:${to}?cc=${encodeURIComponent(cc)}&subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(poText)}`;
      toast("Opening Default Mail App!");
    });
    document.getElementById("copyQuoteBtn").addEventListener("click", () => copyText(buildPoMessage(), "Dealer PO copied!"));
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
    a.download = `RHUJU-Infotech-ASUS-PriceList-${new Date().toISOString().slice(0, 10)}.csv`;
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
      populateQuickFilterOptions();
      renderBrandsStrip();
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

  // Warranty Extension Offer is always valid for the full calendar month
  const WARRANTY_EXTEND_DURATION = "1st Jan – 31st Jan 2027";
  const WARRANTY_EXTEND_TABLE = [
    { segment: "AIO", wep1: "-", wep1Ladp2: "-", wep2: "1,349", wep2Ladp3: "-" },
    { segment: "DT/GDT", wep1: "-", wep1Ladp2: "-", wep2: "1,499", wep2Ladp3: "-" },
    { segment: "Vivobook Go", wep1: "99", wep1Ladp2: "199", wep2: "999", wep2Ladp3: "1,099" },
    { segment: "Vivobook", wep1: "99", wep1Ladp2: "199", wep2: "999", wep2Ladp3: "1,099" },
    { segment: "Vivobook S", wep1: "799", wep1Ladp2: "899", wep2: "1,699", wep2Ladp3: "1,799" },
    { segment: "Creator", wep1: "799", wep1Ladp2: "899", wep2: "1,699", wep2Ladp3: "1,799" },
    { segment: "Zenbook", wep1: "799", wep1Ladp2: "899", wep2: "1,699", wep2Ladp3: "1,799" },
    { segment: "Pro Art", wep1: "799", wep1Ladp2: "899", wep2: "1,699", wep2Ladp3: "1,799" },
    { segment: "ASUS Gaming", wep1: "799", wep1Ladp2: "899", wep2: "1,699", wep2Ladp3: "1,799" },
    { segment: "TUF", wep1: "3,049", wep1Ladp2: "3,149", wep2: "4,499", wep2Ladp3: "4,599" },
    { segment: "ROG", wep1: "3,049", wep1Ladp2: "3,149", wep2: "5,899", wep2Ladp3: "5,999" },
    { segment: "ROG Ally", wep1: "1,999", wep1Ladp2: "-", wep2: "-", wep2Ladp3: "-" },
    { segment: "Chromebook", wep1: "-", wep1Ladp2: "-", wep2: "1,999", wep2Ladp3: "-" },
    { segment: "ASUS Pad", wep1: "999", wep1Ladp2: "1,099", wep2: "2,299", wep2Ladp3: "2,399" }
  ];

  const WARRANTY_EXTEND_TC = [
    "Registration limited to a single unit; not valid on bulk purchases.",
    "Only individual customers’ registrations are approved; others are rejected.",
    "One email ID & contact number can register only twice a year.",
    "Product must be activated within 15 days of purchase (demo units excepted).",
    "WEP/LADP is not applicable on refurbished laptops or laptops purchased from ASUS Select store.",
    "Offers apply on specific models only, for consumer notebooks (not commercial models).",
    "Customer must register within 15 calendar days of purchase.",
    "WEP invoice is issued 25 days after the offer is fulfilled.",
    "ASUS may verify any sale, reject/discontinue benefits on breach, and modify terms without notice."
  ];

  function getWarrantyExtendForProduct(p) {
    const seg = String(p.segment || "").toLowerCase();
    const model = String(p.model || "").toLowerCase();
    const cat = String(p.category || "").toLowerCase();
    if (cat.includes("aio") || cat.includes("all-in-one") || seg.includes("aio") || model.startsWith("v440") || model.startsWith("v470") || model.startsWith("vm240") || model.startsWith("vm441")) return WARRANTY_EXTEND_TABLE[0];
    if (cat.includes("desktop") || seg.includes("desktop") || model.startsWith("t500") || model.startsWith("v501") || model.startsWith("vm501") || model.startsWith("t3201")) return WARRANTY_EXTEND_TABLE[1];
    if (seg.includes("pad") || seg.includes("tab") || cat.includes("tab") || model.startsWith("ht")) return WARRANTY_EXTEND_TABLE[13];
    if (seg.includes("chrome") || model.startsWith("cx")) return WARRANTY_EXTEND_TABLE[12];
    if (seg.includes("ally") || model.startsWith("rc")) return WARRANTY_EXTEND_TABLE[11];
    if (seg.includes("rog") || model.startsWith("g6") || model.startsWith("g8") || model.startsWith("ga") || model.startsWith("gu")) return WARRANTY_EXTEND_TABLE[10];
    if (seg.includes("tuf") || model.startsWith("fa") || model.startsWith("fx")) return WARRANTY_EXTEND_TABLE[9];
    if (seg.includes("proart") || seg.includes("pro art")) return WARRANTY_EXTEND_TABLE[7];
    if (seg.includes("zenbook") || model.startsWith("ux") || model.startsWith("um5606") || model.startsWith("un5401")) return WARRANTY_EXTEND_TABLE[6];
    if (seg.includes("creator")) return WARRANTY_EXTEND_TABLE[5];
    if (seg.includes("v16") || seg.includes("gaming") || model.startsWith("v3607")) return WARRANTY_EXTEND_TABLE[8];
    if (seg.includes("vivobook s") || seg.includes("flip") || model.startsWith("s3") || model.startsWith("s5") || model.startsWith("m3607") || model.startsWith("tp")) return WARRANTY_EXTEND_TABLE[4];
    if (model.startsWith("e1404") || model.startsWith("e1504") || seg.includes("go")) return WARRANTY_EXTEND_TABLE[2];
    if (seg.includes("vivobook")) return WARRANTY_EXTEND_TABLE[3];
    return WARRANTY_EXTEND_TABLE[3];
  }

  function renderCardWarrantyPill(p) {
    if (p.deviceType === "Accessories") {
      const wText = String(p.processor || "Official Warranty").replace(/^Warranty:\s*/i, "");
      return `<button type="button" class="card-warranty-pill" data-open-detail="${escapeHtml(p.id)}" title="ASUS Free Doorstep Replacement (PUR) • Call 1800-209-0365 (Mon–Sat, 9 AM–6 PM)">
        <span class="card-warranty-pill__seg">🚚 Doorstep PUR • ${escapeHtml(wText)}</span>
        <span class="card-warranty-pill__rates">📞 1800-209-0365</span>
      </button>`;
    }
    const w = getWarrantyExtendForProduct(p);
    if (!w) return "";
    const parts = [];
    if (w.wep1 !== "-") parts.push(`1Yr: ₹${w.wep1}`);
    if (w.wep1Ladp2 !== "-") parts.push(`+LADP: ₹${w.wep1Ladp2}`);
    if (w.wep2 !== "-") parts.push(`2Yr: ₹${w.wep2}`);
    return `<button type="button" class="card-warranty-pill dealer-only" data-open-warranty="1" title="View full ASUS Warranty Extension slab &amp; T&amp;C">
      <span class="card-warranty-pill__seg">🛡️ ${escapeHtml(w.segment)}</span>
      <span class="card-warranty-pill__rates">${escapeHtml(parts.join(" • "))}</span>
    </button>`;
  }

  function getProductPosterImage(p) {
    if (p.image) return p.image;
    const seg = String(p.segment || "").toLowerCase();
    const model = String(p.model || "").toLowerCase();
    const color = String(p.colorName || "").toLowerCase();
    const cat = String(p.category || "").toLowerCase();
    if (cat.includes("aio") || seg.includes("aio")) return "images/asus-aio.jpg";
    if (p.deviceType === "Desktop") return "images/asus-desktop.jpg";
    if (seg.includes("tuf") || model.startsWith("fa") || model.startsWith("fx")) return "images/tuf-gaming.jpg";
    if (seg.includes("v16") || model.startsWith("v3607")) return "images/asus-v16.jpg";
    if (seg.includes("rog") || seg.includes("strix") || seg.includes("zephyrus")) return "images/rog-strix.jpg";
    if (seg.includes("zenbook")) return "images/zenbook-14-foggy-silver.jpg";
    if (seg.includes("flip")) return "images/vivobook-flip-stylus.jpg";
    if (seg.includes("vivobook s")) {
      return color.includes("black") || color.includes("gray") || color.includes("grey")
        ? "images/vivobook-s-matte-gray.jpg"
        : "images/vivobook-s-cool-silver.jpg";
    }
    if (model.startsWith("e1404") || model.startsWith("e1504") || seg.includes("go")) {
      if (color.includes("green")) return "images/vivobook-go-grey-green.jpg";
      if (color.includes("black")) return "images/vivobook-go-mixed-black.jpg";
      return "images/vivobook-go-cool-silver.jpg";
    }
    if (p.screenSize && p.screenSize.startsWith("16")) {
      return color.includes("blue") ? "images/vivobook-16-quiet-blue.jpg" : "images/vivobook-16-cool-silver.jpg";
    }
    if (color.includes("terra")) return "images/vivobook-15-terracotta.jpg";
    if (color.includes("blue")) return "images/vivobook-15-quiet-blue.jpg";
    return "images/vivobook-15-cool-silver.jpg";
  }

  function getPosterThemeClass(p) {
    const seg = String(p.segment || "").toLowerCase();
    const model = String(p.model || "").toLowerCase();
    if (seg.includes("tuf") || model.startsWith("fa") || model.startsWith("fx")) return "ugc-poster--tuf";
    if (seg.includes("v16") || model.startsWith("v3607") || seg.includes("rog")) return "ugc-poster--gaming";
    return "ugc-poster--consumer";
  }

  const DEDICATED_GEMINI_POSTERS = {
    "X1504VAP-BQ1321WS": "images/poster-X1504VAP-BQ1321WS.jpg",
    "FA506NCG-HN443WS": "images/poster-FA506NCG-HN443WS.jpg",
    "V440VAB-KBC3005WS": "images/poster-V440VAB-KBC3005WS.jpg",
    "V501MV-03100U029W": "images/poster-V501MV-03100U029W.jpg",
    "E1404FA-EB1236WS": "images/poster-E1404FA-EB1236WS.jpg",
    "X1607AA-MB037WS": "images/poster-X1607AA-MB037WS.jpg",
    "V3607VJ-TK227WS": "images/poster-V3607VJ-TK227WS.jpg",
    "V470VAB-KWC3003WS": "images/poster-V470VAB-KWC3003WS.jpg",
    "E1404FA-EB1414WS": "images/poster-E1404FA-EB1414WS.jpg",
    "E1504FA-BQ2111WS": "images/poster-E1504FA-BQ2111WS.jpg",
    "M1605NAQ-IN2541WS": "images/poster-M1605NAQ-IN2541WS.jpg",
    "S3407AA-SF058WS": "images/poster-S3407AA-SF058WS.jpg",
    "S3607AA-SH086WS": "images/poster-S3607AA-SH086WS.jpg",
    "M1407KA-LY132WS": "images/poster-M1407KA-LY132WS.jpg",
    "E1504FA-BQ2113WS": "images/poster-E1504FA-BQ2113WS.jpg",
    "E1504FA-BQ2117WS": "images/poster-E1504FA-BQ2117WS.jpg",
    "E1504FA-BQ5489WS": "images/poster-E1504FA-BQ5489WS.jpg"
  };

  function getDedicatedPosterUrl(p) {
    const k = String(p.model || "").toUpperCase().trim();
    return DEDICATED_GEMINI_POSTERS[k] || "";
  }

  function buildMarketingPosterHtml(p) {
    const dedicatedUrl = getDedicatedPosterUrl(p);
    const themeCls = getPosterThemeClass(p);
    const imgSrc = getProductPosterImage(p);
    const isGaming = themeCls !== "ugc-poster--consumer";
    const isAcc = p.deviceType === "Accessories";
    const seriesTitle = isAcc ? `ASUS ${p.segment || "Accessory"}` : (getOfficialSeriesName(p) || `ASUS ${p.segment}`);
    if (dedicatedUrl) {
      return `
        <div class="ugc-poster-section">
          <div class="ugc-poster-toolbar">
            <span class="ugc-poster-toolbar__title">✨ Gemini 800×1067 Spec Poster (${escapeHtml(p.model)})</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="btn btn-sm btn-green" id="detailSharePosterBtn">Share JPG</button>
              <button type="button" class="btn btn-sm btn-primary" id="detailDownloadPosterBtn">⬇ Download JPG</button>
            </div>
          </div>
          <div class="ugc-poster ugc-poster--dedicated" id="ugcPosterCard" style="padding:0;overflow:hidden;border-radius:16px;border:1px solid #cbd5e1;background:#fff;">
            <img src="${escapeHtml(dedicatedUrl)}" alt="${escapeHtml(seriesTitle)} ${escapeHtml(p.model)}" style="width:100%;height:auto;display:block;" />
          </div>
        </div>
      `;
    }
    const subLine = isAcc || isDesktopNoColor(p)
      ? `${p.model} | PN: ${p.partNumber}`
      : `${p.colorName} | ${p.model}`;
    const accSpecs = String(p.rawSpec || p.ram || "Official ASUS Genuine Accessory").split(/[|/]/).map((s) => s.trim()).filter(Boolean);
    const badges = isAcc
      ? [
          { icon: "🏷️", text: p.segment || "ASUS Accessory" },
          { icon: "🔢", text: `PN: ${p.partNumber}` },
          { icon: "⚡", text: accSpecs[0] || p.model },
          { icon: "🔌", text: accSpecs[1] || "Genuine ASUS Part" },
          { icon: "🎨", text: `Color: ${p.colorName || "Standard"}` },
          { icon: "🛡️", text: p.processor || "ASUS Official Warranty" },
          { icon: "📦", text: "100% Original Sealed" },
          { icon: "✅", text: "Ready In-Stock (RHUJU)" },
          { icon: "🚚", text: "Same-Day Surat Dispatch" }
        ]
      : [
      { icon: "⚡", text: `${p.processor} Processor` },
      { icon: "🧠", text: `${p.ram} RAM` },
      { icon: "💾", text: `${p.storage}` },
      { icon: "🖥️", text: p.deviceType === "Desktop" && !isAioProduct(p) ? (p.gpu && p.gpu !== "-" ? p.gpu : "Tower Desktop PC") : `${formatDisplayShort(p)} Display` },
      { icon: "🪟", text: p.hasOffice ? "Win 11 Home + Office Home 2024" : (p.os || "Windows 11 Home") },
      { icon: "☁️", text: p.gpu && p.gpu !== "-" ? p.gpu : (p.hasOffice ? "M365 Basic (1 Yr) + 100GB Cloud" : "Privacy Shutter Webcam") },
      { icon: "💻", text: isGaming ? "Dual-Fan Thermal Cooling" : (isAioProduct(p) ? "Sleek Space-Saving Stand" : (p.deviceType === "Desktop" ? "Compact Tower Chassis" : "180° Lay-Flat Hinge")) },
      { icon: "🛡️", text: "MIL-STD 810H Military-Grade" },
      { icon: "🔋", text: p.backlitKB ? "Backlit Keyboard + Fast Charge" : (p.deviceType === "Desktop" || isAioProduct(p) ? "KB + Mouse Included" : "Fast Charge: 60% in 49 Mins") }
    ];
    return `
      <div class="ugc-poster-section">
        <div class="ugc-poster-toolbar">
          <span class="ugc-poster-toolbar__title">✨ Spec Poster (${escapeHtml(seriesTitle)} • ${escapeHtml(p.model)})</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="btn btn-sm btn-green" id="detailSharePosterBtn">Share JPG</button>
            <button type="button" class="btn btn-sm btn-primary" id="detailDownloadPosterBtn">⬇ Download JPG</button>
          </div>
        </div>
        <div class="ugc-poster ugc-poster--gemini ${themeCls}" id="ugcPosterCard">
          <div class="ugc-gem-head">
            <div class="ugc-gem-title">${escapeHtml(seriesTitle)}</div>
            <div class="ugc-gem-sub">${escapeHtml(subLine)}</div>
          </div>
          <div class="ugc-gem-stage">
            ${
              imgSrc
                ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(seriesTitle)}" onerror="this.style.display='none'" />`
                : ""
            }
          </div>
          <div class="ugc-gem-grid">
            ${badges
              .map(
                (b) => `<div class="ugc-gem-pill">
                  <span class="ugc-gem-pill__ico">${b.icon}</span>
                  <span class="ugc-gem-pill__txt">${escapeHtml(b.text)}</span>
                </div>`
              )
              .join("")}
          </div>
          <div class="ugc-gem-foot">
            <span>RHUJU INFOTECH • Authorized ASUS Distributor</span>
            <span>+91 90161 73099</span>
          </div>
        </div>
      </div>
    `;
  }

  function downloadMarketingPosterPng(p, shareMode = false) {
    const dedicatedUrl = getDedicatedPosterUrl(p);
    const fileName = `${p.model}-RHUJU-Poster.jpg`;
    if (dedicatedUrl) {
      fetch(dedicatedUrl)
        .then((r) => r.blob())
        .then(async (blob) => {
          if (shareMode && navigator.share) {
            const file = new File([blob], fileName, { type: "image/jpeg" });
            if (!navigator.canShare || navigator.canShare({ files: [file] })) {
              try {
                await navigator.share({
                  files: [file],
                  title: `${getOfficialDisplayTitle(p)}`,
                  text: buildDealerFormatText(p, state.customerMode)
                });
                return;
              } catch (_) {}
            }
          }
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.download = fileName;
          a.href = url;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          toast(`Poster JPG downloaded: ${p.model}`);
        })
        .catch(() => {
          window.open(dedicatedUrl, "_blank", "noopener,noreferrer");
        });
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 1067;
    const ctx = canvas.getContext("2d");
    const themeCls = getPosterThemeClass(p);
    const isTuf = themeCls === "ugc-poster--tuf";
    const isGaming = themeCls === "ugc-poster--gaming";
    const isAcc = p.deviceType === "Accessories";
    const seriesTitle = isAcc ? `ASUS ${p.segment || "Accessory"}` : (getOfficialSeriesName(p) || `ASUS ${p.segment}`);
    const subLine = isAcc || isDesktopNoColor(p) ? `${p.model} | PN: ${p.partNumber}` : `${p.colorName} | ${p.model}`;

    // Clean Gemini-style light geometric gradient (800x1067)
    const bg = ctx.createLinearGradient(0, 0, 800, 1067);
    if (isTuf) {
      bg.addColorStop(0, "#f8fafc");
      bg.addColorStop(0.55, "#fef3c7");
      bg.addColorStop(1, "#e2e8f0");
    } else if (isGaming) {
      bg.addColorStop(0, "#eff6ff");
      bg.addColorStop(0.55, "#e0e7ff");
      bg.addColorStop(1, "#fce7f3");
    } else {
      bg.addColorStop(0, "#f8fafc");
      bg.addColorStop(0.5, "#eff6ff");
      bg.addColorStop(1, "#fefce8");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 800, 1067);

    // Centered Title & Subtitle
    ctx.textAlign = "center";
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 38px 'Roboto', 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(seriesTitle, 400, 64);
    ctx.fillStyle = "#475569";
    ctx.font = "600 19px 'Roboto', 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(subLine, 400, 98);

    const accSpecs = String(p.rawSpec || p.ram || "Official ASUS Genuine Accessory").split(/[|/]/).map((s) => s.trim()).filter(Boolean);
    // 3x3 Spec Pills (800x1067 layout)
    const badges = isAcc
      ? [
          `🏷️ ${p.segment || "ASUS Accessory"}`,
          `🔢 PN: ${p.partNumber}`,
          `⚡ ${accSpecs[0] || p.model}`,
          `🔌 ${accSpecs[1] || "Genuine ASUS Part"}`,
          `🎨 Color: ${p.colorName || "Standard"}`,
          `🛡️ ${p.processor || "ASUS Official Warranty"}`,
          `📦 100% Original Sealed`,
          `✅ Ready In-Stock (RHUJU)`,
          `🚚 Same-Day Surat Dispatch`
        ]
      : [
      `⚡ ${p.processor} Processor`,
      `🧠 ${p.ram} RAM`,
      `💾 ${p.storage}`,
      `🖥️ ${p.deviceType === "Desktop" && !isAioProduct(p) ? (p.gpu && p.gpu !== "-" ? p.gpu : "Tower Desktop PC") : `${formatDisplayShort(p)} Display`}`,
      `🪟 ${p.hasOffice ? "Win 11 Home + Office Home 2024" : (p.os || "Windows 11 Home")}`,
      `☁️ ${p.gpu && p.gpu !== "-" ? p.gpu : (p.hasOffice ? "M365 Basic (1 Yr) + 100GB Cloud" : "Privacy Shutter Webcam")}`,
      `💻 ${isGaming ? "Dual-Fan Thermal Cooling" : (isAioProduct(p) ? "Sleek Space-Saving Stand" : (p.deviceType === "Desktop" ? "Compact Tower Chassis" : "180° Lay-Flat Hinge"))}`,
      `🛡️ MIL-STD 810H Military-Grade`,
      `🔋 ${p.backlitKB ? "Backlit Keyboard + Fast Charge" : (p.deviceType === "Desktop" || isAioProduct(p) ? "KB + Mouse Included" : "Fast Charge: 60% in 49 Mins")}`
    ];

    ctx.textAlign = "left";
    badges.forEach((label, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 28 + col * 252;
      const y = 600 + row * 116;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, 238, 100, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#1e293b";
      ctx.font = "700 14.5px 'Roboto', 'Plus Jakarta Sans', sans-serif";
      const words = label.split(" ");
      let line1 = "";
      let line2 = "";
      words.forEach((w) => {
        if ((line1 + " " + w).trim().length <= 21 && !line2) line1 = (line1 + " " + w).trim();
        else line2 = (line2 + " " + w).trim();
      });
      ctx.fillText(line1, x + 14, y + (line2 ? 40 : 54));
      if (line2) ctx.fillText(line2.slice(0, 24), x + 14, y + 66);
    });

    // Footer bar
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 995, 800, 72);
    ctx.fillStyle = "#facc15";
    ctx.font = "800 17px 'Roboto', 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("RHUJU INFOTECH • Authorized ASUS Distributor • +91 90161 73099", 36, 1038);

    const finishExport = () => {
      const fileName = `${p.model}-RHUJU-Poster.jpg`;
      if (shareMode && navigator.share && canvas.toBlob) {
        canvas.toBlob(async (blob) => {
          if (blob) {
            const file = new File([blob], fileName, { type: "image/jpeg" });
            if (!navigator.canShare || navigator.canShare({ files: [file] })) {
              try {
                await navigator.share({
                  files: [file],
                  title: `${seriesTitle} ${p.model}`,
                  text: buildDealerFormatText(p, state.customerMode)
                });
                return;
              } catch (_) {}
            }
          }
          const a = document.createElement("a");
          a.download = fileName;
          a.href = canvas.toDataURL("image/jpeg", 0.86);
          a.click();
          toast(`Poster JPG downloaded: ${p.model}`);
        }, "image/jpeg", 0.86);
        return;
      }
      const a = document.createElement("a");
      a.download = fileName;
      a.href = canvas.toDataURL("image/jpeg", 0.86);
      a.click();
      toast(`Poster JPG downloaded: ${p.model}`);
    };

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const ratio = Math.min(680 / img.width, 430 / img.height);
      const w = img.width * ratio;
      const h = img.height * ratio;
      ctx.drawImage(img, 400 - w / 2, 345 - h / 2, w, h);
      finishExport();
    };
    img.onerror = finishExport;
    img.src = getProductPosterImage(p);
  }

  function openLegalModal(type) {
    const titleEl = document.getElementById("legalModalTitle");
    const subEl = document.getElementById("legalModalSubtitle");
    const bodyEl = document.getElementById("legalModalBody");

    if (type === "about") {
      titleEl.textContent = `About ${CFG.companyName || "RHUJU Infotech"}`;
      subEl.textContent = "South Gujarat Authorized Distributor • ASUS Laptops & Desktops";
      bodyEl.innerHTML = `
        <div class="legal-prose">
          <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
            <div class="brand__logo-wrap" style="width:64px;height:52px;">
              <img src="images/rhuju-logo.jpg?v=20261231-12" alt="RHUJU Infotech Logo" class="brand__logo-img" />
            </div>
            <div>
              <strong style="font-size:17px;color:var(--ink)">${escapeHtml(CFG.companyName || "RHUJU Infotech")}</strong>
              <p style="margin:2px 0 0;font-size:12.5px;color:var(--accent);font-weight:700">South Gujarat Authorized ASUS Distributor</p>
            </div>
          </div>
          <p><strong>RHUJU Infotech</strong> is an authorized IT hardware distributor in South Gujarat (Surat, Navsari, Valsad, Vapi, Bharuch, Ankleshwar), supplying <strong>ASUS Laptops</strong> (Vivobook, Zenbook, V16, TUF Gaming, ROG, ProArt) and <strong>ASUS Desktops &amp; All-in-One PCs</strong> with 100% GST billing and official activation support.</p>
          <div class="contact-cards contact-cards--grid">
            <div class="contact-card-item contact-card-item--info">
              <span class="contact-card-lbl">Primary Email</span>
              <a class="contact-card-link" href="mailto:${escapeHtml(CFG.supportEmail)}">${escapeHtml(CFG.supportEmail)}</a>
            </div>
            <div class="contact-card-item contact-card-item--info">
              <span class="contact-card-lbl">Office Email</span>
              <a class="contact-card-link" href="mailto:${escapeHtml(CFG.secondaryEmail || "rhujuinfotech@gmail.com")}">${escapeHtml(CFG.secondaryEmail || "rhujuinfotech@gmail.com")}</a>
            </div>
            <div class="contact-card-item contact-card-item--info">
              <span class="contact-card-lbl">Varachha Head Office</span>
              <span class="contact-card-val" style="font-size:11px;line-height:1.35">${escapeHtml(CFG.officeAddress || "")}</span>
              <a class="contact-card-link mono" href="tel:+919016801312">📞 +91 90168 01312</a>
              <a class="contact-card-link" href="${escapeHtml(CFG.googleBusinessProfileUrl || "#")}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
            </div>
            <div class="contact-card-item contact-card-item--info">
              <span class="contact-card-lbl">Nanpura Branch Office</span>
              <span class="contact-card-val" style="font-size:11px;line-height:1.35">${escapeHtml(CFG.nanpuraAddress || "")}</span>
              <a class="contact-card-link mono" href="tel:+919016801311">📞 +91 90168 01311</a>
              <a class="contact-card-link" href="${escapeHtml(CFG.nanpuraMapsUrl || "#")}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>
            </div>
          </div>
        </div>
      `;
    } else if (type === "contact") {
      titleEl.textContent = `Contact ${CFG.companyName || "RHUJU Infotech"}`;
      subEl.textContent = "Laptop Orders, Branch Offices, Support Call & CN Desk";
      const contactsList = Array.isArray(CFG.contacts) ? CFG.contacts : [];
      const phoneSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;
      const waSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2zm0 18.15h-.01c-1.48 0-2.93-.4-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.188 8.188 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.183 8.183 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.21 8.23zm4.52-6.17c-.25-.12-1.47-.72-1.7-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.47-1.39-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.57c.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.17-.48-.29z"/></svg>`;
      const contactRowsHtml = contactsList
        .map(
          (c) => `
          <div class="contact-card-item">
            <div style="min-width:0">
              <div class="contact-card-lbl">${escapeHtml(c.role)}</div>
              <div class="contact-card-val">${escapeHtml(c.name)}</div>
              <div class="mono" style="font-size:11px;color:var(--ink-2)">${escapeHtml(c.display)}</div>
            </div>
            <div class="contact-card-actions">
              <a class="btn btn-sm btn-secondary" href="tel:+91${escapeHtml(c.phone)}" aria-label="Call ${escapeHtml(c.name)}">${phoneSvg}<span>Call</span></a>
              ${c.whatsapp ? `<a class="btn btn-sm btn-green" href="https://wa.me/91${escapeHtml(c.phone)}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp ${escapeHtml(c.name)}">${waSvg}<span>WA</span></a>` : ""}
            </div>
          </div>`
        )
        .join("");
      bodyEl.innerHTML = `
        <div class="contact-cards contact-cards--grid">
          ${contactRowsHtml}
          <div class="contact-card-item contact-card-item--info">
            <span class="contact-card-lbl">Business Emails</span>
            ${CFG.supportEmail ? `<a class="contact-card-link" href="mailto:${escapeHtml(CFG.supportEmail)}">${escapeHtml(CFG.supportEmail)}</a>` : ""}
            <a class="contact-card-link" href="mailto:${escapeHtml(CFG.secondaryEmail || "rhujuinfotech@gmail.com")}">${escapeHtml(CFG.secondaryEmail || "rhujuinfotech@gmail.com")}</a>
          </div>
          <div class="contact-card-item contact-card-item--info">
            <span class="contact-card-lbl">Varachha Head Office</span>
            <span class="contact-card-val" style="font-size:11px;line-height:1.35">${escapeHtml(CFG.officeAddress || "")}</span>
            <a class="contact-card-link mono" href="tel:+919016801312">📞 +91 90168 01312</a>
            ${CFG.googleBusinessProfileUrl ? `<a class="contact-card-link" href="${escapeHtml(CFG.googleBusinessProfileUrl)}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>` : ""}
          </div>
          <div class="contact-card-item contact-card-item--info">
            <span class="contact-card-lbl">Nanpura Branch Office</span>
            <span class="contact-card-val" style="font-size:11px;line-height:1.35">${escapeHtml(CFG.nanpuraAddress || "")}</span>
            <a class="contact-card-link mono" href="tel:+919016801311">📞 +91 90168 01311</a>
            ${CFG.nanpuraMapsUrl ? `<a class="contact-card-link" href="${escapeHtml(CFG.nanpuraMapsUrl)}" target="_blank" rel="noopener noreferrer">Google Maps ↗</a>` : ""}
          </div>
        </div>
        <form class="lead-form" id="leadInquiryForm">
          <strong style="font-size:13px;">Quick Dealer / Buyer Lead Inquiry</strong>
          <input type="text" class="lead-input" id="leadName" placeholder="Your Name / Shop Name" required />
          <input type="tel" class="lead-input" id="leadPhone" placeholder="Mobile / WhatsApp Number" required />
          <input type="text" class="lead-input" id="leadModel" placeholder="Model / Qty Requirement (e.g. X1504VAP × 5)" />
          <button type="submit" class="btn btn-primary">Send Inquiry to Jitendra Patil (WhatsApp)</button>
        </form>
      `;
      document.getElementById("leadInquiryForm").addEventListener("submit", (e) => {
        e.preventDefault();
        const name = document.getElementById("leadName").value.trim();
        const phone = document.getElementById("leadPhone").value.trim();
        const model = document.getElementById("leadModel").value.trim() || "General Price List Inquiry";
        const msg = `Hi ${CFG.companyName}, New Inquiry:\nName/Shop: ${name}\nPhone: ${phone}\nRequirement: ${model}`;
        if (CFG.whatsappNumber) {
          window.open(`https://wa.me/${CFG.whatsappNumber}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
        } else if (CFG.supportEmail) {
          window.location.href = `mailto:${CFG.supportEmail}?subject=${encodeURIComponent(`Dealer Inquiry - ${name}`)}&body=${encodeURIComponent(msg)}`;
        } else {
          copyText(msg, "Inquiry details copied!");
        }
        toast("Inquiry prepared!");
      });
    } else if (type === "warranty") {
      titleEl.textContent = "ASUS Warranty Extension Offer";
      subEl.textContent = `New Year Deals (${WARRANTY_EXTEND_DURATION}) • WEP & Accidental Damage Protection (LADP)`;
      bodyEl.innerHTML = `
        <div class="legal-prose">
          <div class="warranty-highlight-box">
            <strong>🛡️ Accidents happen. We've got you covered.</strong>
            <span>Pay just <strong>₹100 more</strong> on Extended Warranty to get <strong>Accidental Damage Protection (LADP)</strong> — Starting at just <strong>₹199</strong>.</span>
          </div>
          <div class="warranty-table-wrap">
            <table class="warranty-table">
              <thead>
                <tr>
                  <th>Segment</th>
                  <th>1 Year WEP</th>
                  <th>1 Yr WEP + 2 Yrs LADP</th>
                  <th>2 Years WEP</th>
                  <th>2 Yrs WEP + 3 Yrs LADP</th>
                </tr>
              </thead>
              <tbody>
                ${WARRANTY_EXTEND_TABLE.map(
                  (r) => `
                  <tr>
                    <td><strong>${escapeHtml(r.segment)}</strong></td>
                    <td>${r.wep1 === "-" ? "-" : `₹${escapeHtml(r.wep1)}`}</td>
                    <td>${r.wep1Ladp2 === "-" ? "-" : `₹${escapeHtml(r.wep1Ladp2)}`}</td>
                    <td>${r.wep2 === "-" ? "-" : `₹${escapeHtml(r.wep2)}`}</td>
                    <td>${r.wep2Ladp3 === "-" ? "-" : `₹${escapeHtml(r.wep2Ladp3)}`}</td>
                  </tr>`
                ).join("")}
              </tbody>
            </table>
          </div>
          <h3>Warranty Extension Terms &amp; Conditions</h3>
          <ul>
            ${WARRANTY_EXTEND_TC.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}
          </ul>
          <p style="font-size:11.5px;color:var(--ink-3);margin-top:8px;">New Year Deals | T&amp;C Apply.</p>
        </div>
      `;
    } else if (type === "privacy") {
      titleEl.textContent = "Privacy Policy";
      subEl.textContent = `${CFG.companyName || "RHUJU Infotech"} • Effective 2026`;
      bodyEl.innerHTML = `
        <div class="legal-prose">
          <p><strong>${escapeHtml(CFG.companyName || "RHUJU Infotech")}</strong> respects the privacy of our B2B dealers, channel partners, and visitors using this price list portal.</p>
          <h3>1. Information We Store Locally</h3>
          <p>This portal uses browser <code>localStorage</code> strictly for your convenience — saving your Quote Bag items, Compare selections, Light/Dark theme preference, and Customer Display Mode toggle on your own device.</p>
          <h3>2. Dealer Inquiries &amp; WhatsApp Sharing</h3>
          <p>When you choose to share a quote or submit an inquiry via WhatsApp or Email, the details you enter are transmitted directly to our sales desk solely to process your hardware quotation or order request.</p>
          <h3>3. No Third-Party Ad Tracking</h3>
          <p>We do not sell, rent, or share dealer contact details or pricing lookups with third-party advertisers.</p>
          <h3>4. Contact for Privacy Questions</h3>
          <p>For any privacy questions, reach us at <strong>${escapeHtml(CFG.supportEmail || "our sales desk")}</strong>.</p>
        </div>
      `;
    } else {
      titleEl.textContent = "Terms & Conditions";
      subEl.textContent = `${CFG.companyName || "RHUJU Infotech"} • Distribution & Pricing Terms`;
      bodyEl.innerHTML = `
        <div class="legal-prose">
          <ul>
            <li><strong>GST Inclusive Rates:</strong> All Billing Prices and Net NLC figures shown are GST inclusive unless explicitly noted otherwise.</li>
            <li><strong>ASUS Bag Charges:</strong> Applicable bag charges (₹750 Vivobook, ₹1,100 Vivobook S/Flip/Zenbook/V16/TUF, ₹1,300 ROG) are included in the With-Bag Billing &amp; Net NLC rates.</li>
            <li><strong>Activation Support Schemes:</strong> Activation offers (e.g. scheme codes &amp; validity windows) are subject to valid serial/IMEI activation within the specified dates and official ASUS India channel guidelines.</li>
            <li><strong>Stock &amp; Price Validity:</strong> Daily prices and scheme support are subject to change without prior notice and depend on stock availability at the time of invoicing.</li>
            <li><strong>Warranty:</strong> All ASUS products carry official ASUS India manufacturer warranty as per model terms.</li>
          </ul>
        </div>
      `;
    }
    openModal("legalModal");
  }

  // Universal Site Search Index (Products + Contacts + Pages + FAQs)
  function buildSitePagesIndex() {
    const contacts = Array.isArray(CFG.contacts) ? CFG.contacts : [];
    const items = [
      {
        title: "About Us — RHUJU Infotech",
        sub: "South Gujarat Authorized Distributor • ASUS Laptops & Desktops",
        badge: "About",
        keywords: "about us rhuju infotech south gujarat surat distributor email rhuju.jitendrapatil",
        action: () => openLegalModal("about")
      },
      {
        title: "Contact Us — RHUJU Infotech (Surat)",
        sub: "Laptop Orders, Varachha Office, Nanpura Office, Support Call, CN Desk",
        badge: "Contact",
        keywords: "contact phone mobile number call whatsapp address surat varachha nanpura jitendra chirag office emergency credit note cn price drop",
        action: () => openLegalModal("contact")
      },
      {
        title: "Google Business Profile — RHUJU Infotech",
        sub: CFG.officeAddress || "Varachha Road, Surat, Gujarat",
        badge: "Maps ↗",
        keywords: "google maps business profile location address surat varachha directions",
        action: () => {
          if (CFG.googleBusinessProfileUrl) window.open(CFG.googleBusinessProfileUrl, "_blank", "noopener,noreferrer");
        }
      },
      {
        title: "Privacy Policy",
        sub: "Dealer data privacy, local storage & WhatsApp quote confidentiality",
        badge: "Legal",
        keywords: "privacy policy data security terms",
        action: () => openLegalModal("privacy")
      },
      {
        title: "Terms & Conditions",
        sub: "GST inclusive pricing, Bag Extra, Activation Support & Warranty",
        badge: "Legal",
        keywords: "terms conditions warranty gst bag activation scheme",
        action: () => openLegalModal("terms")
      },
      {
        title: "ASUS Laptops Catalog",
        sub: "Vivobook, Zenbook, TUF Gaming, ROG, ProArt & V16",
        badge: "Category",
        keywords: "asus laptops vivobook zenbook tuf rog proart v16 gaming",
        action: () => {
          state.activeBrand = "asus-laptops";
          state.activeSegment = "All";
          renderBrandsStrip();
          renderSegmentTabs();
          renderCatalog();
          document.querySelector(".controls-section").scrollIntoView({ behavior: "smooth" });
        }
      },
      {
        title: "ASUS Desktops & All-in-One (AIO)",
        sub: "Consumer Towers (CDT), Gaming Desktops (GDT) & AIO PCs",
        badge: "Category",
        keywords: "asus desktop desktops aio all in one tower cdt gdt",
        action: () => {
          state.activeBrand = "asus-desktops";
          state.activeSegment = "All";
          renderBrandsStrip();
          renderSegmentTabs();
          renderCatalog();
          document.querySelector(".controls-section").scrollIntoView({ behavior: "smooth" });
        }
      },
      {
        title: "FAQ & Net NLC Formula Guide",
        sub: "Net NLC = Billing + Bag (₹750 / ₹1,100 / ₹1,300) − Activation",
        badge: "FAQ",
        keywords: "faq help net nlc formula gst bag 750 1100 1300 activation support",
        action: () => document.querySelector(".faq-section").scrollIntoView({ behavior: "smooth" })
      }
    ];
    contacts.forEach((c) => {
      items.push({
        title: `${c.role} — ${c.name}`,
        sub: `Call / WhatsApp: ${c.display}`,
        badge: "Call",
        keywords: `${c.role} ${c.name} ${c.phone} ${c.display} call whatsapp contact`,
        action: () => openLegalModal("contact")
      });
    });
    return items;
  }

  function renderSearchDropdown(query) {
    const q = query.trim().toLowerCase();
    const deskDrop = document.getElementById("desktopSearchDropdown");
    const mobDrop = document.getElementById("mobileSearchDropdown");

    if (!q) {
      deskDrop.hidden = true;
      mobDrop.hidden = true;
      return;
    }

    const terms = q.split(/\s+/);
    const siteMatches = buildSitePagesIndex()
      .filter((it) => {
        const hay = `${it.title} ${it.sub} ${it.keywords}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .slice(0, 4);

    const productMatches = getFilteredProducts();
    const topProducts = productMatches.slice(0, 7);

    let html = "";
    if (siteMatches.length) {
      html += `<div class="sd-group-label">Site Pages &amp; Contacts</div>`;
      html += siteMatches
        .map(
          (m, idx) => `
          <button type="button" class="sd-item" data-sd-site="${idx}">
            <div class="sd-item__left">
              <span class="sd-item__title">${escapeHtml(m.title)}</span>
              <span class="sd-item__sub">${escapeHtml(m.sub)}</span>
            </div>
            <span class="sd-item__right">${escapeHtml(m.badge)}</span>
          </button>`
        )
        .join("");
    }

    if (topProducts.length) {
      html += `<div class="sd-group-label">Products (${productMatches.length} found)</div>`;
      html += topProducts
        .map(
          (p) => `
          <button type="button" class="sd-item" data-sd-prod="${escapeHtml(p.id)}">
            <div class="sd-item__left">
              <span class="sd-item__title">ASUS ${escapeHtml(p.segment)} | ${escapeHtml(p.model)}</span>
              <span class="sd-item__sub">${escapeHtml(p.partNumber)} • ${escapeHtml(p.processor)} • ${escapeHtml(p.ram)} • ${escapeHtml(p.storage)}</span>
            </div>
            <span class="sd-item__right">${state.customerMode ? fmtINR(p.srp) : fmtINR(p.netNlc)}</span>
          </button>`
        )
        .join("");
      if (productMatches.length > 7) {
        html += `<button type="button" class="sd-footer-btn" data-sd-all="1">Show all ${productMatches.length} matching models below ↓</button>`;
      }
    }

    if (!html) {
      html = `<div class="sd-empty">No results for “${escapeHtml(query)}”</div>`;
    }

    const activeDrop = window.innerWidth >= 901 ? deskDrop : mobDrop;
    const otherDrop = window.innerWidth >= 901 ? mobDrop : deskDrop;
    otherDrop.hidden = true;
    activeDrop.innerHTML = html;
    activeDrop.hidden = false;

    activeDrop.querySelectorAll("[data-sd-site]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeDrop.hidden = true;
        siteMatches[Number(btn.dataset.sdSite)].action();
      });
    });
    activeDrop.querySelectorAll("[data-sd-prod]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeDrop.hidden = true;
        openDetailModal(btn.dataset.sdProd);
      });
    });
    const allBtn = activeDrop.querySelector("[data-sd-all]");
    if (allBtn) {
      allBtn.addEventListener("click", () => {
        activeDrop.hidden = true;
        document.querySelector(".catalog-section").scrollIntoView({ behavior: "smooth" });
      });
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
      renderSearchDropdown(val);
    };

    document.getElementById("searchInput").addEventListener("input", (e) => syncSearch(e.target.value));
    document.getElementById("mobileSearchInput").addEventListener("input", (e) => syncSearch(e.target.value));
    document.getElementById("searchInput").addEventListener("focus", (e) => { if (e.target.value.trim()) renderSearchDropdown(e.target.value); });
    document.getElementById("mobileSearchInput").addEventListener("focus", (e) => { if (e.target.value.trim()) renderSearchDropdown(e.target.value); });
    document.getElementById("searchClearBtn").addEventListener("click", () => syncSearch(""));
    document.getElementById("mobileSearchClearBtn").addEventListener("click", () => syncSearch(""));

    document.addEventListener("click", (e) => {
      if (!e.target.closest(".header-search") && !e.target.closest(".mobile-search-wrap")) {
        document.getElementById("desktopSearchDropdown").hidden = true;
        document.getElementById("mobileSearchDropdown").hidden = true;
      }
    });

    document.getElementById("cpuFilter").addEventListener("change", (e) => { state.cpu = e.target.value; renderCatalog(); });
    document.getElementById("ramFilter").addEventListener("change", (e) => { state.ram = e.target.value; renderCatalog(); });
    document.getElementById("ssdFilter").addEventListener("change", (e) => { state.ssd = e.target.value; renderCatalog(); });
    document.getElementById("displayFilter").addEventListener("change", (e) => { state.display = e.target.value; renderCatalog(); });
    document.getElementById("colorFilter").addEventListener("change", (e) => { state.color = e.target.value; renderCatalog(); });
    document.getElementById("sortSelect").addEventListener("change", (e) => { state.sort = e.target.value; renderCatalog(); });

    document.getElementById("openFiltersBtn").addEventListener("click", () => {
      renderFilterDrawer();
      openModal("filtersDrawer");
    });
    document.getElementById("drawerResetFiltersBtn").addEventListener("click", resetFilters);
    document.getElementById("drawerApplyFiltersBtn").addEventListener("click", () => closeModal("filtersDrawer"));

    document.getElementById("resetFiltersBtn").addEventListener("click", resetFilters);
    document.getElementById("emptyResetBtn").addEventListener("click", resetFilters);
    document.getElementById("brandHome").addEventListener("click", (e) => { e.preventDefault(); resetFilters(); window.scrollTo({ top: 0, behavior: "smooth" }); });

    document.getElementById("viewGridBtn").addEventListener("click", () => setView("grid"));
    document.getElementById("viewTableBtn").addEventListener("click", () => setView("table"));
    document.getElementById("customerModeBtn").addEventListener("click", toggleCustomerMode);
    document.getElementById("dealerPinForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const inp = document.getElementById("dealerPinInput");
      const err = document.getElementById("dealerPinError");
      const val = (inp?.value || "").trim();
      if (val === "1356") {
        sessionStorage.setItem("rhuju_dealer_unlocked", "1");
        localStorage.setItem(STORAGE_KEYS.privacy, "0");
        state.customerMode = false;
        if (err) err.hidden = true;
        closeModal("dealerPinModal");
        applyCustomerMode();
        toast("Dealer Mode Unlocked — All prices & margins visible");
      } else {
        if (err) err.hidden = false;
        if (inp) {
          inp.value = "";
          inp.focus();
        }
      }
    });
    document.getElementById("printBtn").addEventListener("click", () => window.print());
    document.getElementById("exportCsvBtn").addEventListener("click", exportFilteredCsv);
    document.getElementById("copyAllBroadcastBtn").addEventListener("click", copyAllBroadcast);
    document.getElementById("syncBtn").addEventListener("click", () => syncFromSheet(true));

    document.getElementById("themeToggleBtn").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem(STORAGE_KEYS.theme, next);
    });

    document.getElementById("headerAboutBtn")?.addEventListener("click", () => openLegalModal("about"));
    document.getElementById("headerContactBtn")?.addEventListener("click", () => openLegalModal("contact"));
    document.getElementById("openAiFinderBtn")?.addEventListener("click", openAiMatcherModal);
    document.getElementById("mobileAiFinderBtn")?.addEventListener("click", openAiMatcherModal);
    document.getElementById("aiVoiceBtn")?.addEventListener("click", toggleAiVoiceInput);
    document.getElementById("aiMuteBtn")?.addEventListener("click", () => {
      aiVoiceMuted = !aiVoiceMuted;
      const mb = document.getElementById("aiMuteBtn");
      if (mb) mb.textContent = aiVoiceMuted ? "🔇" : "🔊";
      if (aiVoiceMuted && window.speechSynthesis) {
        try { window.speechSynthesis.cancel(); } catch (_) {}
      }
    });
    document.getElementById("aiBackspaceBtn")?.addEventListener("click", () => {
      const inp = document.getElementById("aiSpecInput");
      if (!inp) return;
      const v = inp.value.trimEnd();
      if (!v) return;
      const lastSpace = v.lastIndexOf(" ");
      inp.value = lastSpace > 0 ? v.slice(0, lastSpace) : "";
      inp.focus();
      runAiSpecMatchFromInputs();
    });
    document.getElementById("aiClearBtn")?.addEventListener("click", () => {
      const inp = document.getElementById("aiSpecInput");
      if (!inp) return;
      inp.value = "";
      inp.focus();
      runAiSpecMatchFromInputs();
    });
    let aiInputTimer = null;
    const triggerAiAutoSearch = () => {
      clearTimeout(aiInputTimer);
      aiInputTimer = setTimeout(runAiSpecMatchFromInputs, 180);
    };
    document.getElementById("aiSpecInput")?.addEventListener("input", triggerAiAutoSearch);
    document.getElementById("aiBudgetInput")?.addEventListener("input", triggerAiAutoSearch);
    document.getElementById("aiSortSelect")?.addEventListener("change", runAiSpecMatchFromInputs);
    document.getElementById("aiSpecInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        runAiSpecMatchFromInputs();
      }
    });
    document.querySelectorAll("[data-ai-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const inp = document.getElementById("aiSpecInput");
        if (inp) inp.value = btn.dataset.aiPreset || "";
        runAiSpecMatchFromInputs();
      });
    });
    document.getElementById("heroWarrantyBtn")?.addEventListener("click", () => openLegalModal("warranty"));
    document.getElementById("openWarrantyBtn")?.addEventListener("click", () => openLegalModal("warranty"));
    document.addEventListener("click", (e) => {
      if (e.target.closest("[data-open-warranty]")) {
        openLegalModal("warranty");
      }
    });
    document.getElementById("openAboutBtn").addEventListener("click", () => openLegalModal("about"));
    document.getElementById("openContactBtn").addEventListener("click", () => openLegalModal("contact"));
    document.getElementById("openPrivacyBtn").addEventListener("click", () => openLegalModal("privacy"));
    document.getElementById("openTermsBtn").addEventListener("click", () => openLegalModal("terms"));
    document.getElementById("signOutBtn").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEYS.auth);
      sessionStorage.removeItem("rhujhu_admin_unlocked");
      if (window.google && window.google.accounts && window.google.accounts.id) {
        window.google.accounts.id.disableAutoSelect();
      }
      renderAuthUI();
      toast("Signed out");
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
          state.bagTier = ["mega-activation"];
          state.sort = "activation-desc";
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
        ["detailModal", "compareModal", "bagDrawer", "brandModal", "filtersDrawer", "legalModal"].forEach((id) => {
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

  // Open product directly if shared link includes #p=<ID> or ?q=<SEARCH>
  function handleDeepLink() {
    const hash = window.location.hash || "";
    const params = new URLSearchParams(window.location.search || "");
    const qParam = params.get("q");
    if (qParam) {
      state.search = qParam.trim();
      document.getElementById("searchInput").value = state.search;
      document.getElementById("mobileSearchInput").value = state.search;
      document.getElementById("searchClearBtn").hidden = false;
      document.getElementById("mobileSearchClearBtn").hidden = false;
      renderCatalog();
    }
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

  // Google Sign-In (Google Identity Services)
  function decodeJwtPayload(token) {
    try {
      const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      const json = decodeURIComponent(
        atob(base64)
          .split("")
          .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
          .join("")
      );
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  function isAdminEmail(email) {
    const list = Array.isArray(CFG.adminEmails) ? CFG.adminEmails : [];
    return Boolean(email && list.some((e) => e.toLowerCase() === email.toLowerCase()));
  }

  function renderAuthUI() {
    const user = loadJson(STORAGE_KEYS.auth, null);
    const btnWrap = document.getElementById("gsiButtonWrap");
    const pill = document.getElementById("userSessionPill");
    const adminLink = document.getElementById("adminHeaderLink");

    if (user && user.email) {
      btnWrap.hidden = true;
      pill.hidden = false;
      document.getElementById("userAvatar").src = user.picture || "images/rhuju-logo.jpg";
      document.getElementById("userDisplayName").textContent = user.given_name || user.name || user.email;
      const admin = isAdminEmail(user.email);
      document.getElementById("userAdminBadge").hidden = !admin;
      adminLink.hidden = !admin;
    } else {
      pill.hidden = true;
      adminLink.hidden = true;
      btnWrap.hidden = !CFG.googleClientId;
    }
  }

  function initGoogleSignIn() {
    renderAuthUI();
    if (!CFG.googleClientId) return;

    const tryInit = () => {
      if (!window.google || !window.google.accounts || !window.google.accounts.id) {
        setTimeout(tryInit, 350);
        return;
      }
      window.google.accounts.id.initialize({
        client_id: CFG.googleClientId,
        callback: (resp) => {
          const profile = decodeJwtPayload(resp.credential);
          if (!profile) return;
          saveJson(STORAGE_KEYS.auth, {
            email: profile.email,
            name: profile.name,
            given_name: profile.given_name,
            picture: profile.picture
          });
          if (isAdminEmail(profile.email)) {
            sessionStorage.setItem("rhujhu_admin_unlocked", "1");
            toast(`Welcome Admin (${profile.email})!`);
          } else {
            toast(`Signed in as ${profile.name}`);
          }
          renderAuthUI();
        }
      });
      window.google.accounts.id.renderButton(document.getElementById("gsiButtonWrap"), {
        type: "standard",
        theme: "outline",
        size: "medium",
        shape: "pill",
        text: "signin_with"
      });
    };
    tryInit();
  }

  function runOpeningSnowfall() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = document.createElement("canvas");
    canvas.id = "nySnowCanvas";
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, {
      position: "fixed",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      zIndex: "95",
      transition: "opacity 1.2s ease",
      opacity: "1"
    });
    document.body.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const count = window.innerWidth < 768 ? 24 : 34;
    const flakes = Array.from({ length: count }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height * 0.6 - canvas.height * 0.2,
      r: 1.5 + Math.random() * 2.4,
      vy: 0.9 + Math.random() * 1.3,
      vx: (Math.random() - 0.5) * 0.6,
      alpha: 0.55 + Math.random() * 0.35
    }));

    let rafId = 0;
    let active = true;
    const tick = () => {
      if (!active) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      flakes.forEach((f) => {
        f.y += f.vy;
        f.x += f.vx + Math.sin(f.y * 0.02) * 0.25;
        if (f.y > canvas.height) {
          f.y = -6;
          f.x = Math.random() * canvas.width;
        }
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        ctx.shadowColor = "rgba(217, 155, 38, 0.35)";
        ctx.shadowBlur = 4;
        ctx.fill();
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    setTimeout(() => {
      canvas.style.opacity = "0";
    }, 5500);
    setTimeout(() => {
      active = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      canvas.remove();
    }, 6800);
  }

  function initHeroSlider() {
    const root = document.getElementById("heroSlider");
    if (!root) return;
    const slides = Array.from(root.querySelectorAll(".hero-slider__slide"));
    const dotsWrap = document.getElementById("heroSliderDots");
    const prevBtn = document.getElementById("heroSliderPrev");
    const nextBtn = document.getElementById("heroSliderNext");
    if (!slides.length || !dotsWrap) return;

    let idx = 0;
    let timer = null;

    dotsWrap.innerHTML = slides
      .map((_, i) => `<button type="button" class="hero-slider__dot ${i === 0 ? "is-active" : ""}" data-slide="${i}" aria-label="Banner ${i + 1}"></button>`)
      .join("");
    const dots = Array.from(dotsWrap.querySelectorAll(".hero-slider__dot"));

    const go = (next) => {
      idx = (next + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle("is-active", i === idx));
      dots.forEach((d, i) => d.classList.toggle("is-active", i === idx));
    };

    const start = () => {
      stop();
      timer = setInterval(() => go(idx + 1), 4000);
    };
    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
    };

    prevBtn?.addEventListener("click", () => { go(idx - 1); start(); });
    nextBtn?.addEventListener("click", () => { go(idx + 1); start(); });
    dots.forEach((d) => d.addEventListener("click", () => { go(Number(d.dataset.slide)); start(); }));
    root.addEventListener("mouseenter", stop);
    root.addEventListener("mouseleave", start);
    start();
  }

  // Complete 25-Category Workload Engine — AI Spec Matcher & Software Advisor
  const AI_SOFTWARE_PROFILES = [
    {
      name: "AI, ML, Deep Learning & Local LLM",
      workload: "Very High",
      needsGpu: true,
      needs16GB: true,
      pattern: /\bai\b|generative\s*ai|machine\s*learning|\bml\b|deep\s*learning|\bllm\b|ollama|stable\s*diffusion|comfyui|rag\s*dev|chatbot|ai\s*agent|nlp|computer\s*vision|tensorflow|pytorch|jupyter|data\s*science|big\s*data|predictive/i,
      tip: "Very High Workload: Requires Dedicated NVIDIA RTX GPU (CUDA) + 16GB–32GB RAM + 512GB/1TB Gen4 SSD.",
      expandedQuery: "RTX 4050 16GB 1TB Gaming"
    },
    {
      name: "4K/6K/8K Video Editing, VFX & After Effects",
      workload: "Very High",
      needsGpu: true,
      needs16GB: true,
      pattern: /4k|6k|8k|video\s*edit|film\s*edit|premiere|after\s*effects|davinci|vfx|visual\s*effect|motion\s*graphics|color\s*grad|wedding\s*video|green\s*screen|live\s*video|ai\s*video|obs\s*studio|streaming|broadcast|youtube|reel|shorts|podcast\s*video|filmora|capcut/i,
      tip: "Very High Workload: Dedicated RTX GPU + H-Series CPU + 16GB+ DDR5 RAM for smooth 4K timeline & rendering.",
      expandedQuery: "RTX 4050 16GB 512GB Gaming"
    },
    {
      name: "3D Animation, Unreal, Blender & Architecture Rendering",
      workload: "Very High",
      needsGpu: true,
      needs16GB: true,
      pattern: /unreal|blender|maya|3ds\s*max|cinema\s*4d|lumion|d5\s*render|enscape|v-?ray|twinmotion|3d\s*model|3d\s*render|3d\s*anim|3d\s*design|metaverse|character\s*design|architectural\s*vis|vr\s*gam|vr\s*dev|ar\s*dev|mr\s*dev/i,
      tip: "Very High Workload: Needs High-End RTX GPU (4050/4060/50-Series) + 16GB–32GB DDR5 RAM + Dual-Fan Cooling.",
      expandedQuery: "RTX 4050 16GB 1TB Gaming"
    },
    {
      name: "AAA & Competitive Gaming / Esports",
      workload: "Very High",
      needsGpu: true,
      needs16GB: true,
      pattern: /aaa\s*gam|cyberpunk|call\s*of\s*duty|gta|valorant|fortnite|minecraft|esports|competitive\s*gam|casual\s*gam|high-?end\s*gam|game\s*stream|game\s*record|\bgaming\b|bgmi|pubg/i,
      tip: "Very High Workload: TUF Gaming / ROG Strix with RTX GPU + 144Hz/165Hz display + 16GB DDR5 RAM.",
      expandedQuery: "RTX 16GB 512GB Gaming"
    },
    {
      name: "GIS, Photogrammetry, HPC & Scientific Simulation",
      workload: "Very High",
      needsGpu: true,
      needs16GB: true,
      pattern: /arcgis|qgis|\bgis\b|drone\s*map|photogrammetry|remote\s*sens|satellite|terrain|hpc|high\s*performance|quantum|molecular|climate\s*research|weather\s*model|radiology|dicom|medical\s*image|3d\s*dental|bioinformatics/i,
      tip: "Very High Workload: Heavy spatial/medical/scientific computing needs Dedicated RTX GPU + 16GB+ RAM + 1TB SSD.",
      expandedQuery: "RTX 16GB 1TB Gaming"
    },
    {
      name: "Engineering CAD, SolidWorks, CATIA, Revit & ANSYS",
      workload: "High",
      needsGpu: true,
      needs16GB: true,
      pattern: /solidworks|catia|creo|inventor|fusion\s*360|revit|sketchup|staad|etabs|ansys|matlab|autocad\s*3d|bim\s*model|structural|mechanical|civil\s*eng|mep|cnc\s*design|industrial\s*design|3d\s*house|architecture/i,
      tip: "High Workload: Powerful H-Series CPU + Dedicated RTX GPU + 16GB+ RAM for smooth 3D CAD/BIM viewports.",
      expandedQuery: "RTX 16GB 512GB Gaming"
    },
    {
      name: "Mobile App Development (Android Studio / Flutter / Kotlin)",
      workload: "High",
      needsGpu: false,
      needs16GB: true,
      pattern: /android\s*studio|android\s*dev|ios\s*dev|flutter|react\s*native|kotlin|swift|mobile\s*app|mobile\s*game|cross-?platform|emulator/i,
      tip: "High Workload: 16GB–32GB RAM + Fast Multi-Core CPU + 512GB/1TB Gen4 SSD for Android emulators & Gradle builds.",
      expandedQuery: "i5 16GB 512GB"
    },
    {
      name: "Unity / 2D Game Dev & Testing",
      workload: "High",
      needsGpu: true,
      needs16GB: true,
      pattern: /unity|2d\s*game|game\s*design|game\s*test|game\s*dev|game\s*backend/i,
      tip: "High Workload: Dedicated RTX 2050/3050/4050 GPU + 16GB RAM + 144Hz screen.",
      expandedQuery: "RTX 16GB 512GB Gaming"
    },
    {
      name: "Photoshop, Illustrator, Lightroom & Pro Studio",
      workload: "Medium-High",
      needsGpu: true,
      needs16GB: true,
      pattern: /photoshop|illustrator|coreldraw|indesign|lightroom|capture\s*one|procreate|krita|raw\s*image|batch\s*photo|wedding\s*photo|portrait\s*retouch|album\s*design|graphic\s*design|jewellery|fashion\s*design|interior\s*design|product\s*design/i,
      tip: "Medium-High Workload: 16GB RAM + Dedicated GPU or OLED 100% DCI-P3 display recommended for crisp color work.",
      expandedQuery: "i5 16GB 512GB OLED"
    },
    {
      name: "Programming, Full Stack, Cyber Security & Cloud/DevOps",
      workload: "Medium-High",
      needsGpu: false,
      needs16GB: true,
      pattern: /programming|coding|full\s*stack|frontend|backend|software\s*dev|python|java\b|c\+\+|\.net|react|angular|vue|node\.?js|api\s*dev|saas|qa\b|automation\s*test|cyber\s*sec|ethical\s*hack|penetration|kali\s*linux|vmware|hyper-?v|docker|kubernetes|devops|aws|azure|google\s*cloud|jenkins|terraform|ansible|embedded|arduino|raspberry|robotics|iot|pcb\s*design|firmware|plc|scada/i,
      tip: "Medium-High Workload: Core 5/7 or Ryzen 5/7 + 16GB+ RAM + Virtualization support for Docker, VMs & IDEs.",
      expandedQuery: "i5 16GB 512GB"
    },
    {
      name: "AutoCAD 2D, Music Production, BI & Enterprise DB",
      workload: "Medium",
      needsGpu: false,
      needs16GB: true,
      pattern: /autocad\s*2d|autocad|floor\s*plan|2d\s*design|fl\s*studio|ableton|logic\s*pro|cubase|pro\s*tools|audacity|music\s*prod|audio\s*edit|sound\s*eng|audio\s*mix|dj\s*prod|power\s*bi|tableau|fabric|sql|mysql|postgresql|mongodb|oracle|sap\b|erp|crm|salesforce|dynamics\s*365|wordpress|shopify|php|web\s*design/i,
      tip: "Medium Workload: Mid-Range Core 5 / Ryzen 5 + 16GB RAM + 512GB NVMe SSD for smooth multitasking.",
      expandedQuery: "i5 16GB 512GB"
    },
    {
      name: "UI/UX Design (Figma, XD, Sketch) & Analytics",
      workload: "Basic-Medium",
      needsGpu: false,
      needs16GB: false,
      pattern: /ui\/?ux|figma|adobe\s*xd|sketch|canva|typography|logo|branding|presentation|web\s*analytics|google\s*analytics|digital\s*market|seo|sem|google\s*ads|meta\s*ads|social\s*media|amazon\s*seller|flipkart|meesho|e-?commerce/i,
      tip: "Basic-Medium Workload: Crisp FHD/OLED Display + Core 5/Ryzen 5 + 8GB–16GB RAM.",
      expandedQuery: "i5 8GB 512GB"
    },
    {
      name: "Tally, GST, Accounting, Trading & Business Operations",
      workload: "Basic-Medium",
      needsGpu: false,
      needs16GB: false,
      pattern: /tally|busy\s*account|marg\s*erp|zoho\s*books|quickbooks|gst|e-?invoice|e-?way|account|audit|tax|banking|financial|stock\s*market|trading|forex|crypto|advanced\s*excel|vba|power\s*query|legal|court|law\s*firm|business\s*owner|ceo|director|sales\s*exec|manager|distributor|dealer|wholesale|retail|hospital|clinic|emr/i,
      tip: "Basic-Medium Workload: 15.6\" Numeric Keypad + Core 3/5 + 8GB/16GB RAM + 512GB SSD + MS Office 2024.",
      expandedQuery: "i3 8GB 512GB Office 15.6"
    },
    {
      name: "MS Office, Education, Home & General Use",
      workload: "Basic",
      needsGpu: false,
      needs16GB: false,
      pattern: /ms\s*office|microsoft\s*office|word|excel|powerpoint|outlook|google\s*workspace|data\s*entry|documentation|pdf|teams|zoom|home\s*use|personal|browsing|ott|movies|shopping|homework|college|school|student|study|online\s*class|work\s*from\s*home|wfh|remote\s*work|travel/i,
      tip: "Basic Workload: Entry-Level Core 3 / Ryzen 3 + 8GB RAM + 512GB SSD + Office Home 2024.",
      expandedQuery: "i3 8GB 512GB Office"
    }
  ];

  function detectSoftwareProfile(q) {
    return AI_SOFTWARE_PROFILES.find((prof) => prof.pattern.test(q)) || null;
  }

  function openAiMatcherModal() {
    openModal("aiMatcherModal");
    const inp = document.getElementById("aiSpecInput");
    if (inp && !inp.value.trim()) {
      inp.focus();
    }
    runAiSpecMatchFromInputs();
  }

  function normalizeIndicDigits(str) {
    return String(str || "")
      .replace(/[\u0966-\u096F]/g, (d) => String(d.charCodeAt(0) - 0x0966))
      .replace(/[\u0AE6-\u0AEF]/g, (d) => String(d.charCodeAt(0) - 0x0AE6));
  }

  function cleanAndNormalizeAiPrompt(raw) {
    let s = normalizeIndicDigits(raw).trim();
    const typoFixes = [
      [/\bvido\b|\bvidio\b/gi, "video"],
      [/\bedeting\b|\beditting\b/gi, "editing"],
      [/\bcodding\b|\bcoading\b/gi, "coding"],
      [/\bphotoshp\b|\bphotoshap\b/gi, "photoshop"],
      [/\bvivobok\b/gi, "vivobook"],
      [/\bzenbok\b/gi, "zenbook"],
      [/\bryzn\b/gi, "ryzen"],
      [/\bintal\b/gi, "intel"],
      [/\bgrafics\b|\bgraphix\b/gi, "graphics"],
      [/\bhajar\b/gi, "hazar"],
      [/\blak\b|\blac\b/gi, "lakh"]
    ];
    typoFixes.forEach(([re, rep]) => {
      s = s.replace(re, rep);
    });
    return s.replace(/\s+/g, " ").trim();
  }

  function normalizeMultilingualAiQuery(raw) {
    let q = cleanAndNormalizeAiPrompt(raw);
    const dict = [
      [/ગેમિંગ|રમવા|गेमिंग|गेम|खेळण्यासाठी|खेळायला/gi, " gaming rtx 16gb "],
      [/કોડિંગ|પ્રોગ્રામિંગ|ડેવલપર|कोडिंग|प्रोग्रामिंग|डेवलपर/gi, " coding programming 16gb 512gb "],
      [/વીડિયો\s*એડિટિંગ|વિડિઓ|वीडियो\s*एडिटिंग|व्हिडिओ\s*एडिटिंग/gi, " video editing rtx 16gb "],
      [/ફોટોશૉપ|ફોટો\s*એડિટિંગ|फोटोशॉप|फोटो\s*एडिटिंग/gi, " photoshop 16gb oled "],
      [/ઓફિસ|ટેલી|હિસાબ|એકાઉન્ટ|ऑफिस|टैली|अकाउंटिंग|हिसाब|ऑफिससाठी/gi, " tally office accounting 8gb 512gb "],
      [/ભણવા|વિદ્યાર્થી|કોલેજ|શાળા|पढ़ाई|छात्र|कॉलेज|स्टूडेंट|अभ्यासासाठी|शिक्षण/gi, " student study office "],
      [/બિઝનેસ|દુકાન|વેપાર|बिजनेस|दुकान|व्यापार|व्यवसायासाठी/gi, " business office 512gb "],
      [/એઆઈ|મશીન\s*લર્નિંગ|एआई|मशीन\s*लर्निंग/gi, " ai machine learning rtx 16gb "],
      [/ડિઝાઇન|ઓટોકેડ|डिजाइन|ऑटोकैड/gi, " autocad design rtx 16gb "],
      [/ટચ\s*સ્ક્રીન|ટચ|टच\s*स्क्रीन|टच/gi, " touch "],
      [/પાતળું|હલકું|સ્લિમ|हल्का|पतला|स्लिम/gi, " thin light "],
      [/ડેસ્કટોપ|डेस्कटॉप/gi, " desktop "],
      [/ઓલ\s*ઇન\s*વન|ऑल\s*इन\s*वन/gi, " aio "],
      [/ધીમું|હેંગ|સ્લો|धीमा|हैं?ग|स्लो/gi, " slow hang "],
      [/ગરમ|હીટ|गरम|हीट/gi, " overheat "],
      [/બેટરી|बैटरी|बॅटरी/gi, " battery "]
    ];
    dict.forEach(([re, rep]) => {
      if (re.test(q)) q += rep;
    });
    return q;
  }

  function detectAiReplyLang(rawQ) {
    const sel = document.getElementById("aiVoiceLangSelect")?.value || "en-IN";
    if (/[\u0A80-\u0AFF]/.test(rawQ) || sel === "gu-IN") return "gu";
    if (sel === "mr-IN") return "mr";
    if (/[\u0900-\u097F]/.test(rawQ) || sel === "hi-IN") return "hi";
    return "en";
  }

  function parseAiBudgetFromText(q, explicitBudget) {
    if (explicitBudget > 0) return explicitBudget;
    const norm = normalizeIndicDigits(q).replace(/,/g, "");
    const lakhM = norm.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lac|લાખ|लाख)/i);
    if (lakhM) return Math.round(parseFloat(lakhM[1]) * 100000);
    const hazarM = norm.match(/(\d+(?:\.\d+)?)\s*(?:k|hazar|hazaar|thousand|હજાર|हजार|हज़ार)\b/i);
    if (hazarM) return Math.round(parseFloat(hazarM[1]) * 1000);
    const numM = norm.match(/\b(\d{5,6})\b/);
    if (numM) return parseInt(numM[1], 10);
    const m = norm.match(/(?:under|below|max|budget|upto|up to|mein|me|ma|madhe|मध्ये|में|માં|<)\s*(?:rs\.?|₹)?\s*(\d+(?:\.\d+)?)\s*(k)?/i);
    if (m) {
      let n = parseFloat(m[1]);
      if (m[2] || n < 500) n *= 1000;
      return Math.round(n);
    }
    return 0;
  }

  function scoreProductForAiQuery(p, q, budget) {
    if (!q && !budget) return { score: 50, reasons: ["In-Stock RHUJU Model"] };
    let score = 0;
    let maxPossible = 0;
    const reasons = [];
    const blob = [
      getOfficialDisplayTitle(p),
      p.segment,
      p.category,
      p.processor,
      p.processorBrand,
      p.ram,
      p.storage,
      p.screenSize,
      p.displayDetail,
      p.rawSpec,
      p.os,
      p.office,
      (p.tags || []).join(" ")
    ]
      .join(" ")
      .toLowerCase();

    const addRule = (matchedQuery, matchedProduct, weight, label) => {
      if (!matchedQuery) return;
      maxPossible += weight;
      if (matchedProduct) {
        score += weight;
        reasons.push(`✓ ${label}`);
      }
    };

    // CPU checks
    addRule(/\bi3\b|core\s*3|100u|1315u/i.test(q), /\bi3\b|core\s*3|100u|1315u/i.test(blob), 25, "Intel Core 3 / i3");
    addRule(/\bi5\b|core\s*5|120u|1335u|13420h/i.test(q), /\bi5\b|core\s*5|120u|1335u|13420h/i.test(blob), 25, "Intel Core 5 / i5");
    addRule(/\bi7\b|core\s*7|13620h/i.test(q), /\bi7\b|core\s*7|13620h/i.test(blob), 25, "Intel Core 7 / i7");
    addRule(/ultra\s*5/i.test(q), /ultra\s*5/i.test(blob), 28, "Core Ultra 5");
    addRule(/ultra\s*7/i.test(q), /ultra\s*7/i.test(blob), 28, "Core Ultra 7");
    addRule(/ryzen\s*3|r3\b/i.test(q), /ryzen\s*3|7320u/i.test(blob), 25, "AMD Ryzen 3");
    addRule(/ryzen\s*5|r5\b/i.test(q), /ryzen\s*5|7520u|7535/i.test(blob), 25, "AMD Ryzen 5");
    addRule(/ryzen\s*7|r7\b/i.test(q), /ryzen\s*7|7435/i.test(blob), 25, "AMD Ryzen 7");
    addRule(/snapdragon/i.test(q), /snapdragon/i.test(blob), 28, "Snapdragon X");

    // RAM & Storage
    addRule(/\b8\s*gb\b/i.test(q), Number(p.ramGB) === 8, 16, "8GB RAM");
    addRule(/\b16\s*gb\b/i.test(q), Number(p.ramGB) >= 16, 18, `${p.ramGB}GB RAM`);
    addRule(/\b512\s*gb\b/i.test(q), Number(p.storageGB) >= 512, 16, `${p.storageGB === 1024 ? "1TB" : "512GB"} SSD`);
    addRule(/\b1\s*tb\b/i.test(q), Number(p.storageGB) >= 1024, 18, "1TB SSD");

    // GPU / Gaming
    addRule(/rtx\s*2050/i.test(q), /2050/i.test(blob), 25, "RTX 2050");
    addRule(/rtx\s*3050/i.test(q), /3050/i.test(blob), 25, "RTX 3050");
    addRule(/rtx\s*4050/i.test(q), /4050/i.test(blob), 25, "RTX 4050");
    addRule(/rtx\s*4060/i.test(q), /4060/i.test(blob), 25, "RTX 4060");
    addRule(/rtx\s*5050|rtx\s*5060/i.test(q), /5050|5060/i.test(blob), 25, "RTX 50-Series");
    addRule(/gaming|tuf|rog|rtx/i.test(q), /tuf|rog|gaming|rtx/i.test(blob), 20, "Gaming Series");

    // Form Factor & Features
    addRule(/oled/i.test(q), Boolean(p.isOLED) || /oled/i.test(blob), 20, "OLED Display");
    addRule(/touch/i.test(q), Boolean(p.isTouch), 18, "Touchscreen");
    addRule(/flip|2-in-1|360/i.test(q), /flip/i.test(blob), 22, "Flip Convertible");
    addRule(/office|mso|student/i.test(q), Boolean(p.hasOffice) || /office/i.test(blob), 12, "MS Office 2024");
    addRule(/\baio\b|all[\s-]*in[\s-]*one/i.test(q), isAioProduct(p), 30, "All-in-One PC");
    addRule(/desktop|tower/i.test(q), p.deviceType === "Desktop" && !isAioProduct(p), 30, "Desktop Tower");
    addRule(/14("|inch|\s|$)/i.test(q), /14/.test(String(p.screenSize || "")), 14, '14" Display');
    addRule(/15\.6|15("|inch|\s|$)/i.test(q), /15\.6|15/.test(String(p.screenSize || "")), 14, '15.6" Display');
    addRule(/16("|inch|\s|$)/i.test(q), /16/.test(String(p.screenSize || "")), 14, '16" Display');
    addRule(/thin|light|zenbook/i.test(q), /zenbook|vivobook s/i.test(blob), 15, "Thin & Light");

    // Budget
    const priceToCheck = state.customerMode ? p.srp : p.netNlc;
    if (budget > 0) {
      maxPossible += 22;
      if (priceToCheck > 0 && priceToCheck <= budget) {
        score += 22;
        reasons.push(`✓ Within ₹${fmtPlain(budget)}`);
      } else if (priceToCheck > 0 && priceToCheck <= budget * 1.12) {
        score += 10;
        reasons.push(`~ Near Budget`);
      }
    }

    // Fallback token matching for any extra keywords (model numbers, etc.)
    const tokens = q.split(/[\s,/|]+/).filter((t) => t.length >= 2 && !/^(under|below|max|with|and|for|laptop|pc)$/i.test(t));
    if (maxPossible === 0 && tokens.length) {
      tokens.forEach((t) => {
        maxPossible += 15;
        if (blob.includes(t.toLowerCase())) {
          score += 15;
          reasons.push(`✓ ${t.toUpperCase()}`);
        }
      });
    }

    const pct = maxPossible > 0 ? Math.min(99, Math.round((score / maxPossible) * 100)) : 0;
    return { score: pct, reasons };
  }

  let aiVoiceRec = null;
  let aiVoiceMuted = false;

  function speakAiReply(text, langCode) {
    if (aiVoiceMuted || !window.speechSynthesis || !text) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      const map = { hi: "hi-IN", gu: "gu-IN", mr: "mr-IN", en: "en-IN" };
      u.lang = map[langCode] || "en-IN";
      u.rate = 1.02;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  function renderAiChatExchange() {
    const thread = document.getElementById("aiChatThread");
    if (thread) {
      thread.hidden = true;
      thread.innerHTML = "";
    }
  }

  function toggleAiVoiceInput() {
    const btn = document.getElementById("aiVoiceBtn");
    const inp = document.getElementById("aiSpecInput");
    const waveBar = document.getElementById("aiWaveformBar");
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast("Voice input not supported in this browser — please type your specs");
      return;
    }
    if (aiVoiceRec) {
      try { aiVoiceRec.stop(); } catch (_) {}
      aiVoiceRec = null;
      btn?.classList.remove("is-listening");
      if (waveBar) waveBar.hidden = true;
      if (btn) btn.title = "Speak requirement";
      return;
    }
    if (window.speechSynthesis) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    const rec = new SpeechRec();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    aiVoiceRec = rec;
    btn?.classList.add("is-listening");
    if (waveBar) waveBar.hidden = false;
    if (btn) btn.title = "Listening... tap to stop";
    rec.onresult = (ev) => {
      let transcript = "";
      let isFinal = false;
      for (let i = 0; i < ev.results.length; i++) {
        transcript += ev.results[i][0].transcript;
        if (ev.results[i].isFinal) isFinal = true;
      }
      if (inp && transcript) {
        inp.value = transcript.trim();
        runAiSpecMatchFromInputs(isFinal);
        if (isFinal) {
          toast("Voice captured & analyzed!");
        }
      }
    };
    rec.onerror = () => {
      if (waveBar) waveBar.hidden = true;
      toast("Could not hear voice clearly — try again");
    };
    rec.onend = () => {
      aiVoiceRec = null;
      btn?.classList.remove("is-listening");
      if (waveBar) waveBar.hidden = true;
      if (btn) btn.title = "Speak requirement";
    };
    rec.start();
  }

  function analyzeGlobalItRequirement(rawQ, budget, swProfile) {
    const q = String(rawQ || "");
    const needsGpu = Boolean(swProfile?.needsGpu) || /video\s*edit|premiere|after\s*effects|davinci|blender|unreal|maya|3ds\s*max|autocad|solidworks|revit|3d|gaming|rtx|cuda|stable\s*diffusion|comfyui|ollama|llm|ai\s*&?\s*ml|machine\s*learning|\bvr\b|\bar\b|lumion|d5|enscape|v-?ray/i.test(q);
    const needs16GB = needsGpu || Boolean(swProfile?.needs16GB) || /android\s*studio|docker|kubernetes|intellij|pycharm|virtual\s*box|vmware|kali|flutter|react\s*native|data\s*science|coding|program|developer|software\s*dev|web\s*dev|figma|photoshop|illustrator/i.test(q);
    const needsMultiCore = needsGpu || needs16GB || /python|docker|android|coding|video\s*edit|compile|blender|unreal|ml|data\s*science|cyber|cloud/i.test(q);
    const mentionedBrandM = q.match(/\b(hp|dell|lenovo|acer|msi|apple|macbook|samsung|surface|thinkpad)\b/i);
    const troubleshootRules = [
      { re: /slow|hang|lag|freeze/i, title: "Slow Laptop / Lag Fix", steps: "1. Check Task Manager startup apps & disable heavy background tools. 2. Ensure at least 15–20% SSD free space. 3. Upgrade RAM to 16GB DDR5 or NVMe Gen 4 SSD. 4. Update Windows & MyASUS BIOS/drivers." },
      { re: /overheat|heat|fan\s*loud|thermal/i, title: "Overheating / Thermal Fix", steps: "1. Use on a hard flat desk (avoid bed/pillow vents). 2. Clean dust from fan vents. 3. Switch MyASUS / Armoury Crate Fan Profile to Balanced/Performance. 4. Keep BIOS updated." },
      { re: /battery|drain|backup/i, title: "Battery Drain Fix", steps: "1. Enable Battery Saver & reduce screen brightness to 60–70%. 2. Close background Chrome/Docker tasks. 3. Use MyASUS Battery Care Mode (80% charge limit for longevity)." },
      { re: /wifi|wi-fi|bluetooth|network/i, title: "Wi-Fi / Bluetooth Fix", steps: "1. Run Windows Network Troubleshooter. 2. Toggle Airplane mode or restart router. 3. Reinstall Wi-Fi/BT driver via MyASUS System Update." },
      { re: /printer|scanner|print/i, title: "Printer / Peripheral Advice", steps: "Laser/InkTank printers (HP/Brother/Canon/Epson) connect via USB/Wi-Fi. For high-volume GST office billing, choose Duplex Wi-Fi InkTank or Monochrome Laser." }
    ];
    const troubleshoot = troubleshootRules.find((t) => t.re.test(q)) || null;

    const autoSpecs = [];
    if (needsMultiCore) autoSpecs.push("CPU: Intel Core 5/i5 H-Series / Core Ultra 5 or AMD Ryzen 5/7");
    else autoSpecs.push("CPU: Intel Core 3 / Ryzen 3 or Core 5");
    autoSpecs.push(needs16GB ? "RAM: 16GB+ DDR5/LPDDR5 (Essential for multitasking/containers)" : "RAM: 8GB–16GB DDR5");
    autoSpecs.push(needsGpu ? "GPU: Dedicated NVIDIA RTX 3050 / 4050+ (VRAM 4GB–8GB)" : "GPU: Integrated Intel / Radeon Graphics");
    autoSpecs.push(needsGpu || needs16GB ? "SSD: 512GB–1TB PCIe 4.0 NVMe SSD" : "SSD: 512GB PCIe NVMe SSD");
    if (budget > 0) autoSpecs.push(`Budget Target: ≤ ₹${fmtPlain(budget)} (GST Inclusive)`);

    return {
      needsGpu,
      needs16GB,
      needsMultiCore,
      mentionedBrand: mentionedBrandM ? mentionedBrandM[1].toUpperCase() : "",
      troubleshoot,
      autoSpecs
    };
  }

  function runAiSpecMatchFromInputs(shouldSpeak) {
    const wrap = document.getElementById("aiResultsWrap");
    if (!wrap) return;
    const rawQ = (document.getElementById("aiSpecInput")?.value || "").trim();
    const cleanedQ = cleanAndNormalizeAiPrompt(rawQ);
    const normQ = normalizeMultilingualAiQuery(rawQ);
    const replyLang = detectAiReplyLang(rawQ);
    const explicitBudget = parseInt(document.getElementById("aiBudgetInput")?.value || "0", 10) || 0;
    const budget = parseAiBudgetFromText(rawQ, explicitBudget);

    // Greeting / welcome two-way interaction when opened or greeted
    if (!cleanedQ && !budget) {
      const welcomeMsg = "Welcome to RHUJU Infotech AI Adviser! Tell me your work (Coding, Gaming, Video Editing, Office, Tally) and budget — I will suggest the best ASUS laptops.";
      renderAiChatExchange("", welcomeMsg);
    } else if (/^(hi|hello|hey|namaste|namaskar|kem\s*cho|kaise\s*ho)$/i.test(cleanedQ)) {
      const greetMap = {
        hi: "नमस्ते! RHUJU Infotech AI में आपका स्वागत है। बताइए आपको किस काम और बजट में ASUS लैपटॉप चाहिए?",
        gu: "નમસ્તે! RHUJU Infotech AI માં આપનું સ્વાગત છે. તમારે કયા કામ અને બજેટ માટે ASUS લેપટોપ જોઈએ છે?",
        mr: "नमस्कार! RHUJU Infotech AI मध्ये तुमचे स्वागत आहे. तुम्हाला कोणत्या कामासाठी आणि बजेटमध्ये ASUS लॅपटॉप हवा आहे?",
        en: "Hello! Welcome to RHUJU Infotech AI Adviser. What work and budget are you looking for?"
      };
      const gText = greetMap[replyLang] || greetMap.en;
      renderAiChatExchange(cleanedQ, gText);
      if (shouldSpeak === true) speakAiReply(gText, replyLang);
    }
    const swProfile = detectSoftwareProfile(normQ);
    const req = analyzeGlobalItRequirement(normQ, budget, swProfile);
    const effectiveQ = swProfile ? `${normQ} ${swProfile.expandedQuery}` : normQ;

    const pool = state.products.filter((p) => p.deviceType !== "Accessories");
    const ranked = pool
      .map((p) => {
        const res = scoreProductForAiQuery(p, effectiveQ, budget);
        let score100 = res.score || 60;
        const hasDedicatedGpu = p.gpu && p.gpu !== "-" && !/uma|integrated/i.test(p.gpu);
        const ramNum = Number(p.ramGB) || 8;
        const storNum = Number(p.storageGB) || 512;

        // Workload-weighted adjustments & critical requirement guards (Section 15)
        if (req.needs16GB && ramNum >= 16) score100 += 12;
        if (req.needs16GB && ramNum < 16) score100 -= 22;
        if (req.needsGpu && hasDedicatedGpu) score100 += 18;
        if (req.needsGpu && !hasDedicatedGpu) score100 -= 28;
        if (/h\b|hx|hs|ultra/i.test(p.processor || "") && req.needsMultiCore) score100 += 8;
        if (storNum >= 1024) score100 += 4;
        if (p.isOLED && /photoshop|figma|ui|video|oled/i.test(normQ)) score100 += 8;
        if (budget > 0) {
          const pr = state.customerMode ? p.srp : p.netNlc;
          if (pr > 0 && pr <= budget) {
            score100 += 16;
          } else if (pr > budget * 1.12) {
            score100 -= 38;
          } else {
            score100 -= 12;
          }
        }
        score100 = Math.max(20, Math.min(99, Math.round(score100)));
        return { p, score: score100, reasons: res.reasons, hasDedicatedGpu };
      })
      .filter((x) => (effectiveQ || budget ? x.score >= 30 : true))
      .sort((a, b) => {
        const sortMode = document.getElementById("aiSortSelect")?.value || "best";
        const pa = state.customerMode ? (a.p.srp || 0) : (a.p.netNlc || 0);
        const pb = state.customerMode ? (b.p.srp || 0) : (b.p.netNlc || 0);
        if (sortMode === "low-high") return pa - pb || b.score - a.score;
        if (sortMode === "high-low") return pb - pa || b.score - a.score;
        return b.score - a.score || pa - pb;
      });

    if (!ranked.length) {
      wrap.innerHTML = `<div class="bag-empty"><h3>No exact match found in current stock</h3><p>Try typing a software name like <strong>Photoshop</strong>, <strong>Python + Docker + Video Editing</strong>, <strong>AutoCAD</strong>, or increase budget.</p></div>`;
      return;
    }

    // Pick 3 Strategic Options (Section 23: Best Budget, Best Value for Money, Best Performance)
    const topCandidates = ranked.slice(0, 10);
    const byPriceAsc = [...topCandidates].sort((a, b) => (a.p.netNlc || 0) - (b.p.netNlc || 0));
    const optBudget = byPriceAsc[0];
    const optPerf = ranked[0];
    const optValue =
      topCandidates.find((x) => x.p.id !== optBudget.p.id && x.p.id !== optPerf.p.id) ||
      topCandidates[Math.min(1, topCandidates.length - 1)];

    const threeOptions = [];
    const seen = new Set();
    [
      { item: optBudget, label: "OPTION 1: BEST BUDGET", cls: "ai-tier-badge--budget" },
      { item: optValue, label: "OPTION 2: BEST VALUE FOR MONEY", cls: "ai-tier-badge--best" },
      { item: optPerf, label: "OPTION 3: BEST PERFORMANCE", cls: "ai-tier-badge--pro" }
    ].forEach((entry) => {
      if (entry.item && !seen.has(entry.item.p.id)) {
        seen.add(entry.item.p.id);
        threeOptions.push(entry);
      }
    });
    ranked.forEach((x) => {
      if (threeOptions.length < 3 && !seen.has(x.p.id)) {
        seen.add(x.p.id);
        threeOptions.push({ item: x, label: `OPTION ${threeOptions.length + 1}: RECOMMENDED`, cls: "ai-tier-badge--best" });
      }
    });

    const guideHtml = "";
    const brandCompareHtml = "";

    if (cleanedQ && !/^(hi|hello|hey|namaste|namaskar|kem\s*cho|kaise\s*ho)$/i.test(cleanedQ) && threeOptions.length) {
      const topPick = threeOptions[1]?.item?.p || threeOptions[0].item.p;
      const topPrice = fmtPlain(state.customerMode ? topPick.srp : topPick.netNlc);
      const replyMap = {
        hi: `आपके लिए सबसे बेहतरीन ASUS विकल्प: ${getOfficialDisplayTitle(topPick)} (₹${topPrice}/-)। नीचे 3 बेस्ट ऑप्शन और कोटेशन देखें।`,
        gu: `તમારા માટે સૌથી શ્રેષ્ઠ ASUS વિકલ્પ: ${getOfficialDisplayTitle(topPick)} (₹${topPrice}/-)। નીચે 3 બેસ્ટ ઓપ્શન અને કોટેશન જુઓ.`,
        mr: `तुमच्यासाठी सर्वोत्तम ASUS पर्याय: ${getOfficialDisplayTitle(topPick)} (₹${topPrice}/-)। खाली 3 बेस्ट पर्याय आणि कोटेशन पहा.`,
        en: `Top ASUS recommendation for you: ${getOfficialDisplayTitle(topPick)} at ₹${topPrice}/-. Check all 3 options & quotation below.`
      };
      const botText = replyMap[replyLang] || replyMap.en;
      renderAiChatExchange(cleanedQ, botText);
      if (shouldSpeak === true) speakAiReply(botText, replyLang);
    }

    const troubleshootHtml = req.troubleshoot
      ? `<div class="ai-troubleshoot-card"><strong>🛠️ ${escapeHtml(req.troubleshoot.title)}:</strong> ${escapeHtml(req.troubleshoot.steps)}</div>`
      : "";

    const buildFinalQuotationText = () => {
      const lines = [
        `*${CFG.companyName || "RHUJU INFOTECH"} — AI IT ADVISER QUOTATION*`,
        rawQ ? `Requirement: ${rawQ}` : "Requirement: General ASUS Recommendation",
        `Recommended Spec: ${req.autoSpecs.join(" | ")}`,
        ""
      ];
      threeOptions.forEach(({ item: { p, score }, label }) => {
        const priceLine = state.customerMode
          ? `Retail SRP: ₹${fmtPlain(p.srp)}/- (GST Incl.)`
          : `Net NLC: ₹${fmtPlain(p.netNlc)}/- | Billing: ₹${fmtPlain(getBillingWithBag(p))}/- | Act: ₹${fmtPlain(p.activationOffer)}/- | SRP: ₹${fmtPlain(p.srp)}/-`;
        lines.push(
          `*${label}* (${score}/100 Score)`,
          `*${getOfficialDisplayTitle(p)}* (PN: ${p.partNumber})`,
          `${buildShortSpecLines(p).join(" | ")}`,
          priceLine,
          "────────────────────"
        );
      });
      lines.push(`Authorized South Gujarat ASUS Distributor • Call/WA: +91 90161 73099`);
      return lines.join("\n");
    };

    wrap.innerHTML = `
      ${troubleshootHtml}
      ${guideHtml}
      ${brandCompareHtml}
      <div class="ai-quote-toolbar">
        <span class="ai-results-head" style="margin:0;">3-Option ASUS Recommendation (In-Stock Only)</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-secondary" id="aiCopyQuoteBtn">Copy Final Quotation</button>
          <a class="btn btn-sm btn-green" id="aiWaQuoteBtn" href="${escapeHtml(buildWhatsAppShareHref(buildFinalQuotationText()))}" target="_blank" rel="noopener noreferrer">WhatsApp Quotation ↗</a>
        </div>
      </div>
      ${threeOptions
        .map(({ item: { p, score, reasons, hasDedicatedGpu }, label, cls }) => {
          const title = getOfficialDisplayTitle(p);
          const upg = p.ramConfig && /dual|2\s*slot|up/i.test(p.ramConfig) ? "RAM & SSD Upgradeable" : "M.2 NVMe SSD Slot";
          const adv = [
            hasDedicatedGpu ? `Dedicated ${p.gpu} for rendering/AI` : "Efficient integrated graphics & battery",
            p.isOLED ? "Vibrant OLED Color Accuracy" : (p.hasOffice ? "Office 2024 + M365 Included" : "MIL-STD 810H Build"),
            `In-Stock Ready Dispatch (GST Included)`
          ].join(" • ");
          const dis = hasDedicatedGpu ? "Heavier gaming chassis (~2.2 kg)" : (Number(p.ramGB) < 16 && req.needs16GB ? "8GB RAM — upgrade to 16GB for heavy Docker/VM" : "Integrated GPU (not for heavy 3D/AAA gaming)");
          const verdict = score >= 80 ? "Highly recommended — matches all core workload specs cleanly." : "Solid reliable option within budget; check RAM/GPU note above.";
          const priceHtml = state.customerMode
            ? `<span class="ai-price-main">Retail SRP: <strong>${fmtINR(p.srp)}</strong> (GST Incl.)</span>`
            : `<span class="ai-price-main">Net NLC: <strong>₹${fmtPlain(p.netNlc)}/-</strong> ${renderBagIconPill(p, false)}</span>
               <span class="ai-price-sub">Billing: ₹${fmtPlain(getBillingWithBag(p))}/- • Act: ₹${fmtPlain(p.activationOffer)}/- • SRP: ₹${fmtPlain(p.srp)}/-</span>`;
          return `
            <div class="ai-match-card">
              <div class="ai-match-card__top">
                <div>
                  <span class="ai-tier-badge ${cls}">${label}</span>
                  <span class="ai-match-badge">Score: ${score}/100</span>
                  <strong class="ai-match-title">${escapeHtml(title)}</strong>
                </div>
                <span class="card-pn mono">${escapeHtml(p.partNumber)}</span>
              </div>
              <div class="ai-match-specs"><strong>Specs:</strong> ${escapeHtml(buildShortSpecLines(p).join(" • "))}</div>
              ${renderFeatureSymbols(p)}
              ${reasons.length ? `<div class="ai-reason-row">${reasons.map((r) => `<span class="ai-reason-tag">${escapeHtml(r)}</span>`).join("")}</div>` : ""}
              <div class="ai-match-footer">
                <div class="ai-match-price">${priceHtml}</div>
                <div class="ai-match-actions">
                  <button type="button" class="btn btn-sm btn-primary" data-ai-add="${escapeHtml(p.id)}">+ Punch Order</button>
                  <button type="button" class="btn btn-sm btn-secondary" data-ai-detail="${escapeHtml(p.id)}">Specs</button>
                  <a class="btn btn-sm btn-green" href="${escapeHtml(buildWhatsAppShareHref(buildDealerFormatText(p, state.customerMode)))}" target="_blank" rel="noopener noreferrer">Share</a>
                </div>
              </div>
            </div>
          `;
        })
        .join("")}
    `;

    document.getElementById("aiCopyQuoteBtn")?.addEventListener("click", () => {
      copyText(buildFinalQuotationText(), "3-Option AI Quotation copied!");
    });
    wrap.querySelectorAll("[data-ai-add]").forEach((btn) => {
      btn.addEventListener("click", () => addToBag(btn.dataset.aiAdd, 1));
    });
    wrap.querySelectorAll("[data-ai-detail]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeModal("aiMatcherModal");
        openDetailModal(btn.dataset.aiDetail);
      });
    });
  }

  function initMobileGreenSwitcher() {
    const allowed = ["mint", "matcha", "emerald", "sage", "pistachio"];
    const labels = {
      mint: "1. Mint Leaf",
      matcha: "2. Matcha Glass",
      emerald: "3. Emerald Pop",
      sage: "4. Sage Breeze",
      pistachio: "5. Pistachio Candy"
    };
    const params = new URLSearchParams(window.location.search);
    const paramMui = (params.get("mui") || "").toLowerCase();
    const initialMui = allowed.includes(paramMui) ? paramMui : "mint";

    const applyMui = (mui, showMsg) => {
      const next = allowed.includes(mui) ? mui : "mint";
      document.documentElement.setAttribute("data-mobile-ui", next);
      localStorage.setItem("rhujhu_mobile_green", next);
      document.querySelectorAll("[data-mui-choice]").forEach((btn) => {
        btn.classList.toggle("is-active", btn.dataset.muiChoice === next);
      });
      if (showMsg) toast(`Mobile Green Sample: ${labels[next] || next} ✨`);
    };

    applyMui(initialMui, false);
    document.querySelectorAll("[data-mui-choice]").forEach((btn) => {
      btn.addEventListener("click", () => applyMui(btn.dataset.muiChoice, true));
    });

    // World-class B2B mobile floating PO bar
    const poBar = document.getElementById("mobileFloatingPoBar");
    if (poBar) poBar.addEventListener("click", () => openDrawer("bagDrawer"));

    // Auto PWA Install Prompt for anyone opening the link
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const installBanner = document.getElementById("pwaInstallBanner");
    const installBtn = document.getElementById("pwaInstallBtn");
    const installClose = document.getElementById("pwaInstallClose");
    let deferredInstallPrompt = null;

    if (!isStandalone && installBanner) {
      window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        if (!sessionStorage.getItem("rhuju_pwa_dismissed")) {
          installBanner.hidden = false;
        }
      });
      installBtn?.addEventListener("click", async () => {
        if (deferredInstallPrompt) {
          deferredInstallPrompt.prompt();
          const choice = await deferredInstallPrompt.userChoice;
          deferredInstallPrompt = null;
          installBanner.hidden = true;
          if (choice?.outcome === "accepted") toast("RHUJU ASUS App Installing...");
        } else {
          toast("Browser menu (⋮) → Install App / Add to Home Screen");
          installBanner.hidden = true;
        }
      });
      installClose?.addEventListener("click", () => {
        sessionStorage.setItem("rhuju_pwa_dismissed", "1");
        installBanner.hidden = true;
      });
      window.addEventListener("appinstalled", () => {
        installBanner.hidden = true;
        deferredInstallPrompt = null;
      });
    }
  }

  // Boot (15s Enterprise Pan-India Welcome Wallpaper + Skip button)
  const splashEl = document.getElementById("appSplash");
  if (splashEl) {
    const closeSplash = () => {
      splashEl.classList.add("is-done");
      setTimeout(() => splashEl.remove(), 480);
    };
    document.getElementById("appSplashSkipBtn")?.addEventListener("click", closeSplash);
    setTimeout(closeSplash, 15000);
  }
  document.documentElement.setAttribute("data-ui", "tailadmin");
  initMobileGreenSwitcher();
  initBranding();
  initHeroSlider();
  initGoogleSignIn();
  updateKPIs();
  populateQuickFilterOptions();
  renderSegmentTabs();
  renderCatalog();
  bindEvents();
  handleDeepLink();
  runOpeningSnowfall();

  if (CFG.autoSyncOnLoad) {
    syncFromSheet(false);
  }
})();
