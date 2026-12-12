const pptxgen = require("pptxgenjs");
const path = require("path");

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE";
pres.author = "Черных Илья, Галаганов Руслан";
pres.title =
  "Разработка мобильного приложения для взаимодействия с носимым AR модулем на базе микроконтроллера ESP32";
pres.subject = "MVP: демонстрация ВКР";
pres.company = "ВКР";

const F = "Arial";
const C = {
  bg: "F4F1EA",
  surface: "FFFFFF",
  ink: "14171A",
  muted: "6B7280",
  soft: "9A9385",
  line: "E7E1D5",
  accent: "0F7B5F",
  accentSoft: "DDF0E9",
  blue: "2F6BFF",
  sand: "EAE3D5",
  danger: "C0392B",
  display: "07120E",
  displayText: "9BE8C8",
  warm: "C0663A",
  darkCard: "10201A",
  darkMuted: "A6B3AC",
};

const A = (p) => path.join(__dirname, "assets", p);

function freshShadow() {
  return {
    type: "outer",
    color: "6B6255",
    blur: 10,
    offset: 2,
    angle: 90,
    opacity: 0.13,
  };
}

function rect(slide, x, y, w, h, fill, opts = {}) {
  slide.addShape(pres.ShapeType.roundRect, {
    x, y, w, h,
    rectRadius: opts.radius === undefined ? 0.18 : opts.radius,
    fill: { color: fill, transparency: opts.transparency || 0 },
    line: opts.line
      ? { color: opts.line, width: opts.lineWidth || 1 }
      : { color: fill, transparency: 100 },
    shadow: opts.shadow ? freshShadow() : undefined,
  });
}

function txt(slide, text, x, y, w, h, opts = {}) {
  slide.addText(text, {
    x, y, w, h,
    fontFace: F,
    fontSize: 14,
    color: C.ink,
    margin: 0,
    valign: "top",
    breakLine: false,
    isTextBox: true,
    ...opts,
  });
}

function circle(slide, x, y, d, fill, opts = {}) {
  slide.addShape(pres.ShapeType.ellipse, {
    x, y, w: d, h: d,
    fill: { color: fill, transparency: opts.transparency || 0 },
    line: { color: fill, transparency: 100 },
  });
}

function icon(slide, name, x, y, d, color = "green") {
  slide.addImage({ path: A(`icon-${name}-${color}.png`), x, y, w: d, h: d, altText: `Иконка ${name}` });
}

function footer(slide, num, dark = false) {
  txt(slide, "AR-модуль на ESP32 · MVP", 0.65, 7.1, 5.2, 0.22, {
    fontSize: 8.5,
    color: dark ? "6D7C74" : C.soft,
  });
  txt(slide, String(num), 12.35, 7.1, 0.33, 0.22, {
    fontSize: 8.5,
    color: dark ? "6D7C74" : C.soft,
    align: "right",
  });
}

function header(slide, title, subtitle) {
  txt(slide, title, 0.65, 0.4, 12.0, 0.55, {
    fontSize: 30,
    bold: true,
    color: C.ink,
  });
  if (subtitle) {
    txt(slide, subtitle, 0.65, 0.99, 11.9, 0.42, {
      fontSize: 12.5,
      color: C.muted,
    });
  }
}

// ---------------------------------------------------------------- slide 1
{
  const s = pres.addSlide();
  s.background = { color: C.display };

  circle(s, 9.2, -1.9, 5.2, "0F7B5F", { transparency: 88 });
  circle(s, -1.4, 5.3, 3.6, "0F7B5F", { transparency: 92 });

  rect(s, 0.7, 0.52, 2.1, 0.38, C.accent, { radius: 0.19 });
  txt(s, "ВКР · MVP 2026", 0.7, 0.62, 2.1, 0.2, {
    fontSize: 10,
    bold: true,
    color: "FFFFFF",
    align: "center",
  });

  txt(
    s,
    "Разработка мобильного\nприложения для взаимодействия\nс носимым AR модулем на базе\nмикроконтроллера ESP32",
    0.7, 1.12, 7.25, 2.15,
    { fontSize: 29, bold: true, color: "FFFFFF", lineSpacing: 33 }
  );

  txt(s, "Мобильное приложение + носимый AR-модуль на ESP32-C6", 0.7, 3.3, 7.1, 0.35, {
    fontSize: 14.5,
    color: C.displayText,
  });

  txt(
    s,
    "Цель демонстрации — показать сквозной сценарий: голосовой запрос → маршрут → манёвр на экране очков.",
    0.7, 3.85, 6.85, 0.7,
    { fontSize: 12.5, color: "C9D6CF", lineSpacing: 17 }
  );

  txt(s, "КОМАНДА", 0.7, 4.92, 3.0, 0.2, {
    fontSize: 9,
    bold: true,
    color: "6D7C74",
    charSpacing: 1.2,
  });
  txt(s, "Черных Илья Витальевич\nГалаганов Руслан Викторович", 0.7, 5.2, 5.4, 0.65, {
    fontSize: 13.5,
    color: "FFFFFF",
    lineSpacing: 19,
  });

  txt(s, "Демонстрация MVP · 7–10 минут · декабрь 2026", 0.7, 6.5, 5.0, 0.25, {
    fontSize: 10,
    color: "6D7C74",
  });

  s.addImage({ path: A("phone-nav.png"), x: 8.05, y: 0.58, w: 2.45, h: 5.31, altText: "Экран навигации в приложении" });
  s.addImage({ path: A("oled.png"), x: 10.62, y: 4.66, w: 2.45, h: 1.36, altText: "Экран AR-модуля 72 на 40" });

  txt(s, "ЭКРАН ОЧКОВ · 72×40", 10.64, 4.34, 2.4, 0.2, {
    fontSize: 8,
    bold: true,
    color: C.displayText,
    charSpacing: 1,
  });

  s.addNotes(
    "Добрый день. Тема ВКР — разработка мобильного приложения для взаимодействия с носимым AR модулем на базе микроконтроллера ESP32. " +
    "Цель демонстрации — показать не набор экранов, а один сквозной сценарий: пользователь говорит, куда идти, приложение строит маршрут и выводит следующий манёвр на экран очков. " +
    "Команда: Илья Черных и Руслан Галаганов. На весь доклад 7–10 минут, затем вопросы."
  );
  footer(s, 1, true);
}

