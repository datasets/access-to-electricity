# Fact check: access-to-electricity

Claims to check: the README lede and "What stands out", the regional table, the `description`, the three `views` (titles, descriptions, chart labels), and the quoted terms against the archived pages.

Recompute every number from the CSVs (Node 18+, no dependencies):

```sh
node scripts/recompute.mjs
```

and rebuild from the archive: `node scripts/build.mjs` (must leave `data/` unchanged: `git diff --stat data/`).

Independent cross-checks from the archive (not via our reader): in `archive/wdi-EG.ELC.ACCS.ZS.json` the World (`WLD`) 2024 value is 91.9264843853681 and `SP.POP.TOTL` World 2024 is 8,140,897,523, so 8.14 billion x 8.0735% = about 657 million. WHO: in `archive/who-gho-clean-cooking.json`, `GLOBAL` / `RESIDENCEAREATYPE_TOTL` 2000 is 47 and 2024 is 75. The live APIs should agree unless revised: https://api.worldbank.org/v2/country/WLD/indicator/EG.ELC.ACCS.ZS?format=json and https://ghoapi.azureedge.net/api/PHE_HHAIR_PROP_POP_CLEAN_FUELS?$filter=SpatialDim%20eq%20'GLOBAL'.

Claims not in the data: the quoted terms (World Bank: https://datacatalog.worldbank.org/public-licenses; WHO: https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions; archived copies in `archive/`); that WHO excludes kerosene from clean cooking (WDI indicator note, `archive/wdi-EG.CFT.ACCS.ZS.json` sourceNote); that "WHO counts as clean: electricity, gas, LPG, biogas, solar and alcohol fuels" (WHO household energy guidelines, not archived: check or flag); that the World Bank is the compiler of the electricity series (WDI `sourceOrganization`: "SDG 7.1.1 Electrification Dataset, World Bank"); that the Tracking SDG7 partner list and the "CC BY-NC 3.0 IGO" statement come from the WDI source note for EG.CFT.ACCS.ZS.
