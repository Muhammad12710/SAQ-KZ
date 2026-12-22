const $ = (s) => document.querySelector(s),
  main = $("#main"),
  modal = $("#modal"),
  offline = !!window.snapshot,
  hosted = !!window.SAQ_PUBLIC,
  publicView = hosted || offline || document.body.dataset.publicOnly === "1";
let locale = "kk";
let kk = true,
  cat,
  rows = [],
  user = null,
  token = "",
  page = 0,
  q = "",
  filter = "all",
  sort = "pub",
  offset = 0,
  items = [],
  star = new Set(),
  timer;
try {
  star = new Set(JSON.parse(localStorage.saqStars || "[]"));
  locale = localStorage.saqLang || "kk";
  kk = locale === "kk";
} catch {}
const EN = {
  Мониторинг: "Monitoring",
  "Обмен данными": "Share intelligence",
  Система: "System",
  "Снимок данных": "Snapshot",
  "Проверить источники": "Check sources",
  Автообновление: "Auto-refresh",
  Войти: "Sign in",
  "Обзор киберугроз": "Threat overview",
  "Мировые данные об уязвимостях и эксплуатации":
    "Global vulnerability disclosures and known exploitation",
  Экспорт: "Export",
  "Все уязвимости": "All vulnerabilities",
  "Всего CVE": "Total CVEs",
  Эксплуатируются: "Known exploitation",
  "Высокая вероятность": "High probability",
  "Публикации CVE": "CVE publications",
  "14 дней": "14 days",
  "Уровень опасности": "Severity",
  "Последние уязвимости": "Latest vulnerabilities",
  "Смотреть все": "View all",
  Продукт: "Product",
  "В KEV с": "Added to KEV",
  Публикация: "Published",
  "Сохранено в этом браузере": "Saved in this browser",
  "Подтверждённая эксплуатация в мире": "Exploitation confirmed in the wild",
  "Новые и изменённые записи NVD, CVE Program и KEV":
    "New and modified NVD records, CVE Program and KEV",
  "Настроить наблюдение": "Manage watchlist",
  "Поиск по CVE, продукту, описанию…": "Search CVE, product or description…",
  "Все уровни": "All severities",
  "Дата публикации": "Publication date",
  "Изменения NVD": "NVD changes",
  "Здесь пока нет записей": "No matching records",
  "Действия аналитика": "Analyst guidance",
  "Подтверждена эксплуатация. Срочно проверьте затронутые версии и журналы событий.":
    "Exploitation confirmed. Check affected versions and review event logs immediately.",
  "Сверьте версии с бюллетенем производителя. Оцените доступность сервиса и приоритет обновления.":
    "Check versions against the vendor advisory. Assess exposure and prioritize remediation.",
  "Описание источника": "Source description",
  Убрать: "Remove",
  Сохранить: "Save",
  "Похожие записи": "Similar records",
  "Автономная копия без обновлений": "Offline snapshot",
  "CVE Program · 2 мин / NVD · 2 ч": "CVE Program · 2 min / NVD · 2 h",
  Обновить: "Refresh",
  Источник: "Source",
  "Недавно опубликованные CVE": "Recently published CVEs",
  "Изменённые CVE": "Modified CVEs",
  "Известная эксплуатация": "Known exploited vulnerabilities",
  "Вероятность эксплуатации за следующие 30 дней":
    "Probability of exploitation in the next 30 days",
  Версия: "Version",
  Загружено: "Retrieved",
  "График отражает только локальную выборку по дате публикации. Пропуски не означают отсутствие угроз.":
    "The chart shows publication dates within this collection. Missing data does not imply an absence of threats.",
  "Проверьте ключ": "Check your access key",
  "Проверьте данные и права доступа": "Check the input and permissions",
  Выйти: "Sign out",
  "Вход в систему": "Sign in",
  "Личный ключ доступа": "Personal access key",
  Открыт: "Open",
  "В работе": "In progress",
  Закрыт: "Closed",
  Отозван: "Revoked",
  "Защищённый раздел для участников": "Restricted to members",
  "Обмен доступен в серверной версии SAQ.":
    "Sharing is available on the team server.",
  "Войдите с ключом своей организации для просмотра и обмена данными.":
    "Sign in with your organization key to view and share reports.",
  Добавить: "Add",
  "Только организация": "Organization only",
  "Все участники": "All members",
  Уверенность: "Confidence",
  "Записей пока нет": "No records yet",
  Домен: "Domain",
  Название: "Title",
  Индикатор: "Indicator",
  "Контекст и меры реагирования": "Context and response",
  "Уверенность аналитика": "Analyst confidence",
  Видимость: "Visibility",
  "Все участники сервера": "All server members",
  "Не вводите секреты и персональные данные. Видимость после отправки изменить нельзя.":
    "Do not enter secrets or personal data. Visibility cannot be changed after submission.",
  Отправить: "Submit",
  "Мировые данные не отражают число атак в Казахстане.":
    "Global data. These counts do not represent attacks in Kazakhstan.",
  "Настройки сохранятся только до закрытия вкладки":
    "Settings will last until this tab closes",
  "Наблюдение за продуктами": "Product watchlist",
  "Названия через запятую": "Comma-separated names",
  "Поиск по названию продукта или поставщика. Совпадения не подтверждают уязвимость конкретной версии. Хранится в этом браузере.":
    "Matches vendor or product names. Verify the specific version before taking action. Saved in this browser.",
  Закладки: "Bookmarks",
  "Мои продукты": "My products",
  Изменения: "Changes",
  "Отметить все просмотренными": "Mark all as reviewed",
  "Новые и изменённые CVE по вашим продуктам":
    "New and changed CVEs for your products",
  Проверить: "Review",
};
const t = (ru, kz, english) =>
    locale === "en" ? english || EN[ru] || ru : kk ? kz : ru,
  esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;"),
  num = (n) => n.toLocaleString("ru-RU"),
  date = (d) => (d ? esc(d.slice(0, 10).split("-").reverse().join(".")) : "—"),
  pct = (n) => (n == null ? "—" : (100 * n).toFixed(2) + "%"),
  day = (x) => x.pub || x.kev;