// ---------------------------------------------------------------- slide 2
{
  const s = pres.addSlide();
  s.background = { color: C.bg };

  txt(s, "Проблема", 0.65, 0.3, 5.0, 0.72, {
    fontSize: 40,
    bold: true,
    color: C.warm,
  });

  txt(
    s,
    "Интерес есть, но очки с дисплеем в 12–20 раз дороже среднего чека",
    0.65, 1.04, 12.0, 0.42,
    { fontSize: 19.5, bold: true, color: C.ink }
  );

  txt(
    s,
    "Пользователь: пешеход, велосипедист, турист · Задача: видеть манёвр и ответ ассистента, не доставая телефон · Сейчас: телефон в руке, наушники или бумажная карта",
    0.65, 1.55, 12.0, 0.32,
    { fontSize: 9.5, color: C.muted }
  );

  // left chart
  txt(s, "Россияне и носимые гаджеты, %", 0.95, 2.02, 4.9, 0.25, {
    fontSize: 11.5,
    color: C.muted,
  });

  const baseY = 5.0;
  s.addShape(pres.ShapeType.line, {
    x: 0.95, y: baseY, w: 4.95, h: 0,
    line: { color: "D6CEC0", width: 1.2 },
  });

  const bars = [
    { x: 1.28, h: 1.92, v: "58%", l: "Пользуются", fill: "C9C2B5" },
    { x: 2.78, h: 1.03, v: "31%", l: "Хотят\nпопробовать", fill: "DCD5C8" },
    { x: 4.28, h: 2.08, v: "63%", l: "Цена —\nбарьер", fill: C.blue },
  ];
  bars.forEach((b) => {
    s.addShape(pres.ShapeType.rect, {
      x: b.x, y: baseY - b.h, w: 1.03, h: b.h,
      fill: { color: b.fill },
      line: { color: b.fill, transparency: 100 },
    });
    txt(s, b.v, b.x - 0.1, baseY - b.h - 0.42, 1.23, 0.35, {
      fontSize: 22,
      bold: true,
      color: b.fill === C.blue ? C.blue : C.ink,
      align: "center",
    });
    txt(s, b.l, b.x - 0.22, baseY + 0.14, 1.47, 0.55, {
      fontSize: 11,
      color: C.ink,
      align: "center",
      lineSpacing: 13,
    });
  });

  // right price list
  txt(s, "Цена, тыс. ₽", 6.9, 2.02, 3.2, 0.25, {
    fontSize: 11.5,
    color: C.muted,
  });
  txt(s, "медианная з/п 74", 9.25, 2.0, 2.2, 0.22, {
    fontSize: 9,
    color: C.soft,
    align: "right",
  });
  s.addShape(pres.ShapeType.line, {
    x: 11.52, y: 2.34, w: 0, h: 3.72,
    line: { color: "8C8578", width: 1 },
  });

  const rows = [
    { label: "Наш модуль", value: "≤ 3", bar: 0.11, accent: true },
    { label: "Готовы потратить", value: "5–10", bar: 0.34 },
    { label: "Средний чек", value: "7,8", bar: 0.27 },
    { label: "Xiaomi без дисплея", value: "≈ 23", bar: 0.74 },
    { label: "Even G2", value: "84–148", bar: 0.9, far: true },
    { label: "Ray-Ban Display", value: "140–176", bar: 0.9, far: true },
  ];
  rows.forEach((r, i) => {
    const y = 2.5 + i * 0.58;
    txt(s, r.label, 6.9, y, 3.0, 0.34, {
      fontSize: 11.5,
      bold: !!r.accent,
      color: r.accent ? C.accent : C.ink,
      valign: "middle",
    });
    if (r.far) {
      s.addShape(pres.ShapeType.rect, {
        x: 11.62, y: y + 0.05, w: r.bar, h: 0.2,
        fill: { color: "5F5A52" },
        line: { color: "5F5A52", transparency: 100 },
      });
      txt(s, r.value, 12.56, y, 0.72, 0.32, {
        fontSize: 11,
        bold: true,
        color: C.ink,
        valign: "middle",
      });
    } else {
      s.addShape(pres.ShapeType.rect, {
        x: 10.08, y: y + 0.05, w: r.bar, h: 0.2,
        fill: { color: r.accent ? C.accent : "C9C2B5" },
        line: { color: r.accent ? C.accent : "C9C2B5", transparency: 100 },
      });
      txt(s, r.value, 10.08 + r.bar + 0.12, y, 1.1, 0.32, {
        fontSize: 11,
        bold: true,
        color: r.accent ? C.accent : C.ink,
        valign: "middle",
      });
    }
  });

  rect(s, 0.65, 5.98, 12.03, 0.52, C.sand, { radius: 0.12 });
  txt(
    s,
    "Сложность: у очков нет мощного CPU и большого экрана — логика и рендер должны остаться на смартфоне",
    0.85, 6.12, 11.6, 0.25,
    { fontSize: 10.5, color: C.ink }
  );

  txt(
    s,
    "Источники: ВТБ 2025 (n = 1 500); MAR CONSULT 2025 (n = 1 200); М.Видео, I кв. 2026; СберИндекс 2026; цены магазинов РФ",
    0.65, 6.72, 11.4, 0.25,
    { fontSize: 8.5, color: C.soft }
  );

  s.addNotes(
    "Проблема не в отсутствии интереса: 58 процентов уже пользуются носимыми гаджетами, ещё 31 процент хочет попробовать. " +
    "Но 63 процента называют цену барьером: очки с дисплеем стоят 84–176 тысяч рублей — в 12–20 раз дороже среднего чека в 7,8 тысячи. " +
    "Наш модуль укладывается примерно в 3 тысячи. Пользователю нужно видеть следующий манёвр, не доставая телефон. " +
    "Отсюда техническая сложность: очки должны быть тонкими и дешёвыми, поэтому вся логика и рендер остаются на смартфоне."
  );
  footer(s, 2);
}

