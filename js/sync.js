/**
 * Live Google Sheet CSV Sync & Parser for RHUJHU Infotech Dealer Portal
 * Falls back cleanly to snapshot data when the sheet is private or offline.
 */
(function () {
  function parseCSV(text) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (c === '"' && next === '"') {
          field += '"';
          i++;
        } else if (c === '"') {
          inQuotes = false;
        } else {
          field += c;
        }
      } else {
        if (c === '"') {
          inQuotes = true;
        } else if (c === ",") {
          row.push(field);
          field = "";
        } else if (c === "\n" || (c === "\r" && next === "\n")) {
          if (c === "\r") i++;
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else if (c === "\r") {
          row.push(field);
          rows.push(row);
          row = [];
          field = "";
        } else {
          field += c;
        }
      }
    }
    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.trim().replace(/^\uFEFF/, ""));
    return rows.slice(1).map((cols) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = (cols[idx] || "").trim();
      });
      return obj;
    });
  }

  function parseNum(val) {
    if (val === null || val === undefined) return 0;
    const cleaned = String(val).replace(/[^\d.-]/g, "");
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? Math.round(n) : 0;
  }

  function parseSpec(raw, segment) {
    const parts = raw.split("/").map((p) => p.trim()).filter(Boolean);
    let processor = "";
    let evo = false;
    let ram = "";
    let storage = "";
    let screenSize = "";
    let displayDetail = "";
    let color = "";
    let fingerprint = false;
    let backlitKB = false;
    let office = "";
    const accessories = [];

    for (const p of parts) {
      const pl = p.toLowerCase();
      if (pl === "evo") {
        evo = true;
      } else if (/ryzen|r7-|r5-|r3-|intel core|snapdragon/.test(pl)) {
        processor = p.replace(/™/g, "").replace(/\s+/g, " ").trim();
      } else if (/(ddr|lpddr)/.test(pl) && !ram) {
        ram = p.replace(/\s+/g, " ").trim();
      } else if (/(ssd|pcie)/.test(pl) && !storage) {
        storage = p.replace(/®/g, "").replace(/\s+/g, " ").trim();
      } else if (/^\d+(\.\d+)?-inch$/.test(pl)) {
        screenSize = p.replace("-inch", '"');
      } else if (/(fhd|wuxga|oled)/.test(pl) && !displayDetail) {
        displayDetail = p.replace(/\s+/g, " ").trim();
      } else if (pl.includes("fingerprint")) {
        fingerprint = true;
      } else if (pl.includes("backlit")) {
        backlitKB = true;
      } else if (/(office|mso|m365)/.test(pl)) {
        office = p.replace(/\s+/g, " ").trim();
      } else if (pl.includes("stylus")) {
        accessories.push("Stylus Pen");
      } else if (pl.includes("sleeve")) {
        accessories.push("Protective Sleeve");
      } else if (!color && /(silver|grey|gray|black|blue|terracotta|terra cotta)/.test(pl)) {
        color = p;
      }
    }

    let procClean = processor;
    let procBrand = "Other";
    if (/intel/i.test(procClean)) {
      procBrand = /ultra/i.test(procClean) ? "Intel Core Ultra" : "Intel Core";
      procClean = procClean
        .replace(/INTEL /gi, "Intel ")
        .replace(/CORE /gi, "Core ")
        .replace(/ULTRA /gi, "Ultra ");
    } else if (/ryzen|r7-/i.test(procClean)) {
      procBrand = "AMD Ryzen";
      procClean = procClean
        .replace(/AMD RYZEN /gi, "AMD Ryzen ")
        .replace(/AMD R7-7840HS/gi, "AMD Ryzen 7 7840HS");
    } else if (/snapdragon/i.test(procClean)) {
      procBrand = "Snapdragon X";
      procClean = procClean.replace(/SNAPDRAGON X /gi, "Snapdragon X ");
    }

    const ramGB = /16/.test(ram) ? 16 : /8/.test(ram) ? 8 : 0;
    const ramType = /LPDDR5X/i.test(ram) ? "LPDDR5X" : /LPDDR5/i.test(ram) ? "LPDDR5" : "DDR5";
    const ramConfig = /8\*2|8G\+8G/i.test(ram)
      ? "Dual-Channel (8GB×2)"
      : /ON BD/i.test(ram)
      ? "Onboard"
      : "Standard";

    const storageGB = /1TB/i.test(storage) ? 1024 : /512/.test(storage) ? 512 : /256/.test(storage) ? 256 : 0;
    const storageGen = /4\.0|G4/i.test(storage) ? "PCIe 4.0" : /3\.0/.test(storage) ? "PCIe 3.0" : "PCIe";
    const storageLabel = storageGB === 1024 ? "1TB" : `${storageGB}GB`;

    const isOLED = /OLED/i.test(displayDetail);
    const isTouch = /TOUCH/i.test(displayDetail) && !/NON-TOUCH/i.test(displayDetail);
    const resShort = /WUXGA/i.test(displayDetail) ? "WUXGA" : "FHD";
    const resolution = resShort === "WUXGA" ? "WUXGA (1920×1200)" : "FHD (1920×1080)";
    const nitsMatch = displayDetail.match(/(\d+)\s*NITS/i);
    const brightness = nitsMatch ? `${nitsMatch[1]} nits${/HDR/i.test(displayDetail) ? " HDR" : ""}` : "";
    const gamutMatch = displayDetail.match(/(DCI-P3:\s*\d+%|NTSC:\s*\d+%)/i);
    const colorGamut = gamutMatch ? gamutMatch[1].replace(":", " ").trim() : "";

    const colorClean = color.trim().replace(/^[0-9][A-Z]-/i, "").trim();
    const cl = colorClean.toLowerCase();
    let colorName = colorClean || "Cool Silver";
    let colorHex = "#94A3B8";
    if (cl.includes("grey green")) { colorName = "Grey Green"; colorHex = "#5E6B64"; }
    else if (cl.includes("mixed black")) { colorName = "Mixed Black"; colorHex = "#23272F"; }
    else if (cl.includes("matte gray") || cl.includes("matt grey")) { colorName = "Matte Gray"; colorHex = "#525866"; }
    else if (cl.includes("foggy silver")) { colorName = "Foggy Silver"; colorHex = "#C8CDD3"; }
    else if (cl.includes("cool silver")) { colorName = "Cool Silver"; colorHex = "#BFC6CE"; }
    else if (cl.includes("quiet blue")) { colorName = "Quiet Blue"; colorHex = "#263954"; }
    else if (cl.includes("terracotta") || cl.includes("terra cotta")) { colorName = "Terracotta"; colorHex = "#C26D5A"; }

    const segL = segment.toLowerCase();
    const cnL = colorName.toLowerCase();
    let image = "images/vivobook-15-cool-silver.jpg";
    if (segL.includes("zenbook")) image = "images/zenbook-14-foggy-silver.jpg";
    else if (segL.includes("flip")) image = "images/vivobook-flip-stylus.jpg";
    else if (segL.includes("s14") || segL.includes("s16")) {
      image = cnL.includes("gray") ? "images/vivobook-s-matte-gray.jpg" : "images/vivobook-s-cool-silver.jpg";
    } else if (segL.includes("go")) {
      if (cnL.includes("green")) image = "images/vivobook-go-grey-green.jpg";
      else if (cnL.includes("black")) image = "images/vivobook-go-mixed-black.jpg";
      else image = "images/vivobook-go-cool-silver.jpg";
    } else if (segL.includes("16")) {
      image = cnL.includes("blue") ? "images/vivobook-16-quiet-blue.jpg" : "images/vivobook-16-cool-silver.jpg";
    } else {
      if (cnL.includes("terracotta")) image = "images/vivobook-15-terracotta.jpg";
      else if (cnL.includes("blue")) image = "images/vivobook-15-quiet-blue.jpg";
      else image = "images/vivobook-15-cool-silver.jpg";
    }

    const kb = /1-Zone RGB|4-Zone RGB|Per-Key RGB/i.test(raw)
      ? "RGB Backlit KB"
      : backlitKB
      ? "Backlit Keyboard"
      : /WL.*KB/i.test(raw)
      ? "Wireless Keyboard"
      : /Wired KB|USB KB/i.test(raw)
      ? "Wired Keyboard"
      : "Standard Chiclet KB";

    const mouse = /WL.*Mouse|WL KB\+WL Mouse/i.test(raw)
      ? "Wireless Mouse"
      : /Wired Mouse|USB.*Mouse/i.test(raw)
      ? "Wired Mouse"
      : "Touchpad";

    let gpu = "Integrated Graphics";
    const gpuMatch = raw.match(/(RTX\s*\d{4}\s*(?:Ti|Super|S)?|GTX\s*\d{4}\s*(?:Ti|Super|S)?)/i);
    if (gpuMatch) gpu = gpuMatch[1].replace(/\s+/g, " ").toUpperCase();
    else if (/ultra/i.test(procClean)) gpu = "Intel Arc / Integrated";
    else if (/ryzen/i.test(procClean)) gpu = "AMD Radeon Graphics";
    else if (/snapdragon/i.test(procClean)) gpu = "Qualcomm Adreno GPU";
    else if (/intel/i.test(procClean)) gpu = "Intel Graphics";

    return {
      processor: procClean,
      processorBrand: procBrand,
      gpu,
      keyboard: kb,
      mouse,
      evo,
      ram: `${ramGB}GB ${ramType}`,
      ramGB,
      ramType,
      ramConfig,
      storage: `${storageLabel} ${storageGen} SSD`,
      storageGB,
      storageGen,
      screenSize,
      resolution,
      resShort,
      panel: isOLED ? "OLED" : "IPS-level Anti-Glare",
      isOLED,
      isTouch,
      brightness,
      colorGamut,
      displayShort: `${screenSize} ${resShort} ${isOLED ? "OLED" : "Anti-Glare"}${isTouch ? " Touch" : ""}`,
      colorName,
      colorHex,
      fingerprint,
      backlitKB,
      os: "Windows 11 Home",
      office: office ? (/2024|24/.test(office) ? "Office Home 2024 + M365 Basic" : office) : "Not Included",
      hasOffice: Boolean(office),
      accessories,
      image,
      rawSpec: raw.replace(/\s+/g, " ").trim()
    };
  }

  function resolveBagExtra(segment, model, rawSpec, sheetBagVal) {
    if (sheetBagVal > 0) return sheetBagVal;
    const s = `${segment} ${model}`.toUpperCase();
    if (/CDT|GDT|AIO|DESKTOP/.test(s)) return 0;
    if (/ROG|STRIX|ZEPHYRUS|SCAR|^G\d{3}|^GA\d{3}|^GU\d{3}|^GX\d{3}/.test(s)) return 1300;
    if (/TUF|^FA\d{3}|^FX\d{3}/.test(s)) return 1100;
    if (/V16|V3607|S14|S16|S3407|S3607|FLIP|TP3407|ZENBOOK|UX\d{4}|UM\d{4}/.test(s)) return 1100;
    return 750;
  }

  function convertRowsToPayload(rows, sheetId) {
    const products = [];
    rows.forEach((row, idx) => {
      const seg = (row["Segment"] || "").trim();
      const model = (row["Model Name"] || "").trim();
      if (!seg || !model) return;
      const pn = (row["Part Number"] || "").trim();
      const rawSpec = (row["Specification"] || "").trim();
      const srp = parseNum(row["SRP"]);
      const billing = parseNum(row["BILLING PRICE GST INCLUDED"]);
      const rawBag = parseNum(row["BAG EXTRA"] || row["BAG EXTRA "]);
      const bag = resolveBagExtra(seg, model, rawSpec, rawBag);
      const activation = parseNum(row["ACTIVATION OFFER"]);
      const nlc = parseNum(row["NET NLC GST INCLUDED"]) || billing + bag - activation;
      const validity = (row["ACTIVATION VALID DATE"] || row["ACTIVATION VALID DATE "] || "").trim();

      const billingDiscount = srp - billing;
      const billingDiscountPct = srp ? Math.round((billingDiscount / srp) * 1000) / 10 : 0;
      const totalMargin = srp - nlc;
      const totalMarginPct = srp ? Math.round((totalMargin / srp) * 1000) / 10 : 0;
      const activationPct = billing ? Math.round((activation / billing) * 1000) / 10 : 0;
      const codeMatch = validity.match(/\(([^)]+)\)/);
      const schemeCode = codeMatch ? codeMatch[1] : "";
      const schemeDates = validity.includes("1st Jan") ? "1st Jan - 15th Jan" : validity;
      const schemeName = validity.includes("New Year") ? "New Year Deals - Activation Support" : validity;
      const spec = parseSpec(rawSpec, seg);

      const tags = [];
      if (totalMarginPct >= 20) tags.push("Super Margin");
      else if (totalMarginPct >= 15) tags.push("High Margin");
      if (activation >= 15000) tags.push("Mega Activation");
      if (spec.isOLED) tags.push("OLED Display");
      if (spec.isTouch) tags.push("Touchscreen");
      if (spec.evo) tags.push("Intel Evo");
      if (spec.processorBrand.includes("Snapdragon")) tags.push("Copilot+ AI");
      if (spec.processorBrand.includes("Ultra")) tags.push("AI Ready");
      if (spec.accessories.length) tags.push(...spec.accessories);

      const stockMap = window.__STOCK_MAP__ || {};
      const stockQty = Number(stockMap[model.toUpperCase()]) || 0;

      products.push({
        id: pn || `SKU-${idx + 1}`,
        segment: seg,
        model,
        partNumber: pn,
        title: `ASUS ${seg} (${model})`,
        stockQty,
        inStock: stockQty > 0,
        srp,
        billingPrice: billing,
        billingDiscount,
        billingDiscountPct,
        bagExtra: bag,
        activationOffer: activation,
        activationPct,
        netNlc: nlc,
        totalMargin,
        totalMarginPct,
        schemeCode,
        schemeName,
        schemeDates,
        validityRaw: validity,
        tags,
        ...spec
      });
    });

    if (!products.length) return null;
    const segments = [...new Set(products.map((p) => p.segment))];
    return {
      meta: {
        title: "ASUS LAPTOP — Daily Dealer Price List",
        sheetId,
        lastSynced: new Date().toISOString(),
        schemeCode: products[0].schemeCode,
        schemeName: products[0].schemeName,
        schemeDates: products[0].schemeDates,
        totalModels: products.length,
        segments
      },
      products
    };
  }

  window.SheetSync = {
    async fetchLivePayload(config) {
      if (!config || (!config.publishedCsvUrl && !config.googleSheetId)) {
        return { ok: false, reason: "no-config" };
      }
      const csvUrl =
        config.publishedCsvUrl ||
        `https://docs.google.com/spreadsheets/d/${config.googleSheetId}/export?format=csv&gid=${config.googleSheetGid || "0"}`;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(csvUrl, { signal: controller.signal, cache: "no-store" });
        clearTimeout(timer);
        if (!res.ok) return { ok: false, reason: `http-${res.status}` };
        const csvText = await res.text();
        if (!csvText || !csvText.includes("Model Name")) {
          return { ok: false, reason: "invalid-csv" };
        }
        const rows = parseCSV(csvText);
        const payload = convertRowsToPayload(rows, config.googleSheetId);
        if (!payload) return { ok: false, reason: "empty" };
        return { ok: true, payload };
      } catch (err) {
        clearTimeout(timer);
        return { ok: false, reason: err.name === "AbortError" ? "timeout" : "network-or-private" };
      }
    }
  };
})();
