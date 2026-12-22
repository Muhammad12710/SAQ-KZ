# SAQ · Threat Intelligence for Kazakhstan

[**SAQ AI Security Benchmark**](https://saqintel.pages.dev/#benchmark) · [Қазақша / Русский / English — methodology and local runner](benchmark/README.md)

[**Open SAQ**](https://saqintel.pages.dev/) · [Қазақстан](https://saqintel.pages.dev/#kazakhstan) · [SOC brief](https://saqintel.pages.dev/#brief) · [Deployment](DEPLOY.md) · [Sources](SOURCES.md)

**Қазақша** · SAQ — Қазақстанда әзірленген тәуелсіз жоба. Интерфейс әдепкіде қазақ тілінде ашылады. Өзіңіз қолданатын өнімдерді «Таңдаулылар» бөліміне қосып, «SOC шолуы» арқылы тексеруді қажет ететін осалдықтарды қараңыз. Картада ашық дереккөздердегі хабарламалар көрсетіледі.

**Русский** · SAQ — независимый казахстанский проект Мухаммада Олимова. Помогает перейти от списка CVE к очереди проверок для своей инфраструктуры. На сайте доступны открытые данные. Обмен наблюдениями между организациями требует отдельной установки.

**English** · I built SAQ in Kazakhstan to help analysts triage published vulnerabilities and review regional reporting in one place. Kazakh is the default UI language. Russian and English are available in the header. Source descriptions retain their original language. SAQ is an independent project with no government affiliation or privileged access to incident telemetry.

![SAQ overview in Kazakh](docs/1.png)

## Try a shift handover in three steps

1. Open [Watchlist](https://saqintel.pages.dev/#watch), enter a vendor or product you actually use and save. Preferences belong to this browser.
2. Open [CISA KEV](https://saqintel.pages.dev/#kev). Select a CVE, follow its source and verify affected versions with the vendor. A product name match alone cannot establish exposure.
3. In [SOC brief](https://saqintel.pages.dev/#brief), choose your products. Export JSON or use the print dialog to save a PDF. If there are no matches, switch to all products and check source freshness.

| Known exploitation | SOC handover |
|---|---|
| [![KEV in English](docs/3.png)](https://saqintel.pages.dev/#kev) | [![SOC brief in Russian](docs/4.png)](https://saqintel.pages.dev/#brief) |

### Why a vulnerability moves up the list

SAQ Risk rounds a sum of CVSS × 3, EPSS probability × 20, 40 for KEV membership and 10 for a watchlist match. For example, CVSS 8.0 and EPSS 0.20 yield 28 points. With both flags that becomes 78. Missing inputs contribute no points, so newly disclosed issues need manual review. This local ranking cannot measure your actual exposure. Check asset criticality and compensating controls separately.

## Kazakhstan in context

![Regional reports in Russian](docs/2.png)

Open [Kazakhstan](https://saqintel.pages.dev/#kazakhstan), choose a region and read the linked article. The map uses place names in public headlines and plots administrative centres. One article can mention several places. The first matching label wins. Unmatched stories remain in the feed. Counts reflect editorial coverage and matching limits. They cannot establish attack locations, regional incidence or nationwide trends.

| [Local URL checks](https://saqintel.pages.dev/#phishing) | [ATT&CK explorer](https://saqintel.pages.dev/#attack) |
|---|---|
| ![Kazakh URL checker](docs/5.png) | ![ATT&CK relationships](docs/6.png) |
| Try https://example.org with no sensitive parameters. SAQ checks domain patterns and a downloaded list locally. A missed match is possible. | Select a group and review linked software or techniques. These are documented relationships from MITRE, independent of the regional feed. |

Screenshots show the bundled snapshot on 21 December 2026. Live results can differ.

## How it works

| Component | Implementation and scope |
|---|---|
| Public UI | core.js and extension.js implement navigation, localization, filters, scoring and export. assemble.py generates static/main.js and static/refs.js. |
| Public data | publish.py prepends public.js and packages data/catalog.gz as catalog.bin. Cloudflare Pages serves static files. The browser caches results in IndexedDB and requests upstream data directly. |
| Refresh | Active catalog tabs check CVE Program deltas about every two minutes. NVD recent publications and changes, KEV and EPSS are refreshed on startup and roughly every two hours. EPSS scores are daily. Closed tabs do no work. Upstream limits, CORS, outages and missed deltas can leave gaps. Check [Sources](https://saqintel.pages.dev/#sources). |
| Team deployment | app.py runs Flask with Waitress and SQLite. feeds.py merges upstream data, live.py processes CVE updates and retries, regional.py handles regional sources. The server can run continuously. Private records, access roles, audit logs and STIX export belong to this deployment only. |
| Reference data | build_intel.py prepares assets/intel.json from the inputs listed in SOURCES.md. Rebuild it separately to update packaged references. |
| Hosting | The public release uses Cloudflare Pages Direct Upload. Git commits do not automatically deploy it. The Docker and Caddy configurations are for independent team installations. |

### Reproduce the public site

Run from the repository root with Python 3.12. The bundled public snapshot allows startup without API credentials.

~~~sh
python assemble.py
python -c "from pathlib import Path; Path('dist').mkdir(exist_ok=True)"
python publish.py dist --static
python -c "import shutil; shutil.copy('_headers','dist/_headers')"
python -m http.server 8000 --bind 127.0.0.1 --directory dist
~~~

Visit http://127.0.0.1:8000/ and test language switching and #kazakhstan. Upload only the contents of dist to Pages. Never publish the team data directory.

### Run the team edition locally

~~~sh
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python app.py
~~~

On Windows use Start-Windows.bat. Keep the first administrator key private. Open http://127.0.0.1:8765 locally. Before using real data, review access controls, audit retention, backups, secrets, TLS and the data handling requirements of your organization. Test with synthetic records first. No independent security audit is claimed.

### Tests and contributions

Run `node test_client.cjs` for client assertions and `python -m unittest test_saq` in an isolated checkout with dependencies installed. Report UI issues with the selected language, route, expected outcome and a sanitized screenshot. Do not post credentials, sensitive links or incident data in public issues. For translation feedback include the original label and the proposed wording.

## Documentation and attribution

- [Руководство и API](GUIDE.md) · [Обновления и методика](RELEASE.md) · [Развёртывание](DEPLOY.md) · [Вариант для .kz](SAQ-KZ.md)
- [CVE Program](https://github.com/CVEProject/cvelistV5) · [NVD](https://nvd.nist.gov/) · [CISA KEV](https://www.cisa.gov/known-exploited-vulnerabilities-catalog) · [FIRST EPSS](https://www.first.org/epss/) · [Polisia.kz](https://polisia.kz/)
- This product uses data from the NVD API but is not endorsed or certified by the NVD.
- [MITRE ATT&CK terms](assets/mitlicense) · [Phishing.Database terms](assets/phlicense) · [Other inputs](SOURCES.md). Third-party content remains subject to its own terms. No blanket license for the original code has been selected.

SAQ was designed and implemented by [Mukhammad Olimov](https://www.linkedin.com/in/mukhammad-olimov-8801a831b/).