// ---------------------------------------------------------------- slide 3
{
  const s = pres.addSlide();
  s.background = { color: C.bg };
  header(
    s,
    "Что уже работает в MVP",
    "Шесть функций закрывают главный сценарий: спросить → построить маршрут → увидеть манёвр на очках"
  );

  const cards = [
    { i: "route", t: "Навигация", d: "Маршрут, манёвры и перестройка на 30 м\nOSRM, GPS, лимит 20 км" },
    { i: "mic", t: "Голосовой ассистент", d: "Фраза → действие, уточнения и отмена\nGigaChat function calling" },
    { i: "glasses", t: "Экран очков", d: "72×40, шрифт, иконки, пять страниц\nSSD1306, PackBits" },
    { i: "bluetooth", t: "Связь с модулем", d: "BLE, MTU 247, очередь записи\nFRAME v2, RESULT" },
    { i: "server", t: "Сервер", d: "GigaChat, Nominatim, OSRM, STT\nFastAPI, сессии и actions" },
    { i: "cpu", t: "Эмулятор", d: "Тот же протокол — без железа\nWeb и iPhone" },
  ];
  const xs = [0.65, 4.72, 8.79];
  const ys = [1.58, 3.23];
  cards.forEach((c, i) => {
    const x = xs[i % 3];
    const y = ys[Math.floor(i / 3)];
    rect(s, x, y, 3.63, 1.5, C.surface, { shadow: true });
    circle(s, x + 0.2, y + 0.2, 0.44, C.accentSoft);
    icon(s, c.i, x + 0.29, y + 0.29, 0.26, "green");
    txt(s, c.t, x + 0.78, y + 0.19, 2.68, 0.3, {
      fontSize: 14.5,
      bold: true,
      color: C.ink,
    });
    txt(s, c.d, x + 0.2, y + 0.73, 3.22, 0.62, {
      fontSize: 11.2,
      color: C.muted,
      lineSpacing: 14,
    });
  });

  const bandY = 5.02;
  rect(s, 0.65, bandY, 5.85, 1.55, C.surface, { shadow: true });
  icon(s, "check", 0.88, bandY + 0.22, 0.26, "green");
  txt(s, "Почему этого достаточно", 1.24, bandY + 0.19, 4.9, 0.28, {
    fontSize: 13.5,
    bold: true,
    color: C.ink,
  });
  txt(
    s,
    "Закрыт полный путь: голос → маршрут → кадр на очках.\nВсе ключевые риски проверены автотестами.",
    0.88, bandY + 0.66, 5.25, 0.68,
    { fontSize: 11.2, color: C.muted, lineSpacing: 15 }
  );

  rect(s, 6.83, bandY, 5.85, 1.55, C.accentSoft, { shadow: false });
  icon(s, "sparkles", 7.06, bandY + 0.22, 0.26, "green");
  txt(s, "За границами MVP — к защите ВКР", 7.42, bandY + 0.19, 4.9, 0.28, {
    fontSize: 13.5,
    bold: true,
    color: C.accent,
  });
  txt(
    s,
    "Звук с микрофона очков, голосовой отпечаток,\nзамеры и полировка уведомлений.",
    7.06, bandY + 0.66, 5.25, 0.68,
    { fontSize: 11.2, color: "2E5C4D", lineSpacing: 15 }
  );

  s.addNotes(
    "В MVP шесть функций. Навигация: маршрут, манёвры и автоматическая перестройка при уходе с линии. " +
    "Голосовой ассистент: пользователь говорит фразу, сервер выбирает действие, приложение его выполняет. " +
    "Экран очков: собственный композитор на 72 на 40 точек, шрифт и пять страниц. " +
    "Связь: BLE с MTU 247 и очередью записи. Сервер: GigaChat, Nominatim, OSRM и распознавание речи. " +
    "Эмулятор позволяет проверять протокол без железа. Этого достаточно, потому что закрыт весь путь пользователя. " +
    "За границами MVP остались звук с микрофона очков, голосовой отпечаток и замеры — это следующие шаги."
  );
  footer(s, 3);
}