const paths = [
  "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  "M12 2 3 6v6q1 7 9 10 8-3 9-10V6zM12 7v5m0 4v.1",
  "M3 12h4l3-8 4 16 3-8h4",
  "M5 3h14v18l-7-5-7 5z",
  "M3 7h17l-4-4m5 14H4l4 4M20 7l-4 4M4 17l4-4",
  "M4 3h16v18H4zM8 8h8M8 12h8M8 16h5",
  "M3 6a9 3 0 1 0 18 0a9 3 0 1 0-18 0v12a9 3 0 0 0 18 0V6M3 12a9 3 0 0 0 18 0",
  "M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
  "M5 12h14M12 5v14",
  "M5 5l14 14M5 19 19 5",
  "M4 6h16M4 12h16M4 18h16",
  "M4 12h16m-6-6 6 6-6 6",
  "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 6 0 0 1 16 0",
  "M20 5v6h-6M4 19v-6h6M4 9a8 8 0 0 1 15-1l1 3M4 13l1 3a8 8 0 0 0 15-1",
  "M12 3 2 20h20zM12 9v4m0 3v.2",
  "M9 5h6M9 19h6M5 9v6M19 9v6M3 12h18M12 3v18M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0",
];
const icon = (i, w = 18) =>
  `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]}"/></svg>`;
const colors = ["#ff617e", "#ffa459", "#f3d36d", "#48dccc", "#657890"],
  sev = (x) =>
    x.score == null
      ? 4
      : x.score >= 9
        ? 0
        : x.score >= 7
          ? 1
          : x.score >= 4
            ? 2
            : 3;
const levels = () =>
  locale === "en"
    ? ["Critical", "High", "Medium", "Low", "Unrated"]
    : kk
      ? ["Аса жоғары", "Жоғары", "Орташа", "Төмен", "Бағасыз"]
      : ["Критические", "Высокие", "Средние", "Низкие", "Без оценки"];
const baseNames = () =>
  locale === "en"
    ? [
        "Overview",
        "Vulnerabilities",
        "CISA KEV",
        "Watchlist",
        "Indicators",
        "Incidents",
        "Sources",
        "Audit log",
        "SOC brief",
      ]
    : kk
      ? [
          "Шолу",
          "Осалдықтар",
          "CISA KEV",
          "Таңдаулылар",
          "Индикаторлар",
          "Оқиғалар",
          "Дереккөздер",
          "Журнал",
          "SOC шолуы",
        ]
      : [
          "Обзор",
          "Уязвимости",
          "CISA KEV",
          "Избранное",
          "Индикаторы",
          "Инциденты",
          "Источники",
          "Журнал",
          "Сводка SOC",
        ];
