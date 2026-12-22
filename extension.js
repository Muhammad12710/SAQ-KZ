// Kazakhstan monitor. Markers identify regional centres, never incident locations.
const intel = window.SAQDATA,
  dbIntel = intel.db;
const reg = [
  [71.43, 51.13, "Астана", "Астана", "Astana", /астан(а|е|ы|ин|у|ц)/i],
  [76.94, 43.24, "Алматы", "Алматы", "Almaty", /алматы|алматинц/i],
  [69.59, 42.32, "Шымкент", "Шымкент", "Shymkent", /шымкент/i],
  [57.17, 50.28, "Актюбинская", "Ақтөбе", "Aktobe", /актобе|актюб/i],
  [51.91, 47.1, "Атырауская", "Атырау", "Atyrau", /атырау/i],
  [51.37, 43.65, "Мангистауская", "Маңғыстау", "Mangystau", /мангистау|актау/i],
  [
    51.37,
    51.23,
    "Западно-Казахстанская",
    "Батыс Қазақстан",
    "West Kazakhstan",
    /зко|уральск|западно.казах/i,
  ],
  [63.62, 53.21, "Костанайская", "Қостанай", "Kostanay", /костанай/i],
  [
    69.15,
    54.87,
    "Северо-Казахстанская",
    "Солтүстік Қазақстан",
    "North Kazakhstan",
    /(?:^|\s)ско(?:\s|$)|петропавл|северо.казах/i,
  ],
  [69.39, 53.28, "Акмолинская", "Ақмола", "Akmola", /акмол|кокшетау/i],
  [76.95, 52.28, "Павлодарская", "Павлодар", "Pavlodar", /павлодар|экибастуз/i],
  [
    82.61,
    49.95,
    "Восточно-Казахстанская",
    "Шығыс Қазақстан",
    "East Kazakhstan",
    /вко|усть.каменогорск|восточно.казах/i,
  ],
  [80.23, 50.41, "Абай", "Абай", "Abai", /области? абай|абайск|семе[йея]/i],
  [
    73.1,
    49.8,
    "Карагандинская",
    "Қарағанды",
    "Karaganda",
    /караганд|темиртау/i,
  ],
  [67.72, 47.8, "Улытау", "Ұлытау", "Ulytau", /улытау|жезказган/i],
  [65.5, 44.84, "Кызылординская", "Қызылорда", "Kyzylorda", /кызылорд/i],
  [68.25, 43.3, "Туркестанская", "Түркістан", "Turkistan", /туркестан/i],
  [71.37, 42.9, "Жамбылская", "Жамбыл", "Zhambyl", /жамбыл|тараз/i],
  [
    77.08,
    43.88,
    "Алматинская",
    "Алматы облысы",
    "Almaty region",
    /алматинской области|алматинск(ая|ую|ого)|конаев/i,
  ],
  [78.37, 45.01, "Жетысу", "Жетісу", "Zhetysu", /жетысу|талдыкорган/i],
];
let region = -1,
  daysKZ = 30,
  kzOffset = 0,
  news = intel.news,
  newsAt = intel.at,
  newsErr = false;
const regionName = (i) =>
  i < 0
    ? t("Все регионы", "Барлық өңір", "All regions")
    : reg[i][kk ? 3 : locale === "en" ? 4 : 2];