// ---------------------------------------------------------------- slide 4
{
  const s = pres.addSlide();
  s.background = { color: C.bg };
  header(
    s,
    "Архитектура: тонкие очки, умный сервер",
    "Смартфон — хаб: говорит с сервером по HTTPS и с очками по BLE. На устройстве нет тяжёлой логики"
  );

  const y = 1.72;
  const h = 2.9;
  // server
  rect(s, 0.65, y, 3.5, h, C.surface, { shadow: true });
  circle(s, 0.88, y + 0.22, 0.5, C.accentSoft);
  icon(s, "server", 0.99, y + 0.33, 0.28, "green");
  txt(s, "Сервер", 1.52, y + 0.26, 2.4, 0.32, { fontSize: 16, bold: true });
  txt(s, "FastAPI + GigaChat", 0.9, y + 0.98, 2.9, 0.3, { fontSize: 11.8, bold: true });
  txt(s, "Агент и сессии диалога\nNominatim / OSRM\nSTT (faster-whisper)\nПубличные API, 1 req/s", 0.9, y + 1.34, 3.0, 1.2, {
    fontSize: 11.2, color: C.muted, lineSpacing: 19,
  });

  // phone
  rect(s, 5.0, y - 0.08, 3.45, h + 0.16, C.display, { shadow: true });
  circle(s, 5.23, y + 0.14, 0.5, "1B3A30");
  icon(s, "smartphone", 5.34, y + 0.25, 0.28, "green");
  txt(s, "Смартфон", 5.87, y + 0.18, 2.3, 0.32, { fontSize: 16, bold: true, color: "FFFFFF" });
  txt(s, "Expo / React Native", 5.25, y + 0.9, 2.9, 0.3, { fontSize: 11.8, bold: true, color: C.displayText });
  txt(s, "Карта, GPS и голос\nКадры 72×40\nЛокальные действия\nЭмулятор экрана", 5.25, y + 1.26, 3.0, 1.2, {
    fontSize: 11.2, color: "C9D6CF", lineSpacing: 19,
  });

  // glasses
  rect(s, 9.35, y, 3.35, h, C.surface, { shadow: true });
  circle(s, 9.58, y + 0.22, 0.5, "E9EEF9");
  icon(s, "glasses", 9.69, y + 0.33, 0.28, "ink");
  txt(s, "Очки", 10.22, y + 0.26, 2.1, 0.32, { fontSize: 16, bold: true });
  txt(s, "ESP32-C6 · MicroPython", 9.6, y + 0.98, 2.9, 0.3, { fontSize: 11.8, bold: true });
  txt(s, "OLED 72×40\nКнопка и батарея\nПриём кадров v2\nСобытия и RESULT", 9.6, y + 1.34, 2.85, 1.2, {
    fontSize: 11.2, color: C.muted, lineSpacing: 19,
  });

  // arrows
  const arrow = (x1, x2) => {
    s.addShape(pres.ShapeType.line, {
      x: x1, y: y + 1.55, w: x2 - x1, h: 0,
      line: { color: C.accent, width: 1.6, beginArrowType: "triangle", endArrowType: "triangle" },
    });
  };
  arrow(4.2, 4.93);
  arrow(8.5, 9.28);
  txt(s, "HTTPS", 4.13, y + 1.12, 0.84, 0.2, {
    fontSize: 7.5, color: C.soft, align: "center",
  });
  txt(s, "BLE v2", 8.5, y + 1.12, 0.84, 0.2, {
    fontSize: 7.5, color: C.soft, align: "center",
  });

  // ownership
  const by = 4.98;
  rect(s, 0.65, by, 5.85, 1.55, C.accentSoft, { radius: 0.16 });
  txt(s, "Собственная разработка", 0.88, by + 0.17, 5.2, 0.28, {
    fontSize: 12.5, bold: true, color: C.accent,
  });
  txt(
    s,
    "BLE v2 FRAME · композитор 72×40 · эмулятор\nтрекинг и перестройка · агент и actions · прошивка\nдокументация PROTOCOL.md · 338 автотестов",
    0.88, by + 0.58, 5.3, 0.85,
    { fontSize: 10.8, color: "2E5C4D", lineSpacing: 16 }
  );

  rect(s, 6.83, by, 5.87, 1.55, C.surface, { shadow: true });
  txt(s, "Готовые компоненты", 7.06, by + 0.17, 5.2, 0.28, {
    fontSize: 12.5, bold: true, color: C.ink,
  });
  txt(
    s,
    "Expo / RN · BLE-Plx · карты · FastAPI\nGigaChat · Nominatim / OSRM · MicroPython\nоткрытые API и лицензии",
    7.06, by + 0.58, 5.3, 0.85,
    { fontSize: 10.8, color: C.muted, lineSpacing: 16 }
  );

  s.addNotes(
    "Архитектура из трёх узлов. Сервер — FastAPI: агент GigaChat, сессии, геокодинг Nominatim, маршруты OSRM и распознавание речи. " +
    "Смартфон — центр: карта, GPS, голос, рендер кадров и BLE. Очки — ESP32-C6 с MicroPython, экран 72 на 40, кнопка и батарея. " +
    "Смартфон общается с сервером по HTTPS и JSON, с очками — по BLE v2. " +
    "Собственная разработка: протокол, композитор, эмулятор, трекинг, агент и прошивка. Готовые: Expo, BLE-библиотека, карты, FastAPI, GigaChat, Nominatim, OSRM, MicroPython."
  );
  footer(s, 4);
}