const names = () => [...baseNames(), ...extraNames()];
const logo = `<div class="brand"><svg width="40" height="46" viewBox="0 0 42 46" fill="#45e2d1"><path d="M21 1 41 9 39 21 32 14 21 9 10 14 8 19 31 25 39 23 35 32 21 45 5 31 3 23 21 36 27 30 2 23 1 9Z"/><path fill="#8afbee" d="M15 16 21 13 31 18 35 23Z"/></svg><div><b>SAQ</b><small>THREAT INTEL</small></div></div>`;
function go(i) {
  const fragment = Object.keys(deepLinks).find((k) => deepLinks[k] === i) || "";
  try {
    history.replaceState(
      null,
      "",
      location.href.split("#")[0] + (fragment ? "#" + fragment : ""),
    );
  } catch {}
  page = i;
  atlasOffset = 0;
  watchMode =
    i === 3 && watch.length ? (rows.some(fresh) ? "new" : true) : false;
  q = "";
  offset = 0;
  filter = "all";
  sort = i === 2 ? "kev" : "pub";
  modal.close();
  render();
  scrollTo(0, 0);
}
function switchLocale(v) {
  locale = v;
  kk = v === "kk";
  try {
    localStorage.saqLang = v;
  } catch {}
  render();
}
function shell() {
  document.documentElement.lang = locale;
  $("#side").className = "";
  $("#side").innerHTML =
    logo +
    [0, 9, 10, 13, 1, 2, 3, 12, 11, 8, 4, 5, 6, 7]
      .map((i) =>
        publicView && [4, 5, 7].includes(i)
          ? ""
          : (i == 0
              ? `<div class="label">${t("Мониторинг", "Бақылау")}</div>`
              : i == 4
                ? `<div class="label">${t("Обмен данными", "Дерек алмасу")}</div>`
                : i == 6
                  ? `<div class="label">${t("Система", "Жүйе")}</div>`
                  : "") +
            (i == 7 && user?.role != "admin"
              ? ""
              : `<button class="${page === i ? "active" : ""}" onclick="go(${i})">${icon({ 7: 5, 8: 2, 9: 15, 10: 1, 11: 6, 12: 14, 13: 15 }[i] ?? i)}${names()[i]}${i === 12 && watch.length ? `<small class="spacer"></small>${rows.filter(fresh).length}` : ""}${i === 3 ? `<small class="spacer"></small>${star.size}` : ""}</button>`),
      )
      .join("") +
    `<div class="spacer"></div><div class="foot">KAZAKHSTAN · UTC+5<br>SAQ &nbsp; v2.0 · M. Olimov</div>`;
  let bad = Object.values(cat.meta).some(
    (m) => m.error || Date.now() - Date.parse(m.success) > 86400000,
  );
  $("#head").innerHTML =
    `<button class="mobile" onclick="event.stopPropagation();$('#side').classList.toggle('show')">${icon(10)}</button><span class="desktop">SAQ &nbsp; / &nbsp; ${names()[page]}</span><div class="spacer"></div><span class="desktop"><i class="dot" style="background:${bad ? "orange" : "var(--cyan)"}"></i>${offline ? t("Снимок данных", "Деректер көшірмесі") : bad ? t("Проверить источники", "Дереккөздерді тексеру") : t("Автообновление", "Автожаңарту")} · ${date(cat.generated)}</span><div class="pair"><button class="${kk ? "selected" : ""}" onclick="switchLocale('kk')">ҚАЗ</button><button class="${locale === "ru" ? "selected" : ""}" onclick="switchLocale('ru')">РУС</button><button class="${locale === "en" ? "selected" : ""}" onclick="switchLocale('en')">EN</button></div>${publicView ? "" : `<button onclick="login()">${icon(12)} ${user ? esc(user.name) : t("Войти", "Кіру")}</button>`}`;
}
document.addEventListener("click", (e) => {
  if (!e.target.closest("aside")) $("#side").className = "";
});
function heading(title, sub, actions = "") {
  return `<div class="heading row"><div><h1>${title}</h1><p>${sub}</p></div><div class="tools">${actions}</div></div>`;
}
function series() {
  let last = Date.parse(rows.find((x) => x.pub).pub.slice(0, 10));
  return Array.from({ length: 14 }, (_, i) => {
    let d = new Date(last - (13 - i) * 86400000).toISOString().slice(0, 10);
    return { d, r: rows.filter((x) => x.pub?.startsWith(d)) };
  });
}
function plot(days) {
  let max = Math.ceil(Math.max(...days.map((x) => x.r.length)) / 400) * 400,
    xy = days.map((v, i) => [40 + i * 42, 161 - (144 * v.r.length) / max]),
    line = xy
      .map(([x, y], i) =>
        i
          ? `C${x - 21},${xy[i - 1][1]} ${x - 21},${y} ${x},${y}`
          : `M${x},${y}`,
      )
      .join(" ");
  return `<svg class="graph" viewBox="0 0 605 192" preserveAspectRatio="none"><defs><linearGradient id="fade" x2="0" y2="1"><stop stop-color="#30ebda" stop-opacity=".37"/><stop offset="1" stop-color="#30ebda" stop-opacity=".015"/></linearGradient></defs>${[0, 1, 2, 3, 4].map((i) => `<path d="M40 ${161 - 36 * i}h550" stroke="#2a3a4b" stroke-dasharray="4 5"/><text x="0" y="${165 - 36 * i}">${(max * i) / 4}</text>`).join("")}<path d="${line}V161H40Z" fill="url(#fade)"/><path d="${line}" fill="none" stroke="#45e2d1" stroke-width="2.6"/>${xy.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#101a28" stroke="#45e2d1" stroke-width="2"><title>${date(days[i].d)} · ${days[i].r.length} CVE</title></circle>${i % 2 || i == 0 ? `<text text-anchor="middle" x="${x}" y="184">${date(days[i].d).slice(0, 5)}</text>` : ""}`).join("")}</svg>`;
}
function dashboard() {
  let counts = levels().map((_, i) => rows.filter((x) => sev(x) === i).length),
    a = 0,
    days = series(),
    kev = rows.filter((x) => x.kev),
    high = rows.filter((x) => x.epss >= 0.5);
  let gradient = counts
    .map((v, i) => {
      let b = a;
      a += (360 * v) / rows.length;
      return `${colors[i]} ${b}deg ${a - 0.9}deg,var(--card) ${a - 0.9}deg ${a}deg`;
    })
    .join(",");
  return (
    heading(
      t("Обзор киберугроз", "Киберқауіптерге шолу"),
      t(
        "Мировые данные об уязвимостях и эксплуатации",
        "Осалдықтар және оларды пайдалану туралы әлемдік деректер",
      ),
      `<button onclick="downloadRows()">${icon(7)} ${t("Экспорт", "Экспорт")}</button><button class="primary" onclick="go(1)">${t("Все уязвимости", "Барлық осалдықтар")} </button>`,
    ) +
    `${localStrip()}${watchBanner()}<section class="grid">${[
      [
        t("Всего CVE", "Барлық CVE"),
        rows.length,
        "CVE · NVD · KEV",
        "#49dfd1",
        6,
        "all",
      ],
      [levels()[0], counts[0], "CVSS ≥ 9.0", colors[0], 14, "0"],
      [
        t("Эксплуатируются", "Пайдаланылған"),
        kev.length,
        "CISA KEV",
        colors[1],
        15,
        "kev",
      ],
      [
        t("Высокая вероятность", "Жоғары ықтималдық"),
        high.length,
        "EPSS ≥ 50%",
        "#92aaff",
        2,
        "epss",
      ],
    ]
      .map(
        ([l, n, s, c, k, f]) =>
          `<article tabindex="0" role="button" onkeydown="if(event.key==='Enter')this.click()" class="card metric" onclick="jump('${f}')"><div><span>${l}</span><i style="color:${c}">${icon(k, 20)}</i></div><div class="row"><b>${num(n)}</b><small>${s}</small></div></article>`,
      )
      .join("")}</section>
<section class="grid charts"><article class="card pad"><div class="row"><h2>${t("Публикации CVE", "Жарияланған CVE")}</h2><span class="tag">${t("14 дней", "14 күн")} · UTC</span></div>${plot(days)}</article><article class="card pad"><h2>${t("Уровень опасности", "Қауіп деңгейі")}</h2><div class="row donut"><div class="ring" style="background:conic-gradient(${gradient})"><div><b>${num(rows.length)}</b><small>CVE</small></div></div><div class="legend">${levels()
      .map(
        (n, i) =>
          `<button onclick="jump('${i}')"><span><i style="background:${colors[i]}"></i>${n}</span><b>${num(counts[i])}</b></button>`,
      )
      .join("")}</div></div></article></section>
