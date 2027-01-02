import fs from "node:fs";
import path from "node:path";

const SHEET_ID = process.env.SHEET_ID || "1XPeRm8XmYhAsTZY780Ig-7KQ4EkqX3ElwlG8cVBsXzw";
const ROOT = process.cwd();
const PROD_JSON = path.join(ROOT, "data", "products.json");
const PROD_JS = path.join(ROOT, "data", "products-data.js");

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (c === '"' && next === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else {
      if (c === '"') inQuotes = true;
      else if (c === ",") { row.push(field); field = ""; }
      else if (c === "\n" || (c === "\r" && next === "\n")) {
        if (c === "\r") i++;
        row.push(field); rows.push(row); row = []; field = "";
      } else if (c === "\r") {
        row.push(field); rows.push(row); row = []; field = "";
      } else field += c;
    }
  }
  if (field.length > 0 || row.length > 0) { row.push(field); rows.push(row); }
  return rows;
}

const parseNum = (v) => {
  const n = parseFloat(String(v || "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

const getBagExtra = (seg, chassis, model, cat) => {
  const txt = `${seg} ${chassis} ${model} ${cat}`;
  if (/DT|Desktop|AIO|All-in-One|Ally|Monitor/i.test(txt)) return 0;
  if (/ROG/i.test(txt)) return 1300;
  if (/V16|Vivobook S|Flip|Zenbook|TUF|Gaming|ProArt|Creator/i.test(txt)) return 1100;
  if (/Vivobook/i.test(txt)) return 750;
  return 0;
};

async function fetchTab(gid) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${gid}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for gid=${gid}`);
  const txt = await res.text();
  if (txt.trim().startsWith("<")) throw new Error(`Sheet is private (HTML login returned) for gid=${gid}`);
  return parseCSV(txt);
}

async function main() {
  const rootObj = JSON.parse(fs.readFileSync(PROD_JSON, "utf8"));
  const list = [...(rootObj.products || [])];
  const byPn = new Map();
  for (const item of list) {
    if (item.partNumber) byPn.set(item.partNumber.trim().toUpperCase(), item);
  }

  let updated = 0;
  let added = 0;

  const actRows = await fetchTab(0);
  for (let i = 1; i < actRows.length; i++) {
    const r = actRows[i];
    if (r.length < 14) continue;
    const pn = String(r[4] || "").trim().toUpperCase();
    if (!/^90[A-Z0-9\-]{6,}$/.test(pn)) continue;
    const cat = String(r[0] || "").trim();
    const seg = String(r[1] || "").trim();
    const chassis = String(r[2] || "").trim();
    const model = String(r[3] || "").trim();
    const spec = String(r[5] || "").trim();
    const mrp = Math.round(parseNum(r[6]));
    const t2Margin = parseNum(r[7]);
    const t2Dbp = Math.round(parseNum(r[8]));
    let srp = Math.round(parseNum(r[9]));
    if (srp <= 0) srp = mrp;
    const supDbp = Math.round(parseNum(r[11]));
    const supOnSrp = Math.round(parseNum(r[12]));
    const cn = Math.round(parseNum(r[13]));
    const period = String(r[14] || "1st Jan - 15th Jan").trim();
    const evName = String(r[15] || "").trim();

    const bag = getBagExtra(seg, chassis, model, cat);
    const billBase = Math.round(t2Dbp * 1.18);
    const billPrice = billBase + bag;
    const actOffer = Math.round(cn * 1.18);
    const netNlc = billPrice - actOffer;
    const totMargin = srp - netNlc;
    const totMarginPct = srp > 0 ? Math.round((totMargin / srp) * 1000) / 10 : 0;

    if (byPn.has(pn)) {
      const ex = byPn.get(pn);
      if (ex.netNlc !== netNlc || ex.srp !== srp || ex.billingPrice !== billPrice) {
        Object.assign(ex, {
          mrp, srp, t2Dbp, cnToPartner: cn,
          billingBase: billBase, billingPrice: billPrice,
          activationOffer: actOffer, netNlc,
          totalMargin: totMargin, totalMarginPct: totMarginPct,
          schemeDates: period, eventName: evName
        });
        updated++;
      }
    } else {
      const isDt = /DT|AIO/i.test(cat) || /Desktop|AIO|All-in-One/i.test(chassis);
      const ramGB = /32\s*G/i.test(spec) ? 32 : /16\s*G/i.test(spec) ? 16 : 8;
      const storGB = /1\s*TB|1T/i.test(spec) ? 1024 : 512;
      const gpuM = spec.match(/(RTX\s*\d{4}[^/]*)/i);
      const bagLabel = bag === 1300 ? "ROG Bag (₹1,300)" : bag === 1100 ? "Premium Bag (₹1,100)" : bag === 750 ? "Vivobook Bag (₹750)" : "No Bag";
      const obj = {
        id: `p-${pn.toLowerCase()}-${list.length + 1}`,
        cat,
        deviceType: isDt ? "Desktop" : "Laptop",
        segment: chassis || seg,
        chassis, model, partNumber: pn,
        processor: spec.split("/")[0].trim(),
        ram: `${ramGB}GB`, ramGB, ramConfig: "",
        storage: storGB === 1024 ? "1TB PCIe SSD" : "512GB PCIe SSD", storageGB: storGB,
        screenSize: (spec.match(/(\d{2}\.?\d?)"/) || [])[1] ? `${spec.match(/(\d{2}\.?\d?)"/)[1]}"` : '16.0"',
        resolution: /3K|4K|WQXGA/i.test(spec) ? "3K/QHD+" : "FHD+",
        panel: /OLED/i.test(spec) ? "OLED" : "IPS / Anti-Glare",
        brightness: (spec.match(/(\d{3}\s*nits)/i) || [])[1] || "300nits",
        colorGamut: "",
        gpu: gpuM ? gpuM[1].trim() : "-",
        os: "Win 11 Home",
        office: /MSO|OFFICE HOME/i.test(spec) ? "MS Office H&S + M365" : "No MSO",
        backlitKB: /Backlit/i.test(spec),
        fingerprint: false, evo: false, battery: "",
        colorName: "Original", colorHex: "#334155",
        accessories: [bagLabel], bagName: bagLabel, bagPrice: bag, bagExtra: bag,
        mrp, srp, t2MarginPct: t2Margin, t2Dbp,
        supportedSrp: srp, supportedDbp: supDbp, supportOnSrp: supOnSrp,
        cnToPartner: cn, billingBase: billBase, billingPrice: billPrice,
        activationOffer: actOffer, netNlc,
        totalMargin: totMargin, totalMarginPct: totMarginPct,
        schemeDates: period, eventName: evName,
        rawSpec: spec, tags: ["New Year Deal"], dealerShortSpec: spec,
        officialUrl: "https://www.asus.com/in/", officialMatchType: "Official ASUS India"
      };
      list.push(obj);
      byPn.set(pn, obj);
      added++;
    }
  }

  console.log(`Sync summary -> Added: ${added}, Updated: ${updated}, Total: ${list.length}`);
  if (added > 0 || updated > 0) {
    rootObj.products = list;
    const out = JSON.stringify(rootObj, null, 2);
    fs.writeFileSync(PROD_JSON, out, "utf8");
    fs.writeFileSync(PROD_JS, `window.__INITIAL_PRICE_LIST__ = ${out};`, "utf8");
  }
}

main().catch((err) => {
  console.log("Cloud sync skipped:", err.message);
  process.exit(0);
});