// ---------------------------------------------------------------- slide 5
{
  const s = pres.addSlide();
  s.background = { color: C.bg };
  header(
    s,
    "Два решения, которые удешевляют модуль",
    "Очки остаются тонкими и дешёвыми: сложность уходит в телефон и сервер"
  );

  // left card
  rect(s, 0.65, 1.62, 6.0, 4.78, C.surface, { shadow: true });
  rect(s, 0.9, 1.87, 2.35, 0.32, C.accentSoft, { radius: 0.16 });
  txt(s, "01 · ТОНКИЕ ОЧКИ", 0.9, 1.94, 2.35, 0.18, {
    fontSize: 8.5, bold: true, color: C.accent, align: "center", charSpacing: 0.8,
  });
  txt(s, "Очки только показывают кадр", 0.9, 2.34, 5.5, 0.35, {
    fontSize: 18, bold: true, color: C.ink,
  });

  const stats = [
    { n: "360 Б", l: "полный кадр" },
    { n: "15 Б", l: "чёрный кадр, PackBits" },
    { n: "2", l: "фрагмента при MTU 247" },
  ];
  stats.forEach((st, i) => {
    const x = 0.9 + i * 1.9;
    txt(s, st.n, x, 2.95, 1.72, 0.45, { fontSize: 24, bold: true, color: C.accent });
    txt(s, st.l, x, 3.42, 1.72, 0.5, { fontSize: 9.2, color: C.muted, lineSpacing: 11 });
  });

  txt(
    s,
    "Кадр 72×40 кодируется в FRAME v2: заголовок 4 байта, при необходимости PackBits. Энкодер сам выбирает меньший формат, режет поток по MTU и подтверждает каждый кадр.",
    0.9, 3.98, 5.5, 0.9,
    { fontSize: 11.5, color: C.muted, lineSpacing: 15 }
  );

  txt(s, "FRAME v2 · seq 7", 0.92, 4.88, 3.0, 0.2, {
    fontSize: 8, bold: true, color: C.soft, charSpacing: 0.8,
  });
  rect(s, 0.9, 5.1, 5.5, 0.46, C.display, { radius: 0.1 });
  txt(s, "02 30 00 07   00 00 48 05   01 81 00 81   00 99 00", 1.04, 5.22, 5.2, 0.24, {
    fontFace: "Courier New", fontSize: 8.6, color: C.displayText,
  });

  rect(s, 0.9, 5.72, 5.5, 0.58, C.bg, { radius: 0.12 });
  icon(s, "flask", 1.04, 5.84, 0.25, "green");
  txt(s, "49 тестов протокола · эмулятор на тех же байтах", 1.4, 5.82, 4.8, 0.32, {
    fontSize: 10.2, bold: true, color: C.ink, valign: "middle",
  });

  // right card
  rect(s, 6.95, 1.62, 5.73, 4.78, C.display, { shadow: true });
  rect(s, 7.2, 1.87, 2.7, 0.32, "1B3A30", { radius: 0.16 });
  txt(s, "02 · АГЕНТ НА СЕРВЕРЕ", 7.2, 1.94, 2.7, 0.18, {
    fontSize: 8.5, bold: true, color: C.displayText, align: "center", charSpacing: 0.8,
  });
  txt(s, "Ключи не попадают на устройство", 7.2, 2.34, 5.2, 0.35, {
    fontSize: 18, bold: true, color: "FFFFFF",
  });

  const checks = [
    ["Ключи и сертификаты — на сервере", "на очках нет токенов GigaChat"],
    ["Сессии, уточнения и отмена — на сервере", "«второй», «3», «отмена»"],
    ["На очки уходит только готовый кадр", "4 действия: маршрут, выбор, стоп, статус"],
    ["Модель не занимает RAM очков", "тонкий клиент на ESP32-C6"],
  ];
  checks.forEach((c, i) => {
    const yy = 3.0 + i * 0.72;
    circle(s, 7.25, yy + 0.02, 0.24, C.accent);
    icon(s, "check", 7.31, yy + 0.08, 0.12, "white");
    txt(s, c[0], 7.62, yy - 0.02, 4.8, 0.26, {
      fontSize: 11.5, bold: true, color: "FFFFFF",
    });
    txt(s, c[1], 7.62, yy + 0.24, 4.8, 0.22, {
      fontSize: 9.5, color: C.darkMuted,
    });
  });

  txt(s, "57 pytest · агент и navigation", 7.2, 5.75, 5.2, 0.3, {
    fontSize: 10.5, bold: true, color: C.displayText,
  });

  s.addNotes(
    "Первое решение — тонкие очки. Мы не пытаемся запустить карты и LLM на микроконтроллере. " +
    "Полный кадр — 360 байт, чёрный кадр с PackBits — 15 байт, при MTU 247 он уходит двумя фрагментами. " +
    "FRAME v2 подтверждает каждый кадр, а эмулятор проверяет те же байты без железа. 49 тестов протокола. " +
    "Второе решение — агент на сервере. Ключи GigaChat и сертификаты не хранятся на устройстве. " +
    "Сервер держит сессию, уточняет и отменяет, а на очки уходит только готовый кадр. Это снижает требования к железу и цене."
  );
  footer(s, 5);
}