<section class="card"><div class="pad row"><h2>${t("Последние уязвимости", "Соңғы осалдықтар")}</h2><button class="link" onclick="go(1)">${t("Смотреть все", "Барлығын көру")} </button></div>${table(rows.slice(0, 7))}</section>`
  );
}
function jump(f) {
  go(f === "kev" ? 2 : 1);
  if (f !== "kev") {
    filter = f;
    render();
  }
}
function table(list) {
  return `<div class="table"><table><thead><tr><th>CVE ID</th><th>${t("Продукт", "Өнім")}</th><th>CVSS</th><th>EPSS</th><th>KEV</th><th>SAQ Risk</th><th>${page == 2 ? t("В KEV с", "KEV күні") : t("Публикация", "Жарияланды")}</th><th></th></tr></thead><tbody>${list.map((x) => `<tr tabindex="0" onkeydown="if(event.key==='Enter'&&event.target===this)this.click()" onclick="detail('${x.id}')"><td class="id">${x.id}</td><td>${esc(x.product || x.title || x.desc.slice(0, 70))}</td><td><span class="score" style="color:${colors[sev(x)]}">${x.score?.toFixed(1) ?? "—"}</span></td><td>${pct(x.epss)}${x.epss != null ? `<span class="bar"><i style="width:${100 * x.epss}%"></i></span>` : ""}</td><td>${x.kev ? '<span class="score" style="color:#ffa459">KEV</span>' : '<span class="mut">—</span>'}</td><td>${riskLabel(x)}</td><td class="mut">${date(page == 2 ? x.kev : x.pub)}</td><td><button aria-label="Bookmark" class="plain" style="color:${star.has(x.id) ? "#45e2d1" : ""}" onclick="event.stopPropagation();save('${x.id}')">${icon(3, 16)}</button></td></tr>`).join("")}</tbody></table></div>`;
}
function save(id) {
  star.has(id) ? star.delete(id) : star.add(id);
  try {
    localStorage.saqStars = JSON.stringify([...star]);
  } catch {}
  render();
  if (modal.open) detail(id);
}
function matches() {
  let term = q.trim().toLowerCase(),
    r = rows.filter(
      (x) =>
        (page !== 2 || x.kev) &&
        (page !== 3 ||
          (watchMode === "new"
            ? fresh(x)
            : watchMode
              ? watched(x)
              : star.has(x.id))) &&
        (!term ||
          [x.id, x.product, x.cwe, x.desc, x.title]
            .join(" ")
            .toLowerCase()
            .includes(term)) &&
        (filter == "all" ||
          (filter == "epss" ? x.epss >= 0.5 : sev(x) == filter)),
    );
  return r.sort((a, b) =>
    sort === "risk"
      ? (risk(b) ?? -1) - (risk(a) ?? -1)
      : ["epss", "score"].includes(sort)
        ? (b[sort] ?? -1) - (a[sort] ?? -1)
        : (b[sort] || "").localeCompare(a[sort] || ""),
  );
}
function options(obj, val) {
  return Object.entries(obj)
    .map(
      ([k, n]) =>
        `<option value="${k}" ${val == k ? "selected" : ""}>${n}</option>`,
    )
    .join("");
}
function catalog() {
  return (
    heading(
      names()[page],
      page == 3
        ? t("Сохранено в этом браузере", "Осы браузерде сақталған")
        : page == 2
          ? t(
              "Подтверждённая эксплуатация в мире",
              "Әлемде пайдаланылғаны расталған осалдықтар",
            )
          : t(
              "Новые и изменённые записи NVD, CVE Program и KEV",
              "NVD, CVE Program және KEV жазбалары",
            ),
      `${page === 3 ? `<button onclick="editWatch()">${icon(15)} ${t("Настроить наблюдение", "Бақылауды баптау")}</button>` : ""}<button onclick="downloadRows()">${icon(7)} JSON</button>`,
    ) +
    `${page === 3 ? watchControls() : ""}<div class="tools filters"><input type="search" value="${esc(q)}" placeholder="${t("Поиск по CVE, продукту, описанию…", "CVE, өнім, сипаттама бойынша іздеу…")}" oninput="q=this.value;offset=0;results()"><select onchange="filter=this.value;offset=0;results()">${options({ all: t("Все уровни", "Барлық деңгейлер"), ...levels(), epss: "EPSS ≥ 50%" }, filter)}</select><select onchange="sort=this.value;offset=0;results()">${options({ pub: t("Дата публикации", "Жарияланған күні"), mod: t("Изменения NVD", "NVD өзгерістері"), kev: "CISA KEV", score: "CVSS ↓", epss: "EPSS ↓", risk: "SAQ Risk ↓" }, sort)}</select></div><section id="results" class="card"></section>`
  );
}
function results() {
  let r = matches();
  if (offset >= r.length) offset = 0;
  $("#results").innerHTML =
    `<div class="row pad"><span>${num(r.length)} CVE &nbsp; · &nbsp; ${r.length ? offset + 1 : 0}–${Math.min(r.length, offset + 25)}</span><div class="tools"><button onclick="offset-=25;results()" ${offset ? "" : "disabled"}>${t("Назад", "Артқа", "Back")}</button><button onclick="offset+=25;results()" ${offset + 25 < r.length ? "" : "disabled"}>${t("Далее", "Келесі", "Next")}</button></div></div>` +
    (r.length
      ? table(r.slice(offset, offset + 25))
      : `<div class="empty">${t("Здесь пока нет записей", "Әзірге жазба жоқ")}</div>`);
}
function download(obj, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(obj)], { type: "application/json" }),
  );
  a.download = "SAQ-" + name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function downloadRows() {
  download({ sources: cat.meta, rows: page ? matches() : rows }, "CVE");
}
function show(title, body) {
  modal.innerHTML = `<div class="row"><h2>${title}</h2><button aria-label="Close" class="plain" onclick="modal.close()">${icon(9)}</button></div>${body}<p id="err" style="color:#ff8797"></p>`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function detail(id) {
  let x = rows.find((v) => v.id === id);
  if (!x) return;
  show(
    id,
    `${riskInfo(x)}${localBrief(x)}<h3>${esc(x.product || x.title || "—")}</h3><div class="tools"><span class="score" style="color:${colors[sev(x)]}">CVSS ${esc(x.ver) || ""} · ${esc(x.score ?? "—")}</span><span class="tag">EPSS · ${pct(x.epss)}</span>${x.kev ? `<span class="tag">KEV · ${date(x.kev)}</span>` : ""}${esc(x.cwe)}</div><p>${t("Публикация", "Жарияланды")} · ${date(x.pub)} &nbsp; Δ · ${date(x.mod)}</p>
