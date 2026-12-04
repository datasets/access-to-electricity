// Build data/*.csv from the archived World Bank WDI and WHO GHO files in archive/.
//   node scripts/build.mjs        (no dependencies; Node 18+)
// Fails (and writes nothing) if the archives do not look like what we expect.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MIN_LAST_YEAR = 2024; // latest year of electricity data we expect
const must = (c, m) => { if (!c) throw new Error("build check failed: " + m); };
const load = (f) => JSON.parse(readFileSync(join(ROOT, "archive", f), "utf8"));
const wdi = (id) => {
  const j = load(`wdi-${id}.json`);
  must(j.indicator === id && j.columns.join() === "iso3,year,value", `unexpected shape for ${id}`);
  const m = new Map();
  for (const [iso3, year, value] of j.data) {
    must(typeof value === "number" && Number.isFinite(value), `bad value ${id} ${iso3} ${year}`);
    must(!m.has(`${iso3}|${year}`), `duplicate ${id} ${iso3} ${year}`);
    m.set(`${iso3}|${year}`, value);
  }
  return m;
};
const ELEC = wdi("EG.ELC.ACCS.ZS"), URB = wdi("EG.ELC.ACCS.UR.ZS"), RUR = wdi("EG.ELC.ACCS.RU.ZS");
const COOK_WDI = wdi("EG.CFT.ACCS.ZS"), POP = wdi("SP.POP.TOTL");
const countries = load("wdi-countries.json").data.filter((c) => c.region !== "NA"); // aggregates have region "NA"
must(countries.length > 200 && countries.length < 230, `${countries.length} countries`);
const name = new Map(countries.map((c) => [c.id, c.name]));

// WHO clean cooking: country rows by residence area, plus the global row
const gho = load("who-gho-clean-cooking.json").data;
const AREA = { RESIDENCEAREATYPE_TOTL: "total", RESIDENCEAREATYPE_URB: "urban", RESIDENCEAREATYPE_RUR: "rural" };
const COOK = new Map(), COOK_WORLD = new Map();
for (const r of gho) {
  must(AREA[r.area] && typeof r.value === "number" && r.value >= 0 && r.value <= 100, `bad GHO row ${r.code} ${r.year}`);
  if (r.type === "GLOBAL") { must(r.code === "GLOBAL", "global code"); if (r.area === "RESIDENCEAREATYPE_TOTL") COOK_WORLD.set(r.year, r.value); continue; }
  const k = `${r.code}|${r.year}|${AREA[r.area]}`;
  must(!COOK.has(k), `duplicate GHO ${k}`);
  COOK.set(k, r.value);
}
// WDI's clean-cooking series is WHO's: they must agree to rounding wherever both exist
let cmp = 0;
for (const [k, v] of COOK_WDI) { const [iso, y] = k.split("|"); const w = COOK.get(`${iso}|${y}|total`); if (w !== undefined) { cmp++; must(Math.abs(w - v) <= 0.51, `WDI vs WHO clean cooking differ ${k}: ${v} vs ${w}`); } }
must(cmp > 3000, `only ${cmp} WDI/WHO clean-cooking comparisons`);

const num = (v) => (v === undefined ? "" : String(Math.round(v * 1e4) / 1e4));
const q = (s) => (/[",\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
const mill = (n) => (Math.round(n / 1e5) / 10).toFixed(1); // millions, one decimal
// computed from the share as exported (4 decimals), so anyone can recompute it from the CSV
const r4 = (v) => (v === undefined ? undefined : Math.round(v * 1e4) / 1e4);
const without = (pop, pct) => (pop === undefined || pct === undefined ? undefined : Math.round((pop * (100 - r4(pct))) / 100));

const rows = [];
for (const c of countries) {
  for (let year = 1990; year <= 2100; year++) {
    const k = `${c.id}|${year}`;
    const e = ELEC.get(k), u = URB.get(k), r = RUR.get(k);
    const ct = COOK.get(`${k}|total`), cu = COOK.get(`${k}|urban`), cr = COOK.get(`${k}|rural`);
    if ([e, u, r, ct, cu, cr].every((v) => v === undefined)) continue;
    for (const v of [e, u, r, ct, cu, cr]) must(v === undefined || (v >= 0 && v <= 100), `share out of range ${k}`);
    const pop = POP.get(k);
    rows.push({ country: c.id && name.get(c.id), iso3: c.id, year, e, u, r, pop, wo: without(pop, e), ct, cu, cr });
  }
}
const maxYear = Math.max(...rows.filter((x) => x.e !== undefined).map((x) => x.year));
must(maxYear >= MIN_LAST_YEAR, `latest electricity year ${maxYear} < ${MIN_LAST_YEAR}`);
rows.sort((a, b) => a.iso3.localeCompare(b.iso3) || a.year - b.year);
const HEAD = ["country", "iso3", "year", "electricity_total", "electricity_urban", "electricity_rural", "population", "people_without_electricity", "clean_cooking_total", "clean_cooking_urban", "clean_cooking_rural"];
mkdirSync(join(ROOT, "data"), { recursive: true });
writeFileSync(join(ROOT, "data/access-by-country.csv"), [HEAD.join(","), ...rows.map((x) => [q(x.country), x.iso3, x.year, num(x.e), num(x.u), num(x.r), x.pop ?? "", x.wo ?? "", num(x.ct), num(x.cu), num(x.cr)].join(","))].join("\n") + "\n");

// World: WDI's World aggregate for electricity and population, WHO's global figure for clean cooking
const world = [];
for (let year = 1990; year <= maxYear; year++) {
  const e = ELEC.get(`WLD|${year}`), pop = POP.get(`WLD|${year}`);
  if (e === undefined) continue;
  must(pop !== undefined, `no world population ${year}`);
  const wo = without(pop, e);
  world.push([year, num(e), pop, wo, mill(wo), num(COOK_WORLD.get(year))].join(","));
}
writeFileSync(join(ROOT, "data/world.csv"), ["year,electricity_total,population,people_without_electricity,millions_without_electricity,clean_cooking_total", ...world].join("\n") + "\n");

// Latest year: the 15 countries with the most people without electricity
const top = rows.filter((x) => x.year === maxYear && x.wo !== undefined).sort((a, b) => b.wo - a.wo).slice(0, 15);
writeFileSync(join(ROOT, "data/without-electricity-latest.csv"), ["rank,country,iso3,year,electricity_total,population,people_without_electricity,millions_without_electricity", ...top.map((x, i) => [i + 1, q(x.country), x.iso3, x.year, num(x.e), x.pop, x.wo, mill(x.wo)].join(","))].join("\n") + "\n");
console.log(`access-by-country.csv: ${rows.length} rows, ${new Set(rows.map((x) => x.iso3)).size} countries, ${rows[0].year}-${maxYear}; world.csv ${world.length} rows; WDI/WHO cooking comparisons ${cmp}`);