// ---------------------------------------------------------------- slide 6
{
  const s = pres.addSlide();
  s.background = { color: C.bg };
  header(s, "Вклад участников", "Кто что сделал — и чем это подтверждено: git, тесты, документация");

  const profile = (x, initials, name, role, bullets, result) => {
    rect(s, x, 1.58, 5.85, 3.8, C.surface, { shadow: true });
    circle(s, x + 0.3, 1.86, 0.72, C.accentSoft);
    txt(s, initials, x + 0.3, 2.07, 0.72, 0.3, {
      fontSize: 16, bold: true, color: C.accent, align: "center",
    });
    txt(s, name, x + 1.22, 1.85, 4.3, 0.32, { fontSize: 16.5, bold: true });
    txt(s, role, x + 1.22, 2.22, 4.35, 0.3, { fontSize: 10.5, color: C.accent });
    bullets.forEach((b, i) => {
      circle(s, x + 0.36, 2.82 + i * 0.52, 0.1, C.accent);
      txt(s, b, x + 0.6, 2.72 + i * 0.52, 4.9, 0.42, {
        fontSize: 11.2, color: C.ink, lineSpacing: 14,
      });
    });
    txt(s, result, x + 0.32, 4.82, 5.2, 0.3, {
      fontSize: 10.5, bold: true, color: C.accent,
    });
  };

  profile(
    0.65, "ИЧ", "Черных Илья Витальевич", "Клиент · BLE · сервер · прошивка",
    [
      "Приложение: карта, ассистент, экран очков",
      "Протокол FRAME v2, композитор и эмулятор",
      "Серверный агент и actions, firmware SDK",
      "Документация PROTOCOL.md и тест-харнесс",
    ],
    "Результат: сквозной путь от фразы до кадра"
  );

  profile(
    6.83, "РГ", "Галаганов Руслан Викторович", "Маршрутизация · нагрузочная проверка",
    [
      "OSRM-провайдер в server/navigation/router.py",
      "Нагрузочный стенд: JMeter и 24 маршрута",
      "PR #1: нагрузочный стенд в репозитории",
      "Профили short / medium / long в нагрузке",
    ],
    "Результат: маршруты, проверенные нагрузкой"
  );

  const metrics = [
    ["29", "коммитов в git"],
    ["PR #1", "вклад Руслана"],
    ["242", "Jest, клиент"],
    ["57", "pytest, сервер"],
    ["39", "тестов прошивки"],
  ];
  metrics.forEach((m, i) => {
    const x = 0.65 + i * 2.46;
    rect(s, x, 5.58, 2.34, 0.92, C.sand, { radius: 0.12 });
    txt(s, m[0], x + 0.14, 5.68, 2.06, 0.32, {
      fontSize: 19, bold: true, color: C.ink,
    });
    txt(s, m[1], x + 0.14, 6.04, 2.06, 0.22, {
      fontSize: 9, color: C.muted,
    });
  });

  txt(s, "Артефакты: git, docs/PROTOCOL.md, тесты, эмулятор, макеты экранов", 0.65, 6.66, 11.5, 0.24, {
    fontSize: 9, color: C.soft,
  });

  s.addNotes(
    "Илья отвечал за клиент, BLE-протокол, эмулятор, навигацию, серверный агент и прошивку — 29 коммитов. " +
    "Руслан — за маршрутизацию и нагрузочную проверку: OSRM-провайдер, нагрузочный стенд на JMeter и PR номер один. " +
    "Проверяем не словами: 242 теста клиента, 57 тестов сервера, 39 тестов прошивки, документация протокола и макеты экранов."
  );
  footer(s, 6);
}

