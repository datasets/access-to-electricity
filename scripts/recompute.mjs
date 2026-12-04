// Recompute the headline numbers quoted in README.md and datapackage.json from data/*.csv.
//   node scripts/recompute.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const parse = (l) => { const o = []; let cur = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === "," && !q) { o.push(cur); cur = ""; } else cur += ch; } o.push(cur); return o; };
const csv = (f) => { const [h, ...ls] = readFileSync(join(ROOT, "data", f), "utf8").trim().split("\n"); const cols = h.split(","); return ls.map((l) => { const v = parse(l), o = {}; cols.forEach((c, i) => (o[c] = v[i] === "" ? null : isNaN(+v[i]) ? v[i] : +v[i])); return o; }); };
const R = csv("access-by-country.csv"), W = csv("world.csv"), T = csv("without-electricity-latest.csv");
const M = (n) => (n / 1e6).toFixed(1) + "M";
console.log("rows", R.length, "countries", new Set(R.map((r) => r.iso3)).size);
console.log("world:", W.filter((w) => [1998, 2000, 2010, 2020, 2022, 2023, 2024].includes(w.year)).map((w) => `${w.year} ${w.electricity_total}% ${M(w.people_without_electricity)} cook ${w.clean_cooking_total}`).join(" | "));
const peak = W.reduce((a, b) => (b.people_without_electricity > a.people_without_electricity ? b : a));
console.log("world peak without electricity", peak.year, M(peak.people_without_electricity));
for (const y of [1990, 2000, 2010, 2020, 2024]) {
  const rows = R.filter((r) => r.year === y && r.people_without_electricity != null);
  console.log("sum of countries", y, M(rows.reduce((a, r) => a + r.people_without_electricity, 0)), "n", rows.length);
}
const L = R.filter((r) => r.year === 2024 && r.people_without_electricity != null);
const total = L.reduce((a, r) => a + r.people_without_electricity, 0);
console.log("2024 top 10 share of sum:", (100 * T.slice(0, 10).reduce((a, r) => a + r.people_without_electricity, 0) / total).toFixed(1), "top 5:", (100 * T.slice(0, 5).reduce((a, r) => a + r.people_without_electricity, 0) / total).toFixed(1));
console.log("2024 countries with >=99%:", L.filter((r) => r.electricity_total >= 99).length, "of", L.length, "; <50%:", L.filter((r) => r.electricity_total < 50).length, L.filter((r) => r.electricity_total < 50).map((r) => r.country + " " + r.electricity_total).join("; "));
const sa = ["SSF"]; // region sums need the WDI region of each country; the build keeps only country rows, so use the archive's list
const countries = JSON.parse(readFileSync(join(ROOT, "archive/wdi-countries.json"), "utf8")).data;
const reg = new Map(countries.map((c) => [c.id, c.region_name]));
const by = {}; for (const r of L) by[reg.get(r.iso3)] = (by[reg.get(r.iso3)] || 0) + r.people_without_electricity;
console.log("2024 by region:", Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${M(v)} (${(100 * v / total).toFixed(1)}%)`).join("; "));
const ssa = L.filter((r) => reg.get(r.iso3) === "Sub-Saharan Africa"); const ssaPop = ssa.reduce((a, r) => a + r.population, 0);
console.log("SSA pop", M(ssaPop), "access", (100 * (1 - ssa.reduce((a, r) => a + r.people_without_electricity, 0) / ssaPop)).toFixed(1), "world pop share", (100 * ssaPop / L.reduce((a, r) => a + r.population, 0)).toFixed(1));
console.log("top 15:", T.map((t) => `${t.country} ${t.electricity_total}% ${M(t.people_without_electricity)}`).join("; "));
// urban vs rural, 2024 country values
const u = L.filter((r) => r.electricity_urban != null && r.electricity_rural != null);
console.log("2024 countries with rural access 20+ points below urban:", u.filter((r) => r.electricity_urban - r.electricity_rural >= 20).length, "of", u.length);
for (const iso of ["IND", "BGD", "CHN", "ETH", "NGA", "COD", "KEN", "PAK", "IDN"]) console.log(iso, [1990, 2000, 2010, 2024].map((y) => { const r = R.find((x) => x.iso3 === iso && x.year === y); return r ? `${y}: ${r.electricity_total}/${r.electricity_urban}/${r.electricity_rural} pop ${M(r.population)} w/o ${M(r.people_without_electricity)} cook ${r.clean_cooking_total}` : y + ": -"; }).join(" | "));
const C = R.filter((r) => r.year === 2024 && r.clean_cooking_total != null);
console.log("2024 clean cooking: countries", C.length, "<10%:", C.filter((r) => r.clean_cooking_total < 10).length, "<50%:", C.filter((r) => r.clean_cooking_total < 50).length, "; countries with electricity>=90 but cooking<50:", C.filter((r) => r.electricity_total >= 90 && r.clean_cooking_total < 50).map((r) => `${r.country} ${r.electricity_total}/${r.clean_cooking_total}`).join("; "));
const cw = C.reduce((a, r) => a + r.population * (100 - r.clean_cooking_total) / 100, 0); console.log("people w/o clean cooking (countries, pop-weighted, not in data)", M(cw), "of", M(C.reduce((a, r) => a + r.population, 0)));
