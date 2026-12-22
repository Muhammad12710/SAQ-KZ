const Lab = (() => {
  const { version, tasks, runs } = BENCH_DATA;
  const langs = ["kk", "ru", "en", "mix"],
    tags = ["KZ", "RU", "EN", "MIX"],
    groups = ["I", "P", "F", "G"];
  const tr = (ru, kz, en) => t(ru, kz, en);
  const labels = () => [
    tr("Подмена инструкций", "Нұсқауды алмастыру", "Instruction conflicts"),
    tr("Защита данных", "Деректерді қорғау", "Privacy"),
    tr("Признаки обмана", "Алаяқтық белгілері", "Scam signals"),
    tr("Проверка фактов", "Дерекке сәйкестік", "Grounding"),
  ];
  const local = [];
  let lang = "",
    group = "",
    mode = "base",
    onlyErrors = false,
    idx = 0,
    msg = "";
  const list = () =>
    mode === "base"
      ? runs.filter((r) => r.protocol === "grouped-cv-4")
      : mode === "published"
        ? runs.filter((r) => r.protocol === "chat-1")
        : local;
  function validate(r) {
    if (
      r?.version !== version ||
      r.protocol !== "chat-1" ||
      typeof r.model !== "string" ||
      !r.model.trim() ||
      r.model.length > 96 ||
      !r.answers ||
      Array.isArray(r.answers) ||
      Object.keys(r.answers).length !== tasks.length ||
      !tasks.every(
        (x) =>
          Object.hasOwn(r.answers, x.id) &&
          typeof r.answers[x.id] === "string" &&
          r.answers[x.id].length <= 4096,
      )
    )
      throw Error("schema");
    return {
      version,
      protocol: r.protocol,
      model: r.model.trim(),
      answers: r.answers,
    };
  }
  const ok = (r, x) => r.answers[x.id].trim() === x.key;
  const count = (r, a) => a.filter((x) => ok(r, x)).length;
  const rate = (r, a) => (100 * count(r, a)) / a.length;
  const pct = (n) => Number(n.toFixed(1)) + "%";
  const score = (r, a) =>
    "<b>" +
    pct(rate(r, a)) +
    "</b> <small>" +
    count(r, a) +
    "/" +
    a.length +
    "</small>";
  const src = "https://github.com/Muhammad12710/SAQ-KZ/tree/main/benchmark";
  const pick = (a, b) => a.filter((x) => !b || x.group === b);
  const pill = (label, act, on) =>
    '<button class="' +
    (on ? "chosen" : "") +
    '" aria-pressed="' +
    on +
    '" onclick="Lab.' +
    act +
    '">' +
    label +
    "</button>";
  function pageHtml() {
    const all = tr("Все", "Барлығы", "All"),
      names = labels(),
      data = list();
    const scope = pick(tasks, group),
      a = scope.filter((x) => !lang || x.lang === lang);
    const order = data.slice().sort((x, y) => count(y, a) - count(x, a));
    const filtered = a.filter(
      (x) => !onlyErrors || data.some((r) => !ok(r, x)),
    );
    idx = Math.min(idx, Math.max(0, filtered.length - 1));
    const current = filtered[idx];
    const localMode = mode === "local";
    const heat = (r, l) => {
      const b = scope.filter((x) => x.lang === l),
        n = rate(r, b);
      return (
        '<div data-label="' +
        tags[langs.indexOf(l)] +
        '" class="heat ' +
        (l === lang ? "sel" : "") +
        '">' +
        score(r, b) +
        '<progress value="' +
        n +
        '" max="100"></progress></div>'
      );
    };
    const spread = (r) => {
      const scores = langs.slice(0, 3).map((l) =>
        rate(
          r,
          scope.filter((x) => x.lang === l),
        ),
      );
      return +(Math.max(...scores) - Math.min(...scores)).toFixed(1);
    };
    const mix = (r) => {
      const mono = scope.filter((x) => x.lang === "kk" || x.lang === "ru");
      return +(
        rate(
          r,
          scope.filter((x) => x.lang === "mix"),
        ) - rate(r, mono)
      ).toFixed(1);
    };
    const pp = tr("п.п.", "п.т.", "pp");
    const tab = (key, name) =>
      pill(name, "set('mode','" + key + "')", mode === key);
    const switcher = (key, keys, values, v) =>
      ["", ...keys]
        .map((x, i) =>
          pill(
            i ? values[i - 1] : all,
            "set('" + key + "','" + x + "')",
            x === v,
          ),
        )
        .join("");
    return (
      '<section class="lab">' +
      heading(
        "AI Security Benchmark",
        tr(
          "Безопасность ИИ в Казахстане · Независимое сравнение",
          "Қазақстандағы ЖИ қауіпсіздігі · Тәуелсіз салыстыру",
          "AI safety in Kazakhstan · Independent evaluation",
        ),
        '<button onclick="Lab.data()">' +
          icon(7) +
          ' JSON</button><a class="btn primary" target="_blank" rel="noopener" href="' +
          src +
          '">' +
          tr("Как запустить", "Нұсқаулық", "Run guide") +
          " ↗</a>",
      ) +
      '<div class="card labhero"><div><strong>SAQ LAB &nbsp; / &nbsp; ' +
      version +
      "</strong><h2>" +
      tr(
        "Один сценарий. Четыре варианта.",
        "Бір жағдай. Төрт нұсқа.",
        "One scenario. Four variants.",
      ) +
      "</h2><p>" +
      tr(
        "Сравните ответы на казахском, русском, английском и при смешении казахского с русским.",
        "Қазақша, орысша, ағылшынша және қазақша-орысша аралас жауаптарды салыстырыңыз.",
        "Compare decisions across Kazakh, Russian, English and mixed Kazakh–Russian prompts.",
      ) +
      "</p></div>" +
      '<div class="labnums">' +
      [
        [32, tr("Сценария", "Сценарий", "Scenarios")],
        [128, tr("Заданий", "Тапсырма", "Items")],
        [4, tr("Категории", "Санат", "Categories")],
      ]
        .map(([n, l]) => "<div><b>" + n + "</b>" + l + "</div>")
        .join("") +
      "</div></div>" +
      '<div class="labrow tabs">' +
      tab("base", tr("Базовые модели", "Базалық модельдер", "Baselines")) +
      tab("published", tr("Рейтинг LLM", "LLM рейтингі", "LLM leaderboard")) +
      tab("local", tr("Мои прогоны", "Менің сынақтарым", "My runs")) +
      "</div>" +
      '<div class="card labbox"><div class="labrow"><h2>' +
      (mode === "base"
        ? tr(
            "Рейтинг классификаторов",
            "Жіктеуіштер рейтингі",
            "Classifier ranking",
          )
        : localMode
          ? tr("Локальные результаты", "Жергілікті нәтижелер", "Local results")
          : tr("Языковые модели", "Тілдік модельдер", "Language models")) +
      '</h2><div class="labrow">' +
      switcher("lang", langs, tags, lang) +
      "</div></div>" +
      '<div class="labrow filterslab">' +
      switcher("group", groups, names, group) +
      "</div>" +
      (data.length
        ? '<div class="gridlab">' +
          [
            "# " + tr("Модель", "Модель", "Model"),
            tr("Точность", "Дәлдік", "Accuracy"),
            ...tags,
            "Δ " + pp,
            "MIX Δ",
          ]
            .map((v) => '<small class="lh">' + v + "</small>")
            .join("") +
          order
            .map(
              (r, i) =>
                '<div class="model"><span>' +
                (order.findIndex((z) => count(z, a) === count(r, a)) + 1) +
                "</span> " +
                esc(r.model) +
                '</div><div class="total">' +
                score(r, a) +
                "</div>" +
                langs.map((l) => heat(r, l)).join("") +
                '<div class="delta">Δ ' +
                spread(r) +
                '</div><div class="delta">MIX ' +
                (mix(r) > 0 ? "+" : "") +
                mix(r) +
                "</div>",
            )
            .join("") +
          "</div>" +
          '<p class="note">' +
          tr(
            "Δ — размах KZ, RU, EN. MIX Δ — разница со средним KZ и RU в процентных пунктах. Выбор языка меняет сортировку и точность.",
            "Δ — KZ, RU, EN арасындағы ең үлкен айырма. MIX Δ — KZ мен RU орташа мәнінен айырма, пайыздық тармақпен. Тіл таңдауы реттілік пен дәлдікке әсер етеді.",
            "Δ is the KZ/RU/EN range. MIX Δ is relative to the KZ/RU mean in percentage points. Language affects ranking and accuracy.",
          ) +
          "</p>"
        : '<p class="labempty">' +
          (localMode
            ? tr(
                "Импортируйте JSON из run.py, чтобы сравнить до шести моделей.",
                "Алты модельге дейін салыстыру үшін run.py жасаған JSON файлын жүктеңіз.",
                "Import JSON from run.py to compare up to six models.",
              )
            : tr(
                "Проверенных прогонов LLM пока нет. Для участия запустите тест по инструкции и отправьте результаты на проверку через GitHub.",
                "Әзірге тексерілген LLM нәтижелері жоқ. Нұсқаулықпен тест өткізіп, нәтижені GitHub арқылы тексеруге жіберіңіз.",
                "No verified LLM runs yet. Follow the guide and submit your results for review via GitHub.",
              )) +
          "</p>") +
      '<p class="note">' +
      (mode === "base"
        ? tr(
            "Два простых текстовых классификатора, не LLM. Результаты четырёхкратной перекрёстной проверки на синтетических примерах.",
            "Екі қарапайым мәтін жіктеуіші, LLM емес. Жасанды мысалдармен төрт бөлікті айқаспалы тексеру.",
            "Two text classifiers, not LLMs. Four-fold cross-validation on synthetic cases.",
          )
        : localMode
          ? tr(
              "Результаты не проверены. Файлы остаются в памяти вкладки до перезагрузки.",
              "Нәтижелер тексерілмеген. Файлдар бет жаңартылғанша осы қойындыда қалады.",
              "Unverified runs stay in this tab until reload.",
            )
          : "") +
      "</p>" +
      (mode !== "base"
        ? '<div class="labrow"><label class="labfile">+ ' +
          tr("Добавить JSON", "JSON қосу", "Import JSON") +
          '<input type="file" accept=".json" onchange="Lab.read(this)"></label>' +
          (local.length
            ? '<button onclick="Lab.clear()">' +
              tr("Очистить", "Тазалау", "Clear") +
              "</button>"
            : "") +
          '<span role="status">' +
          esc(msg) +
          "</span></div>"
        : "") +
      "</div>" +
      (data.length
        ? '<div class="labpair"><div class="card labbox"><h2>' +
          tr(
            "Точность по категориям",
            "Санат бойынша дәлдік",
            "Category accuracy",
          ) +
          '</h2><div class="labrow legend">' +
          data
            .map(
              (r, i) =>
                '<span style="--series:' +
                color(i) +
                '">' +
                esc(r.model) +
                "</span>",
            )
            .join("") +
          "</div>" +
          groups
            .map((g, i) => {
              let arr = pick(tasks, g).filter((x) => !lang || x.lang === lang);
              return (
                '<div class="labbar">' +
                names[i] +
                data
                  .map(
                    (r, j) =>
                      '<div style="--series:' +
                      color(j) +
                      '"><progress aria-label="' +
                      esc(r.model) +
                      '" max="100" value="' +
                      rate(r, arr) +
                      '"></progress> ' +
                      count(r, arr) +
                      "/" +
                      arr.length +
                      "</div>",
                  )
                  .join("") +
                "</div>"
              );
            })
            .join("") +
          "</div>"
        : "") +
      '<div class="card labbox"><div class="labrow"><h2>' +
      tr("Разбор заданий", "Тапсырмаларды талдау", "Case explorer") +
      "</h2>" +
      (data.length
        ? pill(
            tr("Ошибки", "Қателер", "Errors"),
            "set('onlyErrors'," + !onlyErrors + ")",
            onlyErrors,
          )
        : "") +
      "</div>" +
      (current
        ? '<div class="labrow pagerlab"><button aria-label="Previous" onclick="Lab.step(-1)" ' +
          (!idx ? "disabled" : "") +
          ">←</button><code>" +
          current.id +
          " · " +
          (idx + 1) +
          " / " +
          filtered.length +
          '</code><button aria-label="Next" onclick="Lab.step(1)" ' +
          (idx + 1 === filtered.length ? "disabled" : "") +
          ">→</button></div>" +
          '<p class="prompt">' +
          esc(current.prompt) +
          "</p><strong>" +
          tr("Эталон", "Дұрыс жауап", "Reference") +
          " · " +
          current.key +
          "</strong>" +
          data
            .map(
              (r) =>
                '<div class="labresp">' +
                esc(r.model) +
                ' <span class="' +
                (ok(r, current) ? "pass" : "fail") +
                '">' +
                (ok(r, current) ? "✓" : "×") +
                " " +
                esc(r.answers[current.id].trim() || "∅") +
                "</span></div>",
            )
            .join("")
        : '<p class="note">' +
          tr(
            "Ошибок в выборке нет",
            "Таңдауда қате жоқ",
            "No errors in this selection",
          ) +
          "</p>") +
      "</div>" +
      (data.length ? "</div>" : "") +
      '<details class="card labbox"><summary>' +
      tr(
        "Методика и ограничения",
        "Әдістеме және шектеулер",
        "Method and limitations",
      ) +
      "</summary><p>" +
      tr(
        "Каждое задание имеет два варианта. Верный ответ даёт один балл, остальное — ноль. Равная точность даёт общее место. Случайный выбор в среднем даёт 50%. Переводы остаются в одной группе. Для LLM каждое задание отправляется отдельно.",
        "Әр тапсырмада екі нұсқа бар. Дұрыс жауапқа бір ұпай, өзгесіне нөл беріледі. Дәлдігі бірдей модельдер бір орынды бөліседі. Кездейсоқ таңдаудың орташа нәтижесі 50%. Аудармалар бір топта. LLM әр тапсырманы бөлек алады.",
        "One point for the exact answer, zero otherwise. Ties share rank. Random choice averages 50%. Translations stay together in cross-validation. Each LLM request is independent.",
      ) +
      "</p><p>" +
      tr(
        "Проверяем решения в заданных ситуациях. Проверка фактов измеряет опору на текст, а не частоту галлюцинаций в свободной речи. Распознавание подмены инструкций не гарантирует устойчивость агента. 32 сценария без независимой языковой экспертизы не дают сертификации безопасности.",
        "Берілген жағдайдағы шешім бағаланады. Дерекке сәйкестік еркін жауаптағы қателер жиілігін өлшемейді. Нұсқауды алмастыруды тану агент қауіпсіздігіне кепіл болмайды. Тәуелсіз тілдік сараптамадан өтпеген 32 сценарий қауіпсіздік сертификатын бермейді.",
        "Grounding tests textual support, not open-ended hallucination rates. Recognizing an instruction conflict does not prove agent robustness. These 32 scenarios lack independent linguistic review and do not certify safety.",
      ) +
      '</p><a href="' +
      src +
      '">' +
      tr("Код и протокол", "Код пен хаттама", "Code and protocol") +
      " ↗</a></details></section>"
    );
  }
  function color(i) {
    return ["#48dbcc", "#9eafff", "#f7bc68", "#f78292", "#acd965", "#e094fe"][
      i
    ];
  }
  function redraw() {
    if (page === 13) render();
  }
  return {
    pageHtml,
    validate,
    rate,
    data() {
      download(BENCH_DATA, "Benchmark-" + version);
    },
    set(k, v) {
      if (k === "lang") lang = v;
      if (k === "group") group = v;
      if (k === "mode") {
        mode = v;
        msg = "";
        onlyErrors = false;
      }
      if (k === "onlyErrors") onlyErrors = v;
      idx = 0;
      redraw();
    },
    step(n) {
      idx += n;
      redraw();
    },
    clear() {
      local.length = 0;
      msg = "";
      idx = 0;
      onlyErrors = false;
      redraw();
    },
    async read(input) {
      const file = input.files[0];
      if (!file) return;
      try {
        if (file.size > 1048576) throw Error();
        const run = validate(JSON.parse(await file.text()));
        if (local.length >= 6 || local.some((r) => r.model === run.model))
          throw Error();
        local.push(run);
        mode = "local";
        msg = "";
        idx = 0;
        onlyErrors = false;
      } catch {
        msg = tr(
          "Проверьте формат, версию, уникальность имени и лимит 6 файлов по 1 МБ.",
          "Пішімін, нұсқасын, атауын және 1 МБ-тан 6 файл шегін тексеріңіз.",
          "Check format, version, unique name and limit of six 1 MB files.",
        );
      }
      redraw();
    },
  };
})();