// ---------------------------------------------------------------- slide 7
{
  const s = pres.addSlide();
  s.background = { color: C.bg };
  header(
    s,
    "Сквозной сценарий: от фразы до манёвра",
    "Один путь пользователя, который можно повторить на симуляторе и на iPhone"
  );

  const steps = [
    ["Пользователь говорит", "«Отведи меня на Тверскую, 1»"],
    ["Телефон распознаёт речь", "STT → POST /agent"],
    ["Агент выбирает действие", "GigaChat function calling → start_route"],
    ["Строится маршрут", "Nominatim + OSRM: 1,4 км · 18 мин"],
    ["Кадр уходит на очки", "FRAME v2 → OLED: ← 850 м"],
  ];
  steps.forEach((st, i) => {
    const y = 1.55 + i * 0.9;
    rect(s, 0.65, y, 6.4, 0.78, C.surface, { shadow: i === 0 || i === 4 });
    circle(s, 0.82, y + 0.19, 0.4, i === 4 ? C.accent : C.sand);
    txt(s, String(i + 1), 0.82, y + 0.27, 0.4, 0.22, {
      fontSize: 11.5, bold: true, color: i === 4 ? "FFFFFF" : C.ink, align: "center",
    });
    txt(s, st[0], 1.4, y + 0.1, 5.4, 0.25, { fontSize: 12.5, bold: true });
    txt(s, st[1], 1.4, y + 0.4, 5.4, 0.24, { fontSize: 9.8, color: C.muted });
  });

  txt(s, "ПРИЛОЖЕНИЕ · АССИСТЕНТ", 7.3, 1.28, 2.35, 0.2, {
    fontSize: 8, bold: true, color: C.soft, charSpacing: 0.9,
  });
  s.addImage({ path: A("phone-assistant.png"), x: 7.3, y: 1.52, w: 2.3, h: 4.98, altText: "Экран ассистента в приложении" });

  txt(s, "ЧТО ВИДИТ ПОЛЬЗОВАТЕЛЬ", 9.95, 4.24, 3.0, 0.2, {
    fontSize: 8, bold: true, color: C.accent, charSpacing: 0.9,
  });
  s.addImage({ path: A("oled.png"), x: 9.95, y: 4.52, w: 2.95, h: 1.64, altText: "Экран AR-модуля 72 на 40" });

  rect(s, 0.65, 6.12, 6.4, 0.82, C.display, { radius: 0.14 });
  txt(
    s,
    "До: телефон в руке. После: телефон в кармане, манёвр перед глазами.\nПризнак успеха: стрелка и дистанция обновляются на каждом шаге GPS.",
    0.88, 6.22, 5.95, 0.62,
    { fontSize: 10.2, color: "C9D6CF", lineSpacing: 14 }
  );

  s.addNotes(
    "Показываю один сценарий целиком. Исходное состояние — телефон в руке. Пользователь говорит: «Отведи меня на Тверскую, 1». " +
    "Телефон распознаёт речь и отправляет текст на /agent. Агент GigaChat выбирает действие start_route. " +
    "Сервер геокодирует адрес и строит пешеходный маршрут: 1,4 километра, 18 минут. " +
    "Приложение рендерит кадр 72 на 40 и отправляет его по BLE v2. На экране очков — стрелка влево и 850 метров до манёвра. " +
    "Признак успеха: стрелка и дистанция обновляются на каждом шаге GPS, а телефон остаётся в кармане."
  );
  footer(s, 7);
}

// ---------------------------------------------------------------- slide 8
{
  const s = pres.addSlide();
  s.background = { color: C.bg };
  header(
    s,
    "Проверка работоспособности",
    "Три проверки: протокол байт-в-байт, ошибка маршрута и полный пользовательский путь"
  );

  rect(s, 9.9, 0.48, 2.78, 0.52, C.accentSoft, { radius: 0.26 });
  txt(s, "338 тестов · 0 падений", 9.9, 0.62, 2.78, 0.24, {
    fontSize: 10.5, bold: true, color: C.accent, align: "center",
  });

  const cols = [
    ["№", 0.68, 0.38],
    ["ПРОВЕРКА", 1.1, 2.5],
    ["ВХОД И УСЛОВИЯ", 3.7, 3.1],
    ["ОЖИДАНИЕ", 7.0, 3.25],
    ["ФАКТ", 10.4, 2.1],
  ];
  cols.forEach((c) => {
    txt(s, c[0], c[1], 1.54, c[2], 0.22, {
      fontSize: 8, bold: true, color: C.soft, charSpacing: 0.9,
    });
  });

  const rows = [
    {
      n: "1",
      check: "FRAME v2",
      input: "Чёрный кадр, seq 7",
      expected: "02 30 00 07 … · 15 байт",
      actual: "Совпало",
    },
    {
      n: "2",
      check: "Ошибка: длинный маршрут",
      input: "26 км пешком",
      expected: "422 · route_too_long",
      actual: "PASS",
    },
    {
      n: "3",
      check: "Сквозной сценарий",
      input: "Фраза + GPS",
      expected: "start_route + кадр «850 м»",
      actual: "PASS",
    },
  ];
  rows.forEach((r, i) => {
    const y = 1.86 + i * 1.18;
    rect(s, 0.65, y, 12.03, 1.04, C.surface, { shadow: true });
    txt(s, r.n, 0.68, y + 0.34, 0.38, 0.28, {
      fontSize: 14, bold: true, color: C.accent,
    });
    txt(s, r.check, 1.1, y + 0.2, 2.45, 0.55, {
      fontSize: 11.5, bold: true, color: C.ink, valign: "middle",
    });
    txt(s, r.input, 3.7, y + 0.2, 3.05, 0.55, {
      fontSize: 10.8, color: C.muted, valign: "middle",
    });
    txt(s, r.expected, 7.0, y + 0.2, 3.15, 0.55, {
      fontSize: 10.8, color: C.ink, valign: "middle",
    });
    const passColor = i === 0 ? C.blue : C.accent;
    const passFill = i === 0 ? "E4EBFF" : C.accentSoft;
    s.addShape(pres.ShapeType.roundRect, {
      x: 10.35, y: y + 0.3, w: 1.1, h: 0.4,
      rectRadius: 0.2,
      fill: { color: passFill },
      line: { color: passFill, transparency: 100 },
    });
    txt(s, r.actual, 10.35, y + 0.39, 1.1, 0.22, {
      fontSize: 9, bold: true, color: passColor, align: "center",
    });
  });

  rect(s, 0.65, 5.55, 12.03, 0.82, C.sand, { radius: 0.14 });
  icon(s, "shield", 0.9, 5.76, 0.28, "green");
  txt(
    s,
    "Проверено: протокол байт-в-байт, обработка ошибки маршрута и полный путь пользователя.",
    1.32, 5.7, 11.0, 0.25,
    { fontSize: 12.2, bold: true, color: C.ink }
  );
  txt(
    s,
    "338 автотестов: 27 suites / 242 Jest · 57 pytest · 39 firmware. Прогон 12.12.2026.",
    1.32, 6.02, 11.0, 0.22,
    { fontSize: 9.5, color: C.muted }
  );

  s.addNotes(
    "Проверка номер один — протокол. Чёрный кадр с sequence 7 должен дать конкретные 15 байт: 02 30 00 07 и далее. Тест сравнивает байты побайтово, результат совпал. " +
    "Проверка номер два — ошибка. Пешеходный маршрут длиной 26 километров превышает лимит 20 километров, сервер возвращает 422 route_too_long. Это ожидаемое поведение. " +
    "Проверка номер три — сквозной сценарий: фраза и GPS дают start_route и кадр с манёвром 850 метров. " +
    "Итого 338 автотестов: 242 на клиенте, 57 на сервере, 39 на прошивке. Ноль падений."
  );
  footer(s, 8);
}