function selectedNews() {
  const end = offline ? Date.parse(intel.at) : Date.now();
  return news
    .filter(
      (x) =>
        Date.parse(x[0] + "+05:00") >= end - 86400000 * daysKZ &&
        /^https:\/\/(polisia\.kz|www\.gov\.kz)\//.test(x[2]),
    )
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map((x) => [...x, reg.findIndex((r) => r[5].test(x[1]))]);
}
function selectRegion(i) {
  region = i;
  kzOffset = 0;
  render();
}
function newsMap(list) {
  const counts = reg.map((_, i) => list.filter((v) => v[3] === i).length);
  return `<div class="mapCanvas"><svg viewBox="0 0 710 438" role="group" aria-label="Kazakhstan"><defs><pattern id="gridK" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M36 0 H0 V36" fill="none" stroke="#23394a" stroke-width=".8"/></pattern><linearGradient id="land" x1="0" y1="0" x2=".5" y2="1"><stop stop-color="#194151"/><stop offset="1" stop-color="#102636"/></linearGradient></defs><rect width="710" height="438" fill="url(#gridK)"/><path d="${intel.outline}" stroke="#458999" fill="url(#land)" stroke-width="1.6"/>
 ${reg
   .map(([lon, lat], i) => {
     let x = 30 + (lon - 46) * 17,
       y = 15 + (56 - lat) * 25,
       n = counts[i],
       r = Math.min(15, 5 + Math.sqrt(n) * 2),
       c = i == region ? "#ffba61" : n ? "#50e7d3" : "#7690a5",
       label = {
         0: "Astana",
         1: "Almaty",
         2: "Shymkent",
         3: "Aktobe",
         4: "Atyrau",
         5: "Aktau",
         7: "Kostanay",
         10: "Pavlodar",
         11: "Oskemen",
         14: "Zhezkazgan",
         15: "Kyzylorda",
       }[i];
     const city = kk
       ? [
           "Астана",
           "Алматы",
           "Шымкент",
           "Ақтөбе",
           "Атырау",
           "Ақтау",
           "",
           "Қостанай",
           "",
           "",
           "Павлодар",
           "Өскемен",
           "",
           "",
           "Жезқазған",
           "Қызылорда",
         ][i]
       : locale === "ru"
         ? [
             "Астана",
             "Алматы",
             "Шымкент",
             "Актобе",
             "Атырау",
             "Актау",
             "",
             "Костанай",
             "",
             "",
             "Павлодар",
             "Өскемен",
             "",
             "",
             "Жезказган",
             "Кызылорда",
           ][i]
         : label;
     return `<g transform="translate(${x} ${y})" role="button" tabindex="0" aria-label="${regionName(i)} · ${n}" onclick="selectRegion(${i})" onkeydown="if(event.key==='Enter')selectRegion(${i})"><title>${regionName(i)} · ${n}</title><circle r="${r + 5}" fill="${c}" opacity=".18"/><circle r="${r}" fill="${c}" stroke="#0a1824" stroke-width="1.6"/>${n ? `<text text-anchor="middle" y="3.6" font-weight="700" font-size="10" fill="#09212b">${n}</text>` : ""}${label ? `<text text-anchor="middle" fill="#e7f4ff" font-size="14" y="${[1, 2, 11, 15, 14, 5, 4].includes(i) ? 27 : -18}">${city}</text>` : ""}</g>`;
   })
   .join("")}</svg></div>`;
}
function monitor() {
  const list = selectedNews(),
    filtered = region < 0 ? list : list.filter((v) => v[3] === region),
    located = list.filter((x) => x[3] >= 0).length;
  return (
    heading(
      names()[9],
      t(
        "Публикации о цифровом мошенничестве",
        "Цифрлық алаяқтық туралы жарияланымдар",
        "Digital fraud coverage",
      ),
      `<select aria-label="Period" onchange="daysKZ=+this.value;selectRegion(region)">${options(Object.fromEntries([1, 7, 30, 90, 365].map((n) => [n, n + " " + t("дн.", "күн", "days")])), daysKZ)}</select><button onclick="download(selectedNews().filter(x=>region<0||x[3]===region).map(x=>({date:x[0],title:x[1],url:x[2],region:x[3]<0?null:regionName(x[3])})),'KZ')">JSON</button>`,
    ) +
    `<div class="kzgrid"><article class="card"><div class="row pad"><h2>${t("Карта публикаций", "Жарияланымдар картасы", "Coverage map")}</h2><small>Polisia.kz · gov.kz · RU</small></div>${newsMap(list)}<div class="pad"><div class="row"><b>${located} / ${list.length} · ${t("с привязкой к региону", "өңірі көрсетілген", "region matched")}</b><button class="link" onclick="selectRegion(-1)">${regionName(-1)}</button></div><p>${t("Маркеры показывают число публикаций по упоминаниям мест в заголовках. В выборку входят и предупреждения. Это не число атак.", "Маркелер тақырыпта аталған өңірлер бойынша жарияланым санын көрсетеді. Ескертулер де қамтылған. Бұл шабуыл саны емес.", "Markers count posts by place names in headlines. Includes prevention notices. These are not attack counts.")}</p><small>Natural Earth · ${astana(newsAt)} UTC+5 ${newsErr ? " · ⚠ " + t("Сохранённые данные", "Сақталған деректер", "Cached data") : ""}</small></div></article>
 <article class="card pad"><div class="row"><select class="full" aria-label="Region" onchange="selectRegion(+this.value)"><option value="-1">${regionName(-1)}</option>${options(
   reg.map((r, i) => regionName(i)),
   region,
 )}</select><h2>${filtered.length} · ${t("Лента", "Жаңалықтар", "News")}</h2></div>
 ${
   filtered
     .slice(kzOffset, kzOffset + 5)
     .map(
       ([d, n, u, i]) =>
         `<a class="story" href="${esc(u)}" target="_blank" rel="noreferrer"><small>${date(d)} · ${i < 0 ? "KZ" : regionName(i)}</small><div>${esc(n)}</div></a>`,
     )
     .join("") ||
   `<p>${t("Нет публикаций по фильтру", "Сүзгі бойынша жарияланым жоқ", "No matching posts")}</p>`
 }
 ${pages(kzOffset, filtered.length, 5, "kzOffset", "render()")}</article></div>
 <div class="tools pad"><a class="btn" href="https://www.cert.gov.kz/notify-incident" target="_blank" rel="noreferrer">KZ-CERT · ${t("Сообщить", "Хабарлау", "Report")}</a><a class="btn" href="https://cert.gov.kz/about/Statistics" target="_blank" rel="noreferrer">KZ-CERT · ${t("Статистика", "Статистика", "Statistics")}</a><button onclick="go(10)">${names()[10]}</button></div>`
  );
}
function pages(skip, n, b, k, action) {
  return n <= b
    ? ""
    : `<div class="row pager"><button ${!skip ? "disabled" : ""} onclick="${k}-=${b};${action}">${t("Назад", "Артқа", "Back")}</button><small>${skip + 1}–${Math.min(n, skip + b)} / ${n}</small><button ${skip + b >= n ? "disabled" : ""} onclick="${k}+=${b};${action}">${t("Далее", "Келесі", "Next")}</button></div>`;
}
async function updateNews() {
  if (!hosted)
    try {
      let result = await fetch("/feeds/regional");
      if (result.ok) {
        let data = await result.json();
        newsAt = data.at;
        news = Array.from(
          new Map([...intel.news, ...data.news].map((x) => [x[2], x])).values(),
        );
        newsErr = Date.now() - Date.parse(newsAt) > 3600000;
        if (page === 9 && !modal.open) render();
        return;
      }
    } catch {}

  let res = await Promise.allSettled(
    ["интернет-мошенничеств", "фишинг"].map(async (term) => {
      let r = await fetch(
        "https://polisia.kz/ru/wp-json/wp/v2/posts?search=" +
          encodeURIComponent(term) +
          "&per_page=100&_fields=id,date,link,title",
        {
          credentials: "omit",
          referrerPolicy: "no-referrer",
          signal: AbortSignal.timeout(18000),
        },
      );
      if (!r.ok) throw Error();
      return (await r.json()).map((v) => [
        v.date,
        v.title.rendered
          .replace(/<[^>]*>/g, "")
          .replace(/&#8211;/g, "–")
          .replace(/&#821[78];/g, "’")
          .replace(/&#822[01];/g, '"')
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, "&"),
        v.link,
      ]);
    }),
  );
  const fresh = res.flatMap((r) => r.value || []);
  newsErr = res.some((r) => r.status === "rejected");
  if (fresh.length) {
    news = Array.from(
      new Map([...news, ...fresh].map((x) => [x[2], x])).values(),
    )
      .sort((a, b) => b[0].localeCompare(a[0]))
      .slice(0, 800);
    newsAt = new Date().toISOString();
    try {
      localStorage.saqNews = JSON.stringify([news, newsAt]);
    } catch {}
  }
  if (page === 9 && !modal.open && !document.activeElement.matches("select"))
    render();
}
const brands = [
  ["Kaspi", /kaspi|kasp[1l]/, ["kaspi.kz"]],
  ["Halyk", /halyk|halikbank/, ["halykbank.kz", "halyk.kz"]],
  ["eGov", /egov|e-gov|(?:^|[.-])1414(?:[.-]|$)/, ["egov.kz"]],
  ["Qazpost", /qazpost|kazpost/, ["post.kz", "qazpost.kz"]],
  ["Kcell", /kcell/, ["kcell.kz"]],
  ["Beeline", /beeline/, ["beeline.kz"]],
  ["Tele2", /tele2/, ["tele2.kz"]],
];
let phSet = new Set(intel.kzlist),
  phAt = intel.at,
  phState = "snapshot",
  focusBrand = -1,
  phSkip = 0,
  phMatches = [],
  phPing = 0;
const inZone = (h, root) => h === root || h.endsWith("." + root);
function brandIndex(h) {
  return brands.findIndex(
    ([, pattern, known]) => pattern.test(h) && !known.some((s) => inZone(h, s)),
  );
}
function indexPh() {
  phMatches = [];
  for (let d of phSet) {
    let i = brandIndex(d);
    if (i !== -1 || d.endsWith(".kz")) phMatches.push([d, i]);
  }
  phMatches.sort((a, b) => a[0].localeCompare(b[0]));
}
async function loadPh() {
  if (offline || phState === "loading" || Date.now() - phPing < 300000) return;
  phPing = Date.now();
  phState = "loading";
  updatePhView();
  if (!hosted)
    try {
      let result = await fetch("/feeds/phishing");
      if (result.ok) {
        let data = await result.json();
        phSet = new Set(data.domains);
        phAt = data.at;
        phState = Date.now() - Date.parse(phAt) > 3600000 ? "failed" : "ok";
        indexPh();
        updatePhView();
        return;
      }
    } catch {}

  try {
    let r = await fetch(
      "https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-ACTIVE.txt",
      {
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(55000),
      },
    );
    if (!r.ok) throw Error();
    let arr = (await r.text())
      .split(/\r?\n/)
      .map((v) => v.trim().toLowerCase())
      .filter((v) => /^[a-z0-9.-]{3,253}$/.test(v));
    if (arr.length < 10000) throw Error();
    phSet = new Set(arr);
    phAt = new Date().toISOString();
    phState = "ok";
    indexPh();
  } catch {
    phState = "failed";
  }
  updatePhView();
}
function updatePhView() {
  if (!$("#phList")) return;
  $("#phList").innerHTML = phList();
  if ($("#address")?.value && $("#verdict").innerHTML) checkAddress();
}
function parseTarget(s) {
  let input = s.trim().replaceAll("[.]", ".").replace(/^hxxp/i, "http");
  if (
    !input ||
    /^(?!https?:)[a-z][a-z0-9+.-]*:\/\//i.test(input) ||
    input.length > 4096 ||
    /[\s\\]/.test(input)
  )
    throw Error();
  const u = new URL(/^[a-z]+:\/\//i.test(input) ? input : "https://" + input);
  if (!["https:", "http:"].includes(u.protocol)) throw Error();
  const h = u.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !h.includes(".") ||
    h.length > 253 ||
    !h
      .split(".")
      .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  )
    throw Error();
  return {
    h,
    plain: u.protocol === "http:",
    auth: !!(u.username || u.password),
  };
}
const defang = (h) => esc(h.replaceAll(".", "[.]"));
function assess(s) {
  let { h, plain, auth } = parseTarget(s),
    reasons = [],
    b = brandIndex(h);
  let hit = h
    .split(".")
    .slice(0, -1)
    .map((_, i) => h.split(".").slice(i).join("."))
    .find((a) => phSet.has(a));
  if (hit) reasons.push("Phishing.Database · " + defang(hit));
  if (b >= 0)
    reasons.push(
      brands[b][0] +
        " · " +
        t(
          "название встречается вне известных доменов",
          "атауы таныс доменнен тыс кездеседі",
          "brand text outside known domains",
        ),
    );
  if (h.includes("xn--")) reasons.push("IDN / Punycode");
  if (auth)
    reasons.push(
      t(
        "Данные пользователя перед адресом",
        "Мекенжай алдында пайдаланушы деректері",
        "Credentials before hostname",
      ),
    );
  if (plain) reasons.push("HTTP");
  if (/^\d+(\.\d+){3}$/.test(h)) reasons.push("IPv4");
  return { h, hit, b, reasons };
}
function checkAddress() {
  let el = $("#verdict");
  try {
    let { h, hit, reasons } = assess($("#address").value);
    el.innerHTML = `<div class="advice"><b style="color:${hit ? colors[0] : reasons.length ? colors[1] : colors[3]}">${hit ? t("Совпадение в базе", "Базада сәйкестік бар", "Feed match") : reasons.length ? t("Нужна проверка", "Тексеру қажет", "Review required") : t("Совпадений не найдено", "Сәйкестік табылмады", "No match found")}</b><p class="mono">${defang(h)}</p>${reasons.map((v) => `<p>• ${v}</p>`).join("")}<p>${t("Результат не гарантирует безопасность. Откройте сервис через официальное приложение.", "Нәтиже қауіпсіздікке кепілдік бермейді. Ресми қолданбаны пайдаланыңыз.", "Results do not guarantee safety. Use the official app.")}</p>${phState !== "ok" ? `<b>${t("Проверка по ограниченной выборке", "Шектеулі жинақ бойынша тексеру", "Partial dataset")}</b>` : ""}</div>`;
  } catch {
    el.textContent = t(
      "Введите корректный домен или HTTP(S) URL",
      "Доменді немесе HTTP(S) URL мекенжайын дұрыс енгізіңіз",
      "Enter a valid domain or HTTP(S) URL",
    );
  }
}
function phList() {
  let list = phMatches.filter(([, i]) => focusBrand === -1 || i === focusBrand);
  if (phSkip >= list.length) phSkip = 0;
  return `<div class="row"><h2>${t("Домены из списка", "Тізімдегі домендер", "Listed domains")} · ${list.length}</h2><select aria-label="Brand" onchange="focusBrand=+this.value;phSkip=0;updatePhView()"><option value="-1">.kz + ${t("бренды", "брендтер", "brands")}</option>${options(
    brands.map((x) => x[0]),
    focusBrand,
  )}</select></div>
 <p>${t("Совпадение по строке не означает атаку на бренд.", "Атаудың сәйкес келуі брендке шабуылды білдірмейді.", "A text match does not establish targeting.")}</p><small>${num(phSet.size)} · ${astana(phAt)} UTC+5 · ${phState === "ok" ? t("Загружено", "Жүктелді", "Retrieved") : phState === "loading" ? t("Загрузка…", "Жүктелуде…", "Loading…") : t("Сохранённая выборка", "Сақталған жинақ", "Saved subset")}</small>
 ${list
   .slice(phSkip, phSkip + 8)
   .map(
     ([h, i]) =>
       `<div class="row line"><span class="mono">${defang(h)}</span><span class="tag">${brands[i]?.[0] || ".kz"}</span></div>`,
   )
   .join("")}
 ${pages(phSkip, list.length, 8, "phSkip", "updatePhView()")}`;
}
function phishing() {
  return (
    heading(
      names()[10],
      t(
        "Локальная проверка без открытия адреса",
        "Мекенжайды ашпай жергілікті тексеру",
        "Local checks without visiting the URL",
      ),
    ) +
    `<div class="kzgrid"><section class="card pad"><h2>${t("Проверить ссылку", "Сілтемені тексеру", "Check a link")}</h2><form onsubmit="event.preventDefault();checkAddress()"><input id="address" dir="ltr" placeholder="https://example.org" maxlength="4096" autocomplete="off" spellcheck="false" required><button class="primary">${t("Проверить", "Тексеру", "Check")}</button></form><div id="verdict"></div><p>${t("Адрес не передаётся внешним сервисам и не сохраняется в SAQ. Не вставляйте секреты.", "Мекенжай сыртқы сервистерге берілмейді және SAQ жүйесінде сақталмайды. Құпия деректерді енгізбеңіз.", "The address stays in your browser. SAQ does not save it. Do not paste secrets.")}</p>
 <a class="link" target="_blank" rel="noreferrer" href="https://www.cert.gov.kz/notify-incident">KZ-CERT · ${t("Сообщить об инциденте", "Оқиға туралы хабарлау", "Report incident")}</a><br><a class="link" href="https://github.com/Phishing-Database/Phishing.Database" target="_blank" rel="noreferrer">Phishing.Database</a></section><section class="card pad" id="phList">${phList()}</section></div>`
  );
}
let atlasOffset = 0,
  atlasKind = "G",
  atlasKZ = false;
function atlasNames() {
  return {
    G: t("Группировки", "Топтар", "Groups"),
    S: t("Вредоносное ПО", "Зиянды БҚ", "Malware"),
    C: t("Кампании", "Науқандар", "Campaigns"),
    T: t("Техники", "Тәсілдер", "Techniques"),
    M: t("Меры защиты", "Қорғаныс шаралары", "Mitigations"),
  };
}
function atlas() {
  return (
    heading(
      names()[11],
      t(
        "Связи по данным MITRE ATT&CK",
        "MITRE ATT&CK деректері бойынша байланыстар",
        "Relationships from MITRE ATT&CK",
      ),
    ) +
    `<section class="tools filters"><input type="search" value="${esc(q)}" oninput="q=this.value;atlasOffset=0;atlasResults()" placeholder="${t("Название, псевдоним или ID", "Атауы, балама аты немесе ID", "Name, alias or ID")}"><select aria-label="Type" onchange="atlasKind=this.value;atlasOffset=0;atlasResults()">${options(atlasNames(), atlasKind)}</select><button class="${atlasKZ ? "selected" : ""}" onclick="atlasKZ=!atlasKZ;atlasOffset=0;atlasResults();this.classList.toggle('selected')">${t("Упоминание Казахстана", "Қазақстан туралы", "Mentions Kazakhstan")}</button></section><div id="atlasResults"></div>`
  );
}
function atlasResults() {
  const arr = Object.entries(dbIntel)
    .filter(
      ([id, o]) =>
        (atlasKZ ? o.kz : id[0] === atlasKind) &&
        [id, o.name, ...(o.aliases || [])]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => a[1].name.localeCompare(b[1].name));
  $("#atlasResults").innerHTML =
    `<div class="row"><p>${arr.length} · MITRE ATT&CK®</p>${pages(atlasOffset, arr.length, 18, "atlasOffset", "atlasResults()")}</div><section class="atlas">${arr
      .slice(atlasOffset, atlasOffset + 18)
      .map(
        ([id, o]) =>
          `<button class="card pad item" onclick="entry('${id}')"><small>${id} · ${atlasNames()[id[0]]}</small><h2>${esc(o.name)}</h2><small>${o.links.length} ${t("связей", "байланыс", "links")} · ${date(o.date)}</small></button>`,
      )
      .join("")}</section>`;
}
function entry(id) {
  const o = dbIntel[id];
  show(
    esc(o.name),
    `<p>${id} · ${date(o.date)} · ${atlasNames()[id[0]]}</p><p>${esc([...(o.aliases || []), ...(o.platforms || [])].join(" · "))}</p><a class="link" href="${esc(o.url)}" target="_blank" rel="noreferrer">MITRE ATT&CK®</a>
 ${Object.keys(atlasNames())
   .map((k) => {
     const ids = o.links.filter((i) => i[0] === k).sort();
     return ids.length
       ? `<h3>${atlasNames()[k]} · ${ids.length}</h3><div class="tools">${ids.map((v) => `<button class="ref" onclick="entry('${v}')">${v} · ${esc(dbIntel[v].name)}</button>`).join("")}</div>`
       : "";
   })
   .join("")}`,
  );
}
function risk(x) {
  if (x.score == null && x.epss == null && !x.kev) return null;
  return Math.round(
    3 * (x.score || 0) +
      20 * (x.epss || 0) +
      (x.kev ? 40 : 0) +
      (watched(x) ? 10 : 0),
  );
}
function riskLabel(x) {
  const n = risk(x);
  return `<span class="score" style="color:${n == null ? "#95a4b8" : n >= 70 ? colors[0] : n >= 40 ? colors[1] : colors[3]}">${n ?? "—"}</span>`;
}
function riskInfo(x) {
  return `<details class="risk"><summary>SAQ Risk · ${riskLabel(x)} / 100</summary><p>CVSS × 3 = ${x.score == null ? "—" : (3 * x.score).toFixed(1)} · EPSS × 20 = ${x.epss == null ? "—" : (x.epss * 20).toFixed(2)} · KEV +${x.kev ? 40 : 0} · ${names()[3]} +${watched(x) ? 10 : 0}</p><small>${t("Приоритет проверки, округлённый до целого. Пропуски дают 0 баллов. Низкий балл не исключает угрозу.", "Тексеру басымдығы бүтін санға дейін дөңгелектенеді. Дерек жоқ болса, 0 балл беріледі. Төмен балл қауіп жоқ деген сөз емес.", "Rounded review priority. Missing values contribute zero. A low score does not rule out risk.")}</small></details>`;
}
function riskPage() {
  let r = rows.filter(fresh).sort((a, b) => (risk(b) ?? -1) - (risk(a) ?? -1));
  let top = rows.filter((x) => risk(x) >= 70).sort((a, b) => risk(b) - risk(a));
  return (
    heading(
      names()[12],
      t(
        "Изменения в списке наблюдения",
        "Бақылау тізіміндегі өзгерістер",
        "Watchlist changes",
      ),
      `<button onclick="editWatch()">${t("Настроить наблюдение", "Бақылауды баптау")}</button>${r.length ? `<button class="primary" onclick="markSeen()">${t("Отметить все просмотренными", "Барлығын қаралған деп белгілеу")}</button>` : ""}`,
    ) +
    `<div class="card"><div class="pad"><h2>${r.length} · ${names()[3]}</h2><p>${watch.length ? esc(watch.join(", ")) : t("Добавьте продукты, чтобы получать уведомления на этой странице.", "Осы бетте хабарлама алу үшін өнімдерді қосыңыз.", "Add products to see alerts here.")}</p></div>${r.length ? table(r.slice(0, 20)) : ""}</div>
 <div class="card" style="margin-top:16px"><div class="row pad"><h2>SAQ Risk ≥ 70 · ${top.length}</h2><button onclick="download(rows.filter(x=>risk(x)>=70).map(x=>({id:x.id,risk:risk(x),kev:x.kev,epss:x.epss,cvss:x.score})),'priority')">JSON</button></div>${table(top.slice(0, 15))}</div>`
  );
}
function extraNames() {
  return [
    t("Казахстан", "Қазақстан", "Kazakhstan"),
    t("Антифишинг", "Антифишинг", "Anti-phishing"),
    t("База ATT&CK", "ATT&CK базасы", "ATT&CK library"),
    t("Уведомления", "Хабарламалар", "Alerts"),
    "AI Benchmark",
  ];
}
function localStrip() {
  let list = selectedNews(),
    v = list[0];
  return `<div class="pulse"><button onclick="go(9)" class="newslead"><span class="tag">KZ · ${t("Публикации", "Жарияланымдар", "Coverage")}</span><span>${v ? esc(v[1]) : names()[9]}</span></button><button onclick="go(10)" class="plain">${icon(1)}${names()[10]}</button></div>`;
}
function intelInit() {
  indexPh();
  try {
    let z = JSON.parse(localStorage.saqNews || "null");
    if (z && Array.isArray(z[0]) && Date.parse(z[1]) > Date.parse(newsAt)) {
      news = [...new Map([...news, ...z[0]].map((x) => [x[2], x])).values()];
      newsAt = z[1];
    }
  } catch {}
  if (!offline) {
    updateNews();
    setInterval(updateNews, 900000);
    setInterval(() => {
      if (page === 10) loadPh();
    }, 300000);
  }
}
function licenses() {
  show("SAQ · Data", `<p>${esc(intel.license)}</p>`);
}
const deepLinks = {
  benchmark: 13,
  kazakhstan: 9,
  phishing: 10,
  attack: 11,
  alerts: 12,
  brief: 8,
  watch: 3,
  cve: 1,
  kev: 2,
  sources: 6,
};
function routeLink() {
  let route = location.hash.slice(1);
  if (Object.hasOwn(deepLinks, route)) go(deepLinks[route]);
  else if (/^CVE-[0-9]{4}-[0-9]+$/.test(route)) detail(route);
  else go(0);
}
window.addEventListener("hashchange", () => {
  if (cat) routeLink();
});
intelInit();
start();
