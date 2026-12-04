# Provenance

Retrieved 2026-12-04 by `scripts/fetch.mjs`. No key or login. Every request sends `User-Agent: datahub-commons-refresh/1.0 (+https://github.com/datasets; hello@datahub.io)`. The terms pages were read before the bulk download (see Licence).

## What was fetched

| File here | Source URL | Notes |
|---|---|---|
| `wdi-EG.ELC.ACCS.ZS.json`, `wdi-EG.ELC.ACCS.UR.ZS.json`, `wdi-EG.ELC.ACCS.RU.ZS.json` | https://api.worldbank.org/v2/country/all/indicator/<code>?format=json&per_page=20000&date=1990:2100 | World Bank Indicators API, electricity access total, urban, rural. The World Bank compiles these (SDG 7.1.1 Electrification Dataset, ESMAP/Tracking SDG7), so the API is the original. Stored compactly as `[iso3, year, value]` for every non-null value, plus the indicator's name, source note and source organization and WDI's `lastupdated` (2026-11-11). Values exactly as the API returns them. Rows with no ISO3 code (a few unlabelled aggregates) dropped. |
| `wdi-EG.CFT.ACCS.ZS.json` | same, clean cooking | Used only to cross-check WHO's series in the build (they agree to rounding on 4,800 country-years). |
| `wdi-SP.POP.TOTL.json` | same, population | Used for the computed `people_without_electricity`. A third-party series (UN and national statistics offices) redistributed in WDI. |
| `wdi-countries.json` | https://api.worldbank.org/v2/country?format=json&per_page=500 | The WDI country list (id, name, region, income group). Aggregates have region id `NA` and are excluded from the country file. |
| `who-gho-clean-cooking.json` | https://ghoapi.azureedge.net/api/PHE_HHAIR_PROP_POP_CLEAN_FUELS | WHO GHO OData API: proportion of population with primary reliance on clean fuels and technologies for cooking, by residence area (total, urban, rural), 2000-2024. Country and global rows kept (16,800 rows in the API response: 14,550 country, 75 global, 1,725 UN-region and 450 WHO-region rows; the region rows are dropped) with fields type, code, year, area, value, low, high and published date. Values are whole percentages. |
| `worldbank-public-licenses.html`, `worldbank-wdi-catalog.html` | https://datacatalog.worldbank.org/public-licenses and the WDI catalog page | World Bank data licence page and the WDI catalog entry ("License : Creative Commons Attribution 4.0"). |
| `who-data-terms.html`, `who-copyright.html` | https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions and /copyright | WHO terms of use for data and WHO's copyright page. |

`sources.json` records each URL, size, sha256 and retrieval date. The HTML pages have their `<script>` blocks emptied; no keys or tokens were found. Only the data files are required in a refresh job; if a terms page refuses the request the archived copy is kept.

Why not Tracking SDG7's own download: https://trackingsdg7.esmap.org/downloads returns 403 to scripted requests. The World Bank is the compiler of the electricity series, so its API is the original source for electricity. For clean cooking WHO's own API is used; the WDI copy is a cross-check.

## What the build does

`scripts/build.mjs` joins the sources by ISO3 code and year. Electricity and population: WDI. Clean cooking: WHO. `people_without_electricity` = round(population x (100 - electricity_total) / 100), using the share as exported (4 decimals), so it can be recomputed from the CSV. `world.csv` uses WDI's World aggregate for electricity and population and WHO's GLOBAL row for clean cooking. Shares are rounded to 4 decimals (WHO's are whole numbers already).

Checks (the build stops if any fails): every WDI value a finite number, no duplicates; 200-230 countries; every GHO row a known residence area and 0-100; every share within 0-100; WDI and WHO clean cooking agree within 0.51 points on more than 3,000 country-years; latest electricity year at least 2024 (`MIN_LAST_YEAR`).

## Licence

World Bank (electricity access, population): Creative Commons Attribution 4.0 International, the World Bank Group's default for its datasets (https://datacatalog.worldbank.org/public-licenses, archived). WHO (clean cooking): WHO's terms and conditions of use for data compilations, aggregations, evaluations and analyses: use "for public health purposes", attribution in a set format, no endorsement, no commercial promotion, only minimal alteration (archived `who-data-terms.html`, quoted in the README). Rufus OKed semi-closed sources on 2026-12-04 (Factory `raw/2026-12-04-closed-sources-ok.md`): terms recorded verbatim, dataset published under them. The World Bank's source note for the cooking series lists the Tracking SDG7 report licence as CC BY-NC 3.0 IGO; the WDI series itself is offered under the World Bank's CC BY 4.0.