// ---------------------------------------------------------------- slide 9
{
  const s = pres.addSlide();
  s.background = { color: C.display };

  txt(s, "Выводы и план доработки", 0.65, 0.4, 12.0, 0.55, {
    fontSize: 31, bold: true, color: "FFFFFF",
  });
  txt(s, "MVP закрывает ядро задачи ВКР; дальше — реальное железо и звук с очков", 0.65, 1.0, 11.5, 0.32, {
    fontSize: 12.5, color: "C9D6CF",
  });

  rect(s, 0.65, 1.58, 6.55, 2.28, C.darkCard, { radius: 0.16 });
  txt(s, "ЧТО РЕШАЕТ MVP", 0.9, 1.78, 4.0, 0.22, {
    fontSize: 9, bold: true, color: C.displayText, charSpacing: 1,
  });
  txt(
    s,
    "•  Полный путь: голос → маршрут → кадр на очках\n•  Протокол и прошивка с host-тестами\n•  Серверная логика без ключей на устройстве\n•  338 автотестов и воспроизводимый сценарий",
    0.9, 2.08, 6.0, 1.5,
    { fontSize: 11.5, color: "FFFFFF", lineSpacing: 22 }
  );

  rect(s, 0.65, 4.02, 6.55, 2.2, C.darkCard, { radius: 0.16 });
  txt(s, "ОГРАНИЧЕНИЯ", 0.9, 4.22, 4.0, 0.22, {
    fontSize: 9, bold: true, color: "D9A08A", charSpacing: 1,
  });
  txt(
    s,
    "•  Прошивка проверена на host, не на серийном железе\n•  Android-сборка не запускалась\n•  STT с микрофона телефона, не очков\n•  Нет замеров задержки на реальном BLE",
    0.9, 4.52, 6.0, 1.5,
    { fontSize: 11.5, color: "C9D6CF", lineSpacing: 22 }
  );

  txt(s, "ДАЛЬШЕ ПО ПРИОРИТЕТУ", 7.55, 1.6, 4.6, 0.22, {
    fontSize: 9, bold: true, color: C.displayText, charSpacing: 1,
  });

  const roadmap = [
    ["01", "Реальные очки + Android E2E", "Проверить задержку, автономность и сборку на устройстве"],
    ["02", "Звук с микрофона очков", "ADPCM → STT: убрать телефон из сценария полностью"],
    ["03", "Уведомления и подтверждение", "Голос владельца, замеры и полировка сценариев"],
  ];
  roadmap.forEach((r, i) => {
    const y = 1.98 + i * 1.42;
    rect(s, 7.55, y, 5.1, 1.2, C.darkCard, { radius: 0.14 });
    txt(s, r[0], 7.78, y + 0.18, 0.55, 0.35, {
      fontSize: 18, bold: true, color: C.displayText,
    });
    txt(s, r[1], 8.38, y + 0.15, 4.05, 0.28, {
      fontSize: 12.5, bold: true, color: "FFFFFF",
    });
    txt(s, r[2], 8.38, y + 0.47, 4.0, 0.55, {
      fontSize: 9.5, color: C.darkMuted, lineSpacing: 12,
    });
  });

  txt(
    s,
    "MVP готов к демонстрации: сценарий воспроизводится на симуляторе и на iPhone.",
    0.65, 6.55, 12.0, 0.3,
    { fontSize: 12, bold: true, color: C.displayText }
  );

  s.addNotes(
    "Что решает MVP: полный путь пользователя, собственный протокол с host-тестами и серверная логика без ключей на устройстве. " +
    "Ограничения честные: прошивка проверена на host, а не на серийном железе; Android-сборка ещё не запускалась; речь сейчас с микрофона телефона. " +
    "Дальше по приоритету: первое — реальные очки и Android end-to-end, замеры задержки и автономности. " +
    "Второе — звук с микрофона очков и распознавание на сервере. Третье — уведомления, подтверждение голосом владельца и полировка сценариев. " +
    "Спасибо, готовы к вопросам."
  );
  footer(s, 9, true);
}

pres.writeFile({ fileName: path.join(__dirname, "ar-glasses-mvp.pptx") }).then(() => {
  console.log("written");
});