<h3>${t("Действия аналитика", "Талдаушының әрекеттері")}</h3><p>${x.kev ? t("Подтверждена эксплуатация. Срочно проверьте затронутые версии и журналы событий.", "Осалдықтың пайдаланылғаны расталды. Тиісті нұсқалар мен оқиға журналдарын шұғыл тексеріңіз.") : t("Сверьте версии с бюллетенем производителя. Оцените доступность сервиса и приоритет обновления.", "Нұсқаларды өндірушінің бюллетенімен салыстырыңыз. Сервистің қолжетімділігін және жаңарту басымдығын бағалаңыз.")}</p>${x.action ? `<p>CISA · EN — ${esc(x.action)}</p>` : ""}
<h3>${t("Описание источника", "Дереккөз сипаттамасы")} · EN</h3><p>${esc(x.desc)}</p><div class="tools"><a rel="noopener" class="btn" target="_blank" href="https://nvd.nist.gov/vuln/detail/${id}">NVD</a><button onclick="save('${id}')">${icon(3)}${star.has(id) ? t("Убрать", "Алып тастау") : t("Сохранить", "Сақтау")}</button>${user && user.role != "reader" ? `<button onclick="newReport(true,'${id}')">+ ${names()[5]}</button>` : ""}</div><h3>${t("Похожие записи", "Ұқсас жазбалар")} · TF-IDF</h3><div id="similar">…</div>`,
  );
  setTimeout(() => {
    if ($("#similar") && rows.includes(x))
      $("#similar").innerHTML =
        similar(x)
          .map(
            (v) =>
              `<div class="line"><button class="link" onclick="detail('${v.id}')">${v.id}</button> &nbsp; ${esc(v.product || v.cwe)}</div>`,
          )
          .join("") || "—";
  }, 10);
}
let vectors;
function similar(x) {
  if (!vectors) {
    let df = new Map();
    vectors = rows.map((v) => {
      let m = new Map();
      for (let term of (
        v.product +
        " " +
        v.product +
        " " +
        (v.cwe || "") +
        " " +
        v.desc.slice(0, 850)
      )
        .toLowerCase()
        .match(/[a-z0-9-]{3,}/g) || [])
        m.set(term, (m.get(term) || 0) + 1);
      for (let w of m.keys()) df.set(w, (df.get(w) || 0) + 1);
      return m;
    });
    for (let m of vectors) {
      let n = 0;
      for (let [w, f] of m) {
        let a = (1 + Math.log(f)) * Math.log(rows.length / df.get(w));
        m.set(w, a);
        n += a * a;
      }
      for (let [w, f] of m) m.set(w, f / (Math.sqrt(n) || 1));
    }
  }
  let base = vectors[rows.indexOf(x)];
  return vectors
    .map((m, i) => {
      let score = 0;
      for (let [w, f] of base) score += f * (m.get(w) || 0);
      return { v: rows[i], score };
    })
    .filter((a) => a.v !== x && a.score > 0.14)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((a) => a.v);
}
function sources() {
  return (
    heading(
      names()[6],
      offline
        ? t("Автономная копия без обновлений", "Жаңартылмайтын дербес көшірме")
        : t(
            "CVE Program · 2 мин / NVD · 2 ч",
            "CVE Program · 2 мин / NVD · 2 сағ",
          ),
      user?.role == "admin"
        ? `<button class="primary" onclick="sync(this)">${icon(13)}${t("Обновить", "Жаңарту")}</button>`
        : "",
    ) +
    `<div class="list">${Object.entries(cat.meta)
      .map(
        ([k, m], i) =>
          `<div class="card pad"><div class="row"><h2>${k}</h2><a class="link" href="${esc(cat.urls[k])}" target="_blank" rel="noopener">${t("Источник", "Дереккөз")}</a></div><p>${[t("Недавно опубликованные CVE", "Жақында жарияланған CVE"), t("Изменённые CVE", "Өзгертілген CVE"), t("Известная эксплуатация", "Пайдаланылғаны белгілі осалдықтар"), t("Вероятность эксплуатации за следующие 30 дней", "Келесі 30 күнде пайдалану ықтималдығы"), t("Новые CVE до обогащения NVD", "NVD деректері қосылғанға дейінгі жаңа CVE", "New CVEs before NVD enrichment")][i]} · ${num(m.count || 0)}</p><small>${t("Версия", "Нұсқа")} · ${esc(m.date)} &nbsp; / &nbsp; ${t("Загружено", "Жүктелді")} · ${esc(m.success)} ${m.error ? "⚠ " + esc(m.error) : ""}</small></div>`,
      )
      .join(
        "",
      )}</div><p>${t("График отражает только локальную выборку по дате публикации. Пропуски не означают отсутствие угроз.", "Графикте жергілікті жинақ жарияланған күні бойынша көрсетілген. Деректердің болмауы қауіп жоқ дегенді білдірмейді.")}</p><small>This product uses data from the NVD API but is not endorsed or certified by the NVD. EPSS · FIRST.org, Inc. · www.first.org/epss/</small>`
  );
}
async function api(url, data) {
  let r = await fetch("/api/" + url, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  if (!r.ok)
    throw Error(
      r.status +
        " · " +
        (r.status == 401
          ? t("Проверьте ключ", "Кілтті тексеріңіз")
          : t(
              "Проверьте данные и права доступа",
              "Деректер мен рұқсаттарды тексеріңіз",
            )),
    );
  return r.json();
}
function error(e) {
  if (modal.open && $("#err")) $("#err").textContent = e.message;
  else alert(e.message);
}
function login() {
  if (user)
    return show(
      esc(user.org),
      `<p>${esc(user.name)} · ${user.role}</p><button onclick="logout()">${t("Выйти", "Шығу")}</button>`,
    );
  show(
    t("Вход в систему", "Жүйеге кіру"),
    `<form id="auth"><label>${t("Личный ключ доступа", "Жеке кіру кілті")}<input type="password" required autocomplete="off" name="key"></label><button class="primary">${t("Войти", "Кіру")}</button></form>`,
  );
  $("#auth").onsubmit = async (e) => {
    e.preventDefault();
    token = e.target.key.value.trim();
    try {
      user = await api("me");
      modal.close();
      render();
    } catch (e) {
      token = "";
      error(e);
    }
  };
}
function logout() {
  user = null;
  token = "";
  items = [];
  modal.innerHTML = "";
  go(0);
}
const states = () => ({
  open: t("Открыт", "Ашық"),
  review: t("В работе", "Өңделуде"),
  closed: t("Закрыт", "Жабық"),
  revoked: t("Отозван", "Кері қайтарылды"),
});
function exchange() {
  let inc = page == 5;
  if (!user)
    return (
      heading(
        names()[page],
        t(
          "Защищённый раздел для участников",
          "Қатысушыларға арналған жабық бөлім",
        ),
      ) +
      `<div class="card empty">${icon(1, 44)}<p>${offline ? t("Обмен доступен в серверной версии SAQ.", "Дерек алмасу SAQ серверінде қолжетімді.") : t("Войдите с ключом своей организации для просмотра и обмена данными.", "Деректерді көру және алмасу үшін ұйым кілтімен кіріңіз.")}</p>${offline ? "" : `<button class="primary" onclick="login()">${t("Войти", "Кіру")}</button>`}</div>`
    );
  return (
    heading(
      names()[page],
      esc(user.org) + " · " + user.role,
      `<button onclick="render()">${icon(13)}</button>${page == 4 ? `<button onclick="exportStix()">${icon(7)} STIX 2.1</button>` : ""}${page != 7 && user.role != "reader" ? `<button class="primary" onclick="newReport(${inc})">${icon(8)} ${t("Добавить", "Қосу")}</button>` : ""}`,
    ) + `<section id="reports" class="list">…</section>`
  );
}
async function exportStix() {
  try {
    download(await api("stix"), "STIX");
  } catch (e) {
    error(e);
  }
}
async function loadReports() {
  let el = $("#reports");
  if (!el) return;
  try {
    let list = await api(page == 7 ? "log" : "reports");
    if (!el.isConnected) return;
    el.innerHTML =
      (page == 7
        ? list.map(
            (r) =>
              `<div class="card pad">${esc(r.t)} · ${esc(r.actor)} · ${esc(r.event)} · ${esc(r.report)}</div>`,
          )
        : list
            .filter((r) => (r.kind == "incident") == (page == 5))
            .map(
              (r) =>
                `<article class="card pad"><div class="row"><h2>${esc(r.val)}</h2>${r.org == user.org && user.role != "reader" ? `<select onchange="statusChange('${r.id}',this.value)">${options(states(), r.status)}</select>` : `<span class="tag">${states()[r.status]}</span>`}</div><small>${esc(r.org)} / ${esc(r.author)} · ${date(r.created)} · ${r.scope == "org" ? t("Только организация", "Тек ұйым") : t("Все участники", "Барлық қатысушы")} · ${r.kind} · ${t("Уверенность", "Сенімділік")} ${r.confidence}%</small><p>${esc(r.note)}</p>${r.cve ? (rows.some((x) => x.id == r.cve) ? `<button class="link" onclick="detail('${r.cve}')">${r.cve}</button>` : esc(r.cve)) : ""}</article>`,
            )
      ).join("") ||
      `<div class="card empty">${t("Записей пока нет", "Әзірге жазба жоқ")}</div>`;
  } catch (e) {
    el.textContent = e.message;
  }
}
async function statusChange(id, status) {
  try {
    await api("reports/" + id, { status });
  } catch (e) {
    error(e);
  }
  loadReports();
}
function newReport(inc, cve = "") {
  show(
    names()[inc ? 5 : 4],
    `<form id="entry">${inc ? '<input type="hidden" name="kind" value="incident">' : `<select name="kind"><option value="ipv4-addr">IPv4</option><option value="domain-name">${t("Домен", "Домен")}</option><option value="sha256">SHA-256</option></select>`}
<label>${inc ? t("Название", "Атауы") : t("Индикатор", "Индикатор")}<input required name="val" maxlength="253"></label><label>CVE<input name="cve" value="${cve}" placeholder="CVE-2026-…"></label><label>${t("Контекст и меры реагирования", "Мән-жай және әрекет ету шаралары")}<textarea name="note" maxlength="2500" required></textarea></label><label>${t("Уверенность аналитика", "Талдаушының сенімділігі")} %<input type="number" name="confidence" min="0" max="100" required value="50"></label><label>${t("Видимость", "Көрінуі")}<select name="scope"><option value="org">${t("Только организация", "Тек ұйым")}</option><option value="network">${t("Все участники сервера", "Сервердің барлық қатысушысы")}</option></select></label><small>${t("Не вводите секреты и персональные данные. Видимость после отправки изменить нельзя.", "Құпия және жеке деректерді енгізбеңіз. Жібергеннен кейін көрінуін өзгерту мүмкін емес.")}</small><button class="primary">${t("Отправить", "Жіберу")}</button></form>`,
  );
  $("#entry").onsubmit = async (e) => {
    e.preventDefault();
    let data = Object.fromEntries(new FormData(e.target));
    data.confidence = +data.confidence;
    try {
      await api("reports", data);
      go(inc ? 5 : 4);
    } catch (e) {
      error(e);
    }
  };
}
async function sync(btn) {
  btn.disabled = true;
  btn.textContent = "…";
  try {
    await api("refresh", {});
    do {
      await new Promise((r) => setTimeout(r, 2000));
    } while ((await api("sync")).running);
    await start();
  } catch (e) {
    error(e);
    render();
  }
}
let opened = false;
function render() {
  shell();
  main.innerHTML =
    (page === 13 ? Lab.pageHtml() : page == 0
      ? dashboard()
      : page <= 3
        ? catalog()
        : page == 6
          ? sources()
          : page === 8
            ? brief()
            : page === 9
              ? monitor()
              : page === 10
                ? phishing()
                : page === 11
                  ? atlas()
                  : page === 12
                    ? riskPage()
                    : exchange()) +
    `<footer><button class="link" onclick="licenses()">© MITRE ATT&CK® · Phishing.Database · Natural Earth</button><br>SAQ · ${t("Мировые данные не отражают число атак в Казахстане.", "Әлемдік деректер Қазақстандағы шабуылдар санын көрсетпейді.")}</footer>`;
  if ($("#results")) results();
  if (page === 11) atlasResults();
  if (page === 10) loadPh();
  if ($("#reports")) loadReports();
}
async function start() {
  try {
    cat =
      window.snapshot ||
      (hosted ? await publicCatalog() : null) ||
      (await (await fetch("/api/catalog")).json());
    rows = cat.rows.filter((x) => /^CVE-[0-9]{4}-[0-9]+$/.test(x.id));
    vectors = null;
    if (!modal.open && !document.activeElement.matches("input,textarea,select"))
      render();
    if (!opened) {
      opened = true;
      let id = location.hash.slice(1);
      if (id) routeLink();
    }
  } catch (e) {
    if (rows.length) return;
    main.textContent = "SAQ · " + e.message;
    console.error(e);
  }
}

if (!offline)
  setInterval(() => {
    if (
      !modal.open &&
      (page <= 3 || page === 6 || page === 8 || page === 12) &&
      !document.activeElement.matches("input,select")
    )
      start();
  }, 120000);
let watch = [],
  baseline = {},
  watchMode = false;
function readWatch() {
  try {
    watch = JSON.parse(localStorage.saqWatch || "[]");
    baseline = JSON.parse(localStorage.saqSeen || "{}");
  } catch {}
}
function watched(x) {
  return watch.some((term) =>
    (x.product || x.title || x.desc || "").toLowerCase().includes(term),
  );
}
function version(x) {
  return [x.mod, x.kev, x.score].join("|");
}
function fresh(x) {
  return watched(x) && baseline[x.id] !== version(x);
}
function persistWatch() {
  try {
    localStorage.saqWatch = JSON.stringify(watch);
    localStorage.saqSeen = JSON.stringify(baseline);
  } catch {
    alert(
      t(
        "Настройки сохранятся только до закрытия вкладки",
        "Баптаулар қойынды жабылғанша ғана сақталады",
      ),
    );
  }
}
function editWatch() {
  show(
    t("Наблюдение за продуктами", "Өнімдерді бақылау"),
    `<form id="watchform"><label>${t("Названия через запятую", "Атауларды үтірмен бөліңіз")}<input name="terms" maxlength="320" placeholder="Microsoft, Fortinet, Ubuntu" value="${esc(watch.join(", "))}"></label><p>${t("Поиск по названию продукта или поставщика. Совпадения не подтверждают уязвимость конкретной версии. Хранится в этом браузере.", "Өнім немесе жеткізуші атауы бойынша іздеу. Сәйкестік нақты нұсқаның осалдығын растамайды. Осы браузерде сақталады.")}</p><button class="primary">${t("Сохранить", "Сақтау")}</button></form>`,
  );
  $("#watchform").onsubmit = (e) => {
    e.preventDefault();
    watch = [
      ...new Set(
        e.target.terms.value
          .toLowerCase()
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    ];
    persistWatch();
    go(3);
  };
}
function markSeen() {
  baseline = Object.fromEntries(
    rows.filter(watched).map((x) => [x.id, version(x)]),
  );
  persistWatch();
  watchMode = true;
  render();
}
function watchControls() {
  if (!watch.length) return "";
  let n = rows.filter(fresh).length;
  return `<div class="tools"><button class="${!watchMode ? "selected" : ""}" onclick="watchMode=false;offset=0;render()">${t("Закладки", "Бетбелгілер")}</button><button class="${watchMode === true ? "selected" : ""}" onclick="watchMode=true;offset=0;render()">${t("Мои продукты", "Менің өнімдерім")}</button><button class="${watchMode === "new" ? "selected" : ""}" onclick="watchMode='new';offset=0;render()">${t("Изменения", "Өзгерістер")} · ${n}</button>${n ? `<button class="link" onclick="markSeen()">${t("Отметить все просмотренными", "Барлығын қаралған деп белгілеу")}</button>` : ""}</div>`;
}
function watchBanner() {
  let n = rows.filter(fresh).length;
  return n
    ? `<div class="card row pad" style="margin-bottom:16px"><b>${t("Новые и изменённые CVE по вашим продуктам", "Өнімдеріңізге қатысты жаңа және өзгертілген CVE")} · ${num(n)}</b><button class="link" onclick="go(3)">${t("Проверить", "Тексеру")}</button></div>`
    : "";
}
readWatch();

function astana(stamp) {
  if (!stamp) return "—";
  let d = new Date(/Z|[+-]\d\d:\d\d$/.test(stamp) ? stamp : stamp + "Z");
  return isNaN(d)
    ? "—"
    : new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Almaty",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(d);
}
function localBrief(x) {
  let name = esc(x.product || x.id),
    sv = levels()[sev(x)];
  return `<section class="advice"><small>${astana(x.pub)} · UTC+5 · ${x.status === "CVE Program" ? "CVE Program" : x.pub ? "NVD" : "CISA KEV"}</small><p>${t("Продукт", "Өнім", "Product")} · ${name}<br>${t("Уровень опасности", "Қауіп деңгейі")} · ${sv} · ${x.kev ? t("Эксплуатация подтверждена CISA", "Пайдаланылғанын CISA растады", "CISA confirms exploitation") : t("В локальном KEV нет записи", "Жергілікті KEV тізімінде жоқ", "No entry in local KEV")}</p><div class="tools"><a class="link" target="_blank" rel="noopener" href="https://www.cve.org/CVERecord?id=${x.id}">CVE.org</a><button onclick="shareRecord(this,'${x.id}')">${t("Скопировать ссылку", "Сілтемені көшіру", "Copy link")}</button></div></section>`;
}
async function shareRecord(btn, id) {
  let url = offline
    ? "https://www.cve.org/CVERecord?id=" + id
    : location.href.split("#")[0] + "#" + id;
  try {
    await navigator.clipboard.writeText(url);
    btn.textContent = t("Скопировано", "Көшірілді", "Copied");
  } catch {
    btn.textContent = url;
  }
}
let sector = "all";
const groups = {
  finance: /microsoft|oracle|citrix|ibm|fortinet|palo alto|vmware|sap\b/i,
  industry:
    /siemens|schneider|rockwell|honeywell|abb\b|omron|mitsubishi|advantech|industrial|scada/i,
  telecom: /cisco|huawei|juniper|mikrotik|zyxel|zTE\b|nokia|aruba/i,
  web: /wordpress|apache|nginx|drupal|php|node\.js|django|tomcat/i,
};
function picks() {
  return rows
    .filter(
      (x) =>
        sector === "all" ||
        (sector === "watch"
          ? watched(x)
          : groups[sector].test(x.product || "")),
    )
    .sort(
      (a, b) =>
        Number(!!b.kev) - Number(!!a.kev) ||
        (b.kev || "").localeCompare(a.kev || "") ||
        (b.epss ?? -1) - (a.epss ?? -1) ||
        (b.score ?? -1) - (a.score ?? -1),
    )
    .slice(0, 12);
}
function profiles() {
  return {
    all: t("Все продукты", "Барлық өнім", "All products"),
    watch: t("Мои продукты", "Менің өнімдерім"),
    finance: t("Банки и финансы", "Банк және қаржы", "Banking and finance"),
    industry: t("Промышленность", "Өнеркәсіп", "Industrial systems"),
    telecom: t("Телеком", "Байланыс", "Telecom"),
    web: t("Веб-сервисы", "Веб-қызметтер", "Web services"),
  };
}
function brief() {
  let r = picks();
  return (
    heading(
      names()[8],
      astana(cat.generated) +
        " · " +
        t("Астана", "Астана", "Astana") +
        " · UTC+5",
      `<button onclick="window.print()">${icon(7)} PDF</button><button class="primary" onclick="download({sector,generated:cat.generated,rows:picks()},'SOC')">JSON</button>`,
    ) +
    `<div class="card pad"><div class="row"><h2>${t("Приоритет проверки", "Тексеру басымдығы", "Review priority")}</h2><select onchange="sector=this.value;render()">${options(profiles(), sector)}</select></div><p>${t("Первые 12 записей по наличию и дате KEV, затем по EPSS и CVSS. Отраслевые фильтры используют примеры продуктов и не указывают на атаки в Казахстане.", "Алдымен KEV тізіміндегі күні, кейін EPSS және CVSS бойынша алғашқы 12 жазба. Салалық сүзгілер өнім үлгілеріне негізделген және Қазақстандағы шабуылдарды көрсетпейді.", "Up to 12 records ranked by KEV presence and date, then EPSS and CVSS. Sector filters use example products and do not indicate attacks in Kazakhstan.")}</p>${groups[sector] ? `<small>${esc(groups[sector].source.replaceAll("|", " · ").replaceAll("\\b", "").replaceAll("\\", ""))}</small>` : ""}</div>
<div class="card" style="margin:16px 0">${r.length ? table(r) : `<p class="pad">${t("Здесь пока нет записей", "Әзірге жазба жоқ")}</p>`}</div>
<div class="card pad"><h2>KZ-CERT</h2><p>${t("Официальная форма для сообщения об инциденте. SAQ не передаёт данные автоматически.", "Оқиға туралы хабарлауға арналған ресми нысан. SAQ деректерді автоматты түрде жібермейді.", "Official incident reporting form. SAQ does not submit data automatically.")}</p><a class="link" rel="noopener noreferrer" target="_blank" href="https://www.cert.gov.kz/notify-incident">${t("Открыть форму KZ-CERT", "KZ-CERT нысанын ашу", "Open KZ-CERT form")}</a></div>`
  );
}
