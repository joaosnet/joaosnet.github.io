/** Event-only & Visit telemetry collector v3. Keep this script and its Google Sheet private.
 * Run setup() as the sheet owner, then deploy a web app (execute as owner).
 * POST writes events and visits. GET exposes version/health and summary totals.
 * No secrets in browser JavaScript. Public ingress is best-effort, not abuse-proof.
 */
var EVENT_FIELDS = [
  "version",
  "id",
  "name",
  "time",
  "page",
  "section",
  "element",
  "project",
  "lang",
  "modality",
  "outcome",
  "release",
  "audience",
];
// Answer to the entry question. Events from pages cached before this field existed omit it.
var AUDIENCES = ["unknown", "recruiter", "client", "developer", "explorer"];
var EVENT_NAMES = [
  "page_view",
  "click",
  "change",
  "contact_result",
  "copy_result",
];
var VISIT_FIELDS = [
  "Data/Hora",
  "Página",
  "Dispositivo",
  "Sistema Operacional",
  "Navegador",
  "Resolução",
  "Fuso IANA",
  "Cidade/Região",
  "Idioma",
  "UTC Offset",
  "Canal de Tráfego",
  "Domínio Origem",
  "Referrer Completo",
  "UTM Source",
  "UTM Medium",
  "UTM Campaign",
];
var MAX_EVENTS_PER_DAY = 2000;
var MAX_EVENTS_PER_BATCH = 20;
var RETENTION_DAYS = 180;

var DEFAULT_CATALOG = {
  pages: [
    "/",
    "/privacy/",
    "/services/",
    "/projects/aethersense/",
    "/projects/dmovel/",
    "/projects/varedura/",
    "/projects/evolutionary-lab/",
    "/projects/interactive-signals/",
    "/404.html",
    "/en/",
    "/en/privacy/",
    "/en/services/",
    "/en/projects/aethersense/",
    "/en/projects/dmovel/",
    "/en/projects/varedura/",
    "/en/projects/evolutionary-lab/",
    "/en/projects/interactive-signals/",
    "/en/404.html",
    "/es/",
    "/es/privacy/",
    "/es/services/",
    "/es/projects/aethersense/",
    "/es/projects/dmovel/",
    "/es/projects/varedura/",
    "/es/projects/evolutionary-lab/",
    "/es/projects/interactive-signals/",
    "/es/404.html",
  ],
  elements: [
    "back-top",
    "brand",
    "case-back",
    "case-code",
    "case-contact",
    "case-demo",
    "case-history",
    "case-readme",
    "contact-project",
    "contact-reason",
    "contact-schedule",
    "contact-submit",
    "content",
    "cv-download",
    "cv-view",
    "email-copy",
    "email-fallback",
    "email-open",
    "exit-no",
    "exit-partly",
    "exit-yes",
    "explorer-badge",
    "filter-all",
    "filter-backend",
    "filter-data",
    "filter-devices",
    "filter-interfaces",
    "form-field",
    "gate-client",
    "gate-developer",
    "gate-explorer",
    "gate-recruiter",
    "github",
    "header-contact",
    "hero-contact",
    "hero-projects",
    "hero-schedule",
    "hero-scroll",
    "ip-certificate",
    "lab-demo",
    "lab-noise",
    "lab-reset",
    "lab-smoothing",
    "language",
    "language-secondary",
    "language-select",
    "lattes",
    "linkedin",
    "menu",
    "metrics-toggle",
    "nav-about",
    "nav-contact",
    "nav-lab",
    "nav-process",
    "nav-projects",
    "nav-services",
    "page",
    "pricing-cta-fixed",
    "pricing-cta-hourly",
    "pricing-cta-retainer",
    "privacy",
    "process-audit",
    "process-build",
    "process-design",
    "process-spec",
    "project-case",
    "project-title",
    "project-visual",
    "secret-terminal",
    "service-proof-apis",
    "service-proof-automation",
    "service-proof-iot",
    "skill-backend",
    "skill-data",
    "skill-devices",
    "skill-interfaces",
    "skip-link",
    "stack-next",
    "stack-prev",
    "stream-case",
    "stream-tab",
    "theme",
    "theme-palette",
    "unlabelled-control",
    "visitor-badge",
  ],
  projects: [
    "aethersense",
    "dmovel",
    "evolutionary-lab",
    "interactive-signals",
    "cartilha-dash",
    "dmovel-sitec",
    "sigaa-mcp",
    "varedura",
    "klique-api",
    "federated-learning",
  ],
  releases: ["portfolio-excellence-v1", "portfolio-excellence-v2"],
};

function onOpen() {
  if (typeof SpreadsheetApp.getUi === "function") {
    SpreadsheetApp.getUi()
      .createMenu("📊 Telemetria Portfólio")
      .addItem("🔄 Recriar / Atualizar Dashboard", "criarDashboard")
      .addItem("🔄 Atualizar Catálogo Permitido", "atualizarCatalogo")
      .addToUi();
  }
}

function atualizarCatalogo() {
  var properties = PropertiesService.getScriptProperties();
  properties.setProperty("ALLOWED_CATALOG", JSON.stringify(DEFAULT_CATALOG));
  var book = getBook(properties);
  if (book && typeof book.toast === "function") {
    book.toast("Catálogo de telemetria v2 atualizado com sucesso!", "📊 Telemetria", 5);
  }
}

function criarDashboard() {
  var properties = PropertiesService.getScriptProperties();
  var book = getBook(properties);
  if (book) {
    setupDashboard(book);
    if (typeof book.toast === "function") {
      book.toast("Dashboard atualizado com sucesso!", "📊 Telemetria", 5);
    }
  }
}

function sanitizeText(value, maxLen) {
  if (value === null || value === undefined) return "";
  var str = String(value).replace(/[\r\n\t]/g, " ").trim();
  if (maxLen && str.length > maxLen) str = str.slice(0, maxLen);
  if (/^[=+\-@|%]/.test(str)) {
    str = "'" + str;
  }
  return str;
}

function getBook(properties) {
  var sheetId = properties ? properties.getProperty("SHEET_ID") : null;
  if (sheetId) {
    try {
      var book = SpreadsheetApp.openById(sheetId);
      if (book) return book;
    } catch (_) {}
  }
  try {
    if (typeof SpreadsheetApp.getActiveSpreadsheet === "function") {
      var active = SpreadsheetApp.getActiveSpreadsheet();
      if (active) {
        if (properties && !sheetId) {
          try {
            properties.setProperty("SHEET_ID", active.getId());
          } catch (_) {}
        }
        return active;
      }
    }
  } catch (_) {}
  return null;
}

function getCatalog(properties) {
  var raw = properties ? properties.getProperty("ALLOWED_CATALOG") : null;
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch (_) {}
  }
  if (properties && !raw) {
    try {
      properties.setProperty(
        "ALLOWED_CATALOG",
        JSON.stringify(DEFAULT_CATALOG),
      );
    } catch (_) {}
  }
  return DEFAULT_CATALOG;
}

function validateBatch(payload, allowed, now) {
  if (
    !payload ||
    payload.version !== 1 ||
    Object.keys(payload).sort().join(",") !== "events,version" ||
    !Array.isArray(payload.events) ||
    !payload.events.length ||
    payload.events.length > MAX_EVENTS_PER_BATCH
  )
    throw new Error("batch");
  var fullKeys = EVENT_FIELDS.slice().sort().join(",");
  var legacyKeys = EVENT_FIELDS.filter(function (key) {
    return key !== "audience";
  })
    .sort()
    .join(",");
  return payload.events.map(function (e) {
    var keys = e ? Object.keys(e).sort().join(",") : "";
    if (keys !== fullKeys && keys !== legacyKeys) throw new Error("fields");
    if (keys === legacyKeys) e.audience = "unknown";
    if (AUDIENCES.indexOf(e.audience) < 0) throw new Error("enum");
    if (
      e.version !== 1 ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
        e.id,
      )
    )
      throw new Error("id");
    if (
      EVENT_NAMES.indexOf(e.name) < 0 ||
      allowed.pages.indexOf(e.page) < 0 ||
      allowed.elements.indexOf(e.element) < 0 ||
      (e.project !== "" && allowed.projects.indexOf(e.project) < 0) ||
      allowed.releases.indexOf(e.release) < 0
    )
      throw new Error("catalog");
    if (
      [
        "home",
        "projects",
        "lab",
        "about",
        "contact",
        "case",
        "privacy",
        "footer",
        "header",
        "page",
      ].indexOf(e.section) < 0 ||
      ["pt", "en", "es"].indexOf(e.lang) < 0 ||
      ["mouse", "touch", "pen", "keyboard", "system"].indexOf(e.modality) < 0 ||
      ["none", "success", "error", "invalid", "timeout", "limited"].indexOf(
        e.outcome,
      ) < 0
    )
      throw new Error("enum");
    if (
      typeof e.time !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(e.time) ||
      !isFinite(Date.parse(e.time)) ||
      Math.abs(Date.parse(e.time) - now) > 86400000
    )
      throw new Error("time");
    EVENT_FIELDS.forEach(function (key) {
      var value = e[key];
      if (key === "version") return;
      if (
        typeof value !== "string" ||
        value.length > 160 ||
        /^[=+\-@\t\r\n]/.test(value)
      )
        throw new Error("text");
    });
    return EVENT_FIELDS.map(function (key) {
      return e[key];
    });
  });
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function inferCityRegion(tz) {
  if (!tz || tz === "Desconhecido" || /^UTC|^GMT|^Etc\//i.test(tz)) return "Desconhecido";
  var tzMap = {
    "America/Belem": "Belém / PA",
    "America/Santarem": "Santarém / PA",
    "America/Sao_Paulo": "São Paulo / SP",
    "America/Cuiaba": "Cuiabá / MT",
    "America/Manaus": "Manaus / AM",
    "America/Fortaleza": "Fortaleza / CE",
    "America/Recife": "Recife / PE",
    "America/Bahia": "Salvador / BA",
    "America/Porto_Velho": "Porto Velho / RO",
    "America/Boa_Vista": "Boa Vista / RR",
    "America/Rio_Branco": "Rio Branco / AC",
    "America/Campo_Grande": "Campo Grande / MS",
    "America/Maceio": "Maceió / AL",
    "America/Araguaina": "Palmas / TO",
    "America/Noronha": "Fernando de Noronha / PE",
    "America/Eirunepe": "Eirunepé / AM",
    "America/Los_Angeles": "Los Angeles / EUA",
    "America/New_York": "Nova York / EUA",
    "America/Chicago": "Chicago / EUA",
    "America/Denver": "Denver / EUA",
    "America/Phoenix": "Phoenix / EUA",
    "America/Toronto": "Toronto / Canadá",
    "America/Vancouver": "Vancouver / Canadá",
    "America/Mexico_City": "Cidade do México / México",
    "Europe/Berlin": "Berlim / Alemanha",
    "Europe/Oslo": "Oslo / Noruega",
    "Europe/London": "Londres / Reino Unido",
    "Europe/Paris": "Paris / França",
    "Europe/Lisbon": "Lisboa / Portugal",
    "Europe/Madrid": "Madri / Espanha",
    "Europe/Rome": "Roma / Itália",
    "Europe/Amsterdam": "Amsterdã / Holanda",
    "Europe/Dublin": "Dublin / Irlanda",
    "Europe/Zurich": "Zurique / Suíça",
    "America/Lima": "Lima / Peru",
    "America/Bogota": "Bogotá / Colômbia",
    "America/Buenos_Aires": "Buenos Aires / Argentina",
    "America/Argentina/Buenos_Aires": "Buenos Aires / Argentina",
    "America/Santiago": "Santiago / Chile",
    "America/Montevideo": "Montevidéu / Uruguai",
    "Asia/Tokyo": "Tóquio / Japão",
    "Asia/Shanghai": "Xangai / China",
    "Asia/Singapore": "Singapura / SG",
    "Asia/Kolkata": "Nova Delhi / Índia",
    "Asia/Dubai": "Dubai / EAU",
    "Asia/Seoul": "Seul / Coreia do Sul",
    "Australia/Sydney": "Sydney / Austrália",
  };
  if (tzMap[tz]) return tzMap[tz];
  var parts = String(tz).split("/");
  if (parts.length >= 2) {
    var city = parts[parts.length - 1].replace(/_/g, " ");
    var region = parts[0].replace(/_/g, " ");
    return city + " / " + region;
  }
  return tz;
}

function doGet() {
  var totalVisitas = 0;
  var totalEventos = 0;
  try {
    var properties = PropertiesService.getScriptProperties();
    var book = getBook(properties);
    if (book) {
      var visitasSheet = book.getSheetByName("Visitas");
      if (visitasSheet && visitasSheet.getLastRow() > 1) {
        totalVisitas = visitasSheet.getLastRow() - 1;
      }
      var eventsSheet = book.getSheetByName("EventsV1");
      if (eventsSheet && eventsSheet.getLastRow() > 1) {
        totalEventos = eventsSheet.getLastRow() - 1;
      }
    }
  } catch (_) {}

  return jsonResponse({
    status: "online",
    version: 1,
    service: "portfolio-telemetry",
    timestamp: new Date().toISOString(),
    metricas: {
      totalVisitasRegistradas: totalVisitas,
      totalEventosRegistrados: totalEventos,
    },
  });
}

function recordVisit(payload, book, properties) {
  var sheet = book.getSheetByName("Visitas");
  if (!sheet) {
    if (book.insertSheet) {
      sheet = book.insertSheet("Visitas");
      sheet.appendRow(VISIT_FIELDS);
      sheet.setFrozenRows(1);
    } else {
      return false;
    }
  }

  if (typeof sheet.getLastRow === "function" && sheet.getLastRow() >= 100000) {
    return false;
  }

  var channel = payload.channel || payload.canal || "direct";
  var referrer = payload.referrer || payload.origem || "";
  var rawRefCompleto = String(payload.referrerCompleto || referrer || "").trim();
  // Defense in depth: sanitize email tokens if any in referrer to prevent PII leakage
  var safeRefCompleto = rawRefCompleto.replace(/[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/g, "[email]");
  var domain = "";
  if (safeRefCompleto) {
    try {
      var match = safeRefCompleto.match(/^https?:\/\/([^/?#]+)/i);
      if (match) domain = match[1];
    } catch (_) {}
  }

  var tz = payload.timezone || payload.fuso || "";
  var city = payload.cityRegion || payload.cidade || "";
  if (!city || city === "Desconhecido") {
    city = inferCityRegion(tz);
  }

  var row = [
    sanitizeText(payload.timestamp || new Date().toISOString(), 40),
    sanitizeText(payload.path || "/", 100),
    sanitizeText(payload.device || "Desktop", 20),
    sanitizeText(payload.os || payload.sistemaOperacional || "Desconhecido", 40),
    sanitizeText(payload.browser || payload.navegador || "Desconhecido", 40),
    sanitizeText(payload.resolution || payload.resolucao || "Desconhecido", 30),
    sanitizeText(tz || "Desconhecido", 60),
    sanitizeText(city || "Desconhecido", 60),
    sanitizeText(payload.language || payload.idioma || "pt-BR", 20),
    sanitizeText(payload.utcOffset || "UTC", 20),
    sanitizeText(channel, 30),
    sanitizeText(domain || safeRefCompleto, 100),
    sanitizeText(safeRefCompleto, 200),
    sanitizeText(payload.utmSource || payload.utm_source || "", 60),
    sanitizeText(payload.utmMedium || payload.utm_medium || "", 60),
    sanitizeText(payload.utmCampaign || payload.utm_campaign || "", 60),
  ];

  if (sheet.getRange) {
    var numRows = 1;
    if (
      typeof sheet.getMaxRows === "function" &&
      typeof sheet.insertRowsAfter === "function" &&
      sheet.getLastRow() + numRows > sheet.getMaxRows()
    ) {
      sheet.insertRowsAfter(sheet.getMaxRows(), Math.max(numRows + 100, 500));
    }
    var target = sheet.getRange(sheet.getLastRow() + 1, 1, 1, row.length);
    if (target.setNumberFormat) target.setNumberFormat("@");
    if (target.setValues) target.setValues([row]);
    else if (sheet.appendRow) sheet.appendRow(row);
  } else if (sheet.appendRow) {
    sheet.appendRow(row);
  }
  return true;
}

function setupDashboard(book) {
  var dash = book.getSheetByName("Dashboard");
  if (!dash) {
    dash = book.insertSheet ? book.insertSheet("Dashboard", 0) : null;
  }
  if (!dash) return;

  var visitsSheet = book.getSheetByName("Visitas");
  var modernEvents = book.getSheetByName("EventsV1");
  var monthlySheet = book.getSheetByName("MonthlyV1");

  var visitsData = [];
  if (visitsSheet && visitsSheet.getLastRow() > 1) {
    var vCols =
      typeof visitsSheet.getLastColumn === "function"
        ? visitsSheet.getLastColumn()
        : 16;
    visitsData = visitsSheet
      .getRange(2, 1, visitsSheet.getLastRow() - 1, Math.max(16, vCols))
      .getValues();
  }

  var cvDownloads = 0;
  var contatos = 0;
  var linkedinClicks = 0;
  var conquistas = 0;

  if (modernEvents && modernEvents.getLastRow() > 1) {
    var mCols =
      typeof modernEvents.getLastColumn === "function"
        ? modernEvents.getLastColumn()
        : 12;
    var modernData = modernEvents
      .getRange(2, 1, modernEvents.getLastRow() - 1, mCols)
      .getValues();
    modernData.forEach(function (row) {
      var name = String(row[2] || "").toLowerCase();
      var element = String(row[6] || "").toLowerCase();
      var outcome = String(row[10] || "").toLowerCase();
      if (
        element.indexOf("cv-download") !== -1 ||
        element.indexOf("cv-view") !== -1
      )
        cvDownloads++;
      else if (name === "contact_result" && outcome === "success")
        contatos++;
      else if (element.indexOf("linkedin") !== -1) linkedinClicks++;
      else if (element.indexOf("explorer-badge") !== -1) conquistas++;
    });
  }

  if (monthlySheet && monthlySheet.getLastRow() > 1) {
    var monthlyCols =
      typeof monthlySheet.getLastColumn === "function"
        ? monthlySheet.getLastColumn()
        : 9;
    var monthlyData = monthlySheet
      .getRange(2, 1, monthlySheet.getLastRow() - 1, Math.max(9, monthlyCols))
      .getValues();
    monthlyData.forEach(function (row) {
      var evName = String(row[1] || "").toLowerCase();
      var element = String(row[4] || "").toLowerCase();
      var outcome = String(row[7] || "").toLowerCase();
      var count = Number(row[8]) || 0;

      if (
        element.indexOf("cv-download") !== -1 ||
        element.indexOf("cv-view") !== -1
      ) {
        cvDownloads += count;
      } else if (evName === "contact_result" && outcome === "success") {
        contatos += count;
      } else if (element.indexOf("linkedin") !== -1) {
        linkedinClicks += count;
      } else if (element.indexOf("explorer-badge") !== -1) {
        conquistas += count;
      }
    });
  }

  var desktopCount = 0;
  var mobileCount = 0;
  var tabletCount = 0;
  var outrosDevCount = 0;

  var socialCount = 0;
  var devCount = 0;
  var directCount = 0;
  var searchCount = 0;
  var messagingCount = 0;
  var emailCount = 0;
  var outrosCanalCount = 0;

  var chromeCount = 0;
  var safariCount = 0;
  var edgeCount = 0;
  var firefoxCount = 0;
  var outrosNavCount = 0;

  var windowsCount = 0;
  var macCount = 0;
  var linuxCount = 0;
  var androidCount = 0;
  var iosCount = 0;
  var outrosOsCount = 0;

  var cityCounts = {};
  var unmappedCitiesCount = 0;

  visitsData.forEach(function (row) {
    var dev = String(row[2] || "");
    if (dev === "Desktop") desktopCount++;
    else if (dev === "Mobile") mobileCount++;
    else if (dev === "Tablet") tabletCount++;
    else outrosDevCount++;

    var os = String(row[3] || "");
    if (os === "Windows") windowsCount++;
    else if (os === "macOS") macCount++;
    else if (os === "Linux") linuxCount++;
    else if (os === "Android") androidCount++;
    else if (os === "iOS" || os === "iPadOS") iosCount++;
    else outrosOsCount++;

    var nav = String(row[4] || "");
    if (nav === "Chrome") chromeCount++;
    else if (nav === "Safari") safariCount++;
    else if (nav === "Edge") edgeCount++;
    else if (nav === "Firefox") firefoxCount++;
    else outrosNavCount++;

    var city = String(row[7] || "").trim();
    if (city && city !== "Desconhecido") {
      cityCounts[city] = (cityCounts[city] || 0) + 1;
    } else {
      unmappedCitiesCount++;
    }

    var channel = String(row[10] || "").toLowerCase();
    if (channel === "social") socialCount++;
    else if (channel === "dev") devCount++;
    else if (channel === "direct") directCount++;
    else if (channel === "search") searchCount++;
    else if (channel === "messaging") messagingCount++;
    else if (channel === "email") emailCount++;
    else outrosCanalCount++;
  });

  var sortedCities = Object.keys(cityCounts).sort(function (a, b) {
    return cityCounts[b] - cityCounts[a];
  });
  var topCities = sortedCities.slice(0, 5);
  var otherCitiesTotal = unmappedCitiesCount;
  sortedCities.slice(5).forEach(function (c) {
    otherCitiesTotal += cityCounts[c];
  });

  if (typeof dash.clear === "function") dash.clear();
  if (typeof dash.setTabColor === "function") dash.setTabColor("#38bdf8");

  var dataAtualizacao = new Date().toLocaleString("pt-BR", {
    timeZone: "America/Belem",
  });

  var setCell = function (
    rangeStr,
    val,
    bg,
    fg,
    size,
    isBold,
    align,
    doMerge,
  ) {
    if (!dash.getRange) return;
    var r = dash.getRange(rangeStr);
    if (!r) return;
    if (doMerge && typeof r.merge === "function") r.merge();
    if (typeof r.setNumberFormat === "function" && typeof val === "string") {
      r.setNumberFormat("@");
    }
    if (typeof r.setValue === "function") r.setValue(val);
    if (bg && typeof r.setBackground === "function") r.setBackground(bg);
    if (fg && typeof r.setFontColor === "function") r.setFontColor(fg);
    if (size && typeof r.setFontSize === "function") r.setFontSize(size);
    if (isBold && typeof r.setFontWeight === "function") r.setFontWeight("bold");
    if (align && typeof r.setHorizontalAlignment === "function")
      r.setHorizontalAlignment(align);
  };

  setCell(
    "A1:J1",
    "📊 DASHBOARD DE TELEMETRIA & CONVERSÕES — JOÃO SILVA NETO (Atualizado: " +
      dataAtualizacao +
      ")",
    "#0f172a",
    "#38bdf8",
    12,
    true,
    "center",
    true,
  );

  // 5 KPI Cards aligned 2-by-2 with the 5 visual blocks below
  setCell("A3:B3", "👥 Total de Visitas", "#e2e8f0", null, null, true, "center", true);
  setCell("A4:B4", visitsData.length, "#e2e8f0", null, 16, true, "center", true);

  setCell("C3:D3", "📄 Downloads de CV", "#e0f2fe", "#0284c7", null, true, "center", true);
  setCell("C4:D4", cvDownloads, "#e0f2fe", "#0284c7", 16, true, "center", true);

  setCell("E3:F3", "✉️ Contatos Enviados", "#fae8ff", "#a21caf", null, true, "center", true);
  setCell("E4:F4", contatos, "#fae8ff", "#a21caf", 16, true, "center", true);

  setCell("G3:H3", "💼 Cliques LinkedIn", "#fef3c7", "#b45309", null, true, "center", true);
  setCell("G4:H4", linkedinClicks, "#fef3c7", "#b45309", 16, true, "center", true);

  setCell("I3:J3", "🏆 Conquistas Fim Página", "#ffedd5", "#c2410c", null, true, "center", true);
  setCell("I4:J4", conquistas, "#ffedd5", "#c2410c", 16, true, "center", true);

  // Bloco 1: Dispositivos (A6:B10)
  setCell("A6:B6", "📱 Dispositivos", "#1e293b", "#ffffff", null, true, null, true);
  setCell("A7", "Desktop");
  setCell("B7", desktopCount, null, null, null, true, "center");
  setCell("A8", "Mobile");
  setCell("B8", mobileCount, null, null, null, true, "center");
  setCell("A9", "Tablet");
  setCell("B9", tabletCount, null, null, null, true, "center");
  setCell("A10", "Outros / Desconhecido");
  setCell("B10", outrosDevCount, null, null, null, true, "center");

  // Bloco 2: Canais de Tráfego (C6:D12)
  setCell("C6:D6", "🌐 Canais de Tráfego", "#1e293b", "#ffffff", null, true, null, true);
  setCell("C7", "social (LinkedIn/X/Threads)");
  setCell("D7", socialCount, null, null, null, true, "center");
  setCell("C8", "dev (GitHub/Lattes)");
  setCell("D8", devCount, null, null, null, true, "center");
  setCell("C9", "direct (Acesso Direto)");
  setCell("D9", directCount, null, null, null, true, "center");
  setCell("C10", "search (Google/Bing)");
  setCell("D10", searchCount, null, null, null, true, "center");
  setCell("C11", "email / messaging");
  setCell("D11", emailCount + messagingCount, null, null, null, true, "center");
  setCell("C12", "outros (Referral / Outros)");
  setCell("D12", outrosCanalCount, null, null, null, true, "center");

  // Bloco 3: Navegadores (E6:F11)
  setCell("E6:F6", "🧭 Navegadores", "#1e293b", "#ffffff", null, true, null, true);
  setCell("E7", "Chrome");
  setCell("F7", chromeCount, null, null, null, true, "center");
  setCell("E8", "Safari");
  setCell("F8", safariCount, null, null, null, true, "center");
  setCell("E9", "Edge");
  setCell("F9", edgeCount, null, null, null, true, "center");
  setCell("E10", "Firefox");
  setCell("F10", firefoxCount, null, null, null, true, "center");
  setCell("E11", "Opera / Outros");
  setCell("F11", outrosNavCount, null, null, null, true, "center");

  // Bloco 4: Sistemas Operacionais (G6:H12)
  setCell("G6:H6", "💻 Sistemas Operacionais", "#1e293b", "#ffffff", null, true, null, true);
  setCell("G7", "Windows");
  setCell("H7", windowsCount, null, null, null, true, "center");
  setCell("G8", "macOS");
  setCell("H8", macCount, null, null, null, true, "center");
  setCell("G9", "Linux");
  setCell("H9", linuxCount, null, null, null, true, "center");
  setCell("G10", "Android");
  setCell("H10", androidCount, null, null, null, true, "center");
  setCell("G11", "iOS / iPadOS");
  setCell("H11", iosCount, null, null, null, true, "center");
  setCell("G12", "ChromeOS / Outros");
  setCell("H12", outrosOsCount, null, null, null, true, "center");

  // Bloco 5: Top Cidades / Regiões (I6:J12)
  setCell("I6:J6", "📍 Top Cidades / Regiões", "#1e293b", "#ffffff", null, true, null, true);
  for (var ci = 0; ci < 5; ci++) {
    var cRow = 7 + ci;
    var rawCityName = topCities[ci] || "—";
    var safeCityName = String(rawCityName).replace(/^[=+\-@\t\r\n]/g, "");
    var cVal = topCities[ci] ? cityCounts[topCities[ci]] : 0;
    setCell("I" + cRow, safeCityName);
    setCell("J" + cRow, cVal, null, null, null, true, "center");
  }
  setCell("I12", "Demais / Não identificadas");
  setCell("J12", otherCitiesTotal, null, null, null, true, "center");

  var applyBorder = function (rangeStr) {
    if (!dash.getRange) return;
    try {
      var r = dash.getRange(rangeStr);
      if (r && typeof r.setBorder === "function") {
        r.setBorder(
          true,
          true,
          true,
          true,
          true,
          true,
          "#cbd5e1",
          SpreadsheetApp.BorderStyle ? SpreadsheetApp.BorderStyle.SOLID : null,
        );
      }
    } catch (_) {}
  };

  applyBorder("A3:B4");
  applyBorder("C3:D4");
  applyBorder("E3:F4");
  applyBorder("G3:H4");
  applyBorder("I3:J4");

  applyBorder("A6:B10");
  applyBorder("C6:D12");
  applyBorder("E6:F11");
  applyBorder("G6:H12");
  applyBorder("I6:J12");

  if (dash.setColumnWidth) {
    try {
      dash.setColumnWidth(1, 140);
      dash.setColumnWidth(2, 90);
      dash.setColumnWidth(3, 160);
      dash.setColumnWidth(4, 90);
      dash.setColumnWidth(5, 140);
      dash.setColumnWidth(6, 90);
      dash.setColumnWidth(7, 150);
      dash.setColumnWidth(8, 90);
      dash.setColumnWidth(9, 180);
      dash.setColumnWidth(10, 90);
    } catch (_) {}
  }
}

/** Aggregated counts only: no event ids, no timestamps, nothing per visitor.
 * Returns the last `days`, the same span before it for comparison, and clicks per
 * element split by the entry-question answer. */
function buildReport(book, days, now) {
  var span = Math.min(Math.max(Math.floor(Number(days)) || 30, 1), RETENTION_DAYS / 2);
  var cutoff = now - span * 86400000;
  var previousCutoff = cutoff - span * 86400000;
  var sheet = book.getSheetByName("EventsV1") || book.getSheetByName("Eventos");
  var rows =
    sheet && sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, EVENT_FIELDS.length).getValues()
      : [];
  var dimensions = { name: 2, page: 4, section: 5, element: 6, project: 7, lang: 8, outcome: 10, audience: 12 };
  var names = Object.keys(dimensions);
  function emptyPeriod() {
    var period = { events: 0 };
    names.forEach(function (key) {
      period[key] = {};
    });
    return period;
  }
  function cell(row, index) {
    var value = row[index];
    return value === undefined || value === null ? "" : String(value);
  }
  var report = emptyPeriod();
  var previous = emptyPeriod();
  var byAudience = {};
  rows.forEach(function (row) {
    var time = Date.parse(cell(row, 3));
    if (!isFinite(time) || time < previousCutoff) return;
    var period = time >= cutoff ? report : previous;
    var audience = cell(row, 12) || "unknown";
    period.events += 1;
    names.forEach(function (key) {
      var value = key === "audience" ? audience : cell(row, dimensions[key]);
      if (value === "") return;
      period[key][value] = (period[key][value] || 0) + 1;
    });
    if (period === report) {
      var element = cell(row, 6);
      byAudience[audience] = byAudience[audience] || {};
      byAudience[audience][element] = (byAudience[audience][element] || 0) + 1;
    }
  });
  report.days = span;
  report.previous = previous;
  report.audience_elements = byAudience;
  return report;
}

function doPost(e) {
  if (
    !e ||
    !e.postData ||
    typeof e.postData.contents !== "string" ||
    e.postData.contents.length > 20000
  )
    return jsonResponse({ ok: false, status: "error" });

  var payload;
  try {
    payload = JSON.parse(e.postData.contents);
  } catch (_) {
    return jsonResponse({ ok: false, status: "error" });
  }

  var properties = PropertiesService.getScriptProperties();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return jsonResponse({ ok: false, status: "error" });

  try {
    var day = new Date().toISOString().slice(0, 10);
    var count =
      properties.getProperty("QUOTA_DAY") === day
        ? Number(properties.getProperty("QUOTA_COUNT") || 0)
        : 0;

    var book = getBook(properties);
    if (!book) return jsonResponse({ ok: false, status: "error" });

    // Rota 1: Registro de Visita individual ({ type: "visit", ... })
    if (payload && payload.type === "visit") {
      if (count + 1 > MAX_EVENTS_PER_DAY)
        return jsonResponse({ ok: false, status: "quota_exceeded" });
      recordVisit(payload, book, properties);
      properties.setProperties({
        QUOTA_DAY: day,
        QUOTA_COUNT: String(count + 1),
      });
      return jsonResponse({ ok: true, status: "success" });
    }

    // Rota 2: Relatório agregado para o agente de melhoria ({ type: "report", key, days })
    if (payload && payload.type === "report") {
      var reportKey = properties.getProperty("REPORT_KEY");
      if (!reportKey || reportKey.length < 24 || payload.key !== reportKey)
        return jsonResponse({ ok: false, status: "error" });
      return jsonResponse({
        ok: true,
        status: "success",
        report: buildReport(book, payload.days, Date.now()),
      });
    }

    // Rota 3: Lote moderno de eventos ({ version: 1, events: [...] })
    var allowed = getCatalog(properties);
    var rows = validateBatch(payload, allowed, Date.now());

    if (count + rows.length > MAX_EVENTS_PER_DAY)
      return jsonResponse({ ok: false, status: "quota_exceeded" });

    var sheet =
      book.getSheetByName("EventsV1") || book.getSheetByName("Eventos");
    if (!sheet && book.insertSheet) {
      sheet = book.insertSheet("EventsV1");
      sheet.appendRow(EVENT_FIELDS);
      sheet.setFrozenRows(1);
    }
    if (!sheet) return jsonResponse({ ok: false, status: "error" });
    try {
      // Sheets created before the audience column get its header on the first write.
      var lastHeader = sheet.getRange(1, EVENT_FIELDS.length, 1, 1);
      if (sheet.getLastRow() >= 1 && lastHeader.getValues()[0][0] !== "audience")
        lastHeader.setValue("audience");
    } catch (_) {}
    if (sheet.getLastRow() + rows.length > 360001)
      return jsonResponse({ ok: false, status: "error" });

    var cache = CacheService.getScriptCache();
    var seen = {};
    rows = rows.filter(function (row) {
      var id = row[1];
      if (seen[id] || (cache && cache.get(id))) return false;
      seen[id] = true;
      return (
        sheet.getLastRow() < 2 ||
        !sheet
          .getRange(2, 2, sheet.getLastRow() - 1, 1)
          .createTextFinder(id)
          .matchEntireCell(true)
          .findNext()
      );
    });

    if (rows.length) {
      var numRows = rows.length;
      if (
        typeof sheet.getMaxRows === "function" &&
        typeof sheet.insertRowsAfter === "function" &&
        sheet.getLastRow() + numRows > sheet.getMaxRows()
      ) {
        sheet.insertRowsAfter(sheet.getMaxRows(), Math.max(numRows + 100, 500));
      }
      var target = sheet.getRange(
        sheet.getLastRow() + 1,
        1,
        rows.length,
        EVENT_FIELDS.length,
      );
      if (target.setNumberFormat) target.setNumberFormat("@");
      target.setValues(rows);
      if (cache) {
        rows.forEach(function (row) {
          cache.put(row[1], "1", 21600);
        });
      }
      properties.setProperties({
        QUOTA_DAY: day,
        QUOTA_COUNT: String(count + rows.length),
      });
    }

    return jsonResponse({ ok: true, status: "success" });
  } catch (_) {
    return jsonResponse({ ok: false, status: "error" });
  } finally {
    lock.releaseLock();
  }
}

function setup() {
  var properties = PropertiesService.getScriptProperties();
  var book = getBook(properties);
  if (!book) {
    throw new Error(
      "Não foi possível acessar a planilha. Execute o Apps Script diretamente de dentro da planilha (Extensões > Apps Script) ou configure a propriedade SHEET_ID.",
    );
  }

  getCatalog(properties);

  var events = book.getSheetByName("EventsV1") || book.insertSheet("EventsV1");
  if (!events.getLastRow()) events.appendRow(EVENT_FIELDS);
  events.setFrozenRows(1);

  var visitas = book.getSheetByName("Visitas") || book.insertSheet("Visitas");
  if (!visitas.getLastRow()) visitas.appendRow(VISIT_FIELDS);
  visitas.setFrozenRows(1);

  ["MonthlyV1", "Dashboard"].forEach(function (name) {
    if (!book.getSheetByName(name)) book.insertSheet(name);
  });

  setupDashboard(book);

  ScriptApp.getProjectTriggers()
    .filter(function (trigger) {
      return trigger.getHandlerFunction() === "maintain";
    })
    .forEach(function (trigger) {
      ScriptApp.deleteTrigger(trigger);
    });
  ScriptApp.newTrigger("maintain").timeBased().everyDays(1).atHour(3).create();
}

function aggregateRows(rows) {
  var counts = {};
  rows.forEach(function (row) {
    var key = [
      String(row[3]).slice(0, 7),
      row[2],
      row[4],
      row[5],
      row[6],
      row[7],
      row[8],
      row[10],
    ].join("|");
    counts[key] = (counts[key] || 0) + 1;
  });
  return counts;
}

function replaceRows(sheet, rows, width) {
  if (rows.length) {
    var padded = [];
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i] ? rows[i].slice() : [];
      while (row.length < width) row.push("");
      padded.push(row);
    }
    sheet.getRange(1, 1, rows.length, width).setNumberFormat("@").setValues(padded);
  }
  if (sheet.getLastRow() > rows.length) {
    if (typeof sheet.deleteRows === "function") {
      sheet.deleteRows(rows.length + 1, sheet.getLastRow() - rows.length);
    }
  }
}

function maintain() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  try {
    var properties = PropertiesService.getScriptProperties();
    var book = getBook(properties);
    if (!book) return;

    var events = book.getSheetByName("EventsV1") || book.getSheetByName("Eventos");
    if (!events) return;
    // Created on demand: without it, expired events would be deleted with no monthly totals kept.
    var summary =
      book.getSheetByName("MonthlyV1") ||
      (typeof book.insertSheet === "function" ? book.insertSheet("MonthlyV1") : null);

    var rows =
      events.getLastRow() > 1
        ? events
            .getRange(2, 1, events.getLastRow() - 1, EVENT_FIELDS.length)
            .getValues()
        : [];
    var now = new Date();
    var cutoff = now.getTime() - RETENTION_DAYS * 86400000;
    var monthCutoff = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1),
    )
      .toISOString()
      .slice(0, 7);
    var live = [];
    var expired = [];
    rows.forEach(function (row) {
      (Date.parse(String(row[3])) >= cutoff ? live : expired).push(row);
    });

    if (summary) {
      var archived =
        summary.getLastRow() > 1
          ? summary.getRange(2, 1, summary.getLastRow() - 1, 9).getValues()
          : [];
      var watermarkVal = summary.getLastRow()
        ? summary.getRange(1, 10, 1, 1).getValues()[0][0]
        : null;
      var parsedWatermark = watermarkVal ? Date.parse(String(watermarkVal)) : NaN;
      var watermark;
      if (isFinite(parsedWatermark)) {
        watermark = parsedWatermark;
      } else if (archived.length > 0) {
        watermark = cutoff;
      } else {
        watermark = -Infinity;
      }
      var counts = aggregateRows(
        expired.filter(function (row) {
          var t = Date.parse(String(row[3]));
          return isFinite(t) && t > watermark;
        }),
      );
      archived.forEach(function (row) {
        var key = row.slice(0, 8).join("|");
        counts[key] = (counts[key] || 0) + Number(row[8]);
      });
      var monthly = Object.keys(counts)
        .sort()
        .filter(function (key) {
          return key.slice(0, 7) >= monthCutoff;
        })
        .map(function (key) {
          return key.split("|").concat(counts[key]);
        });
      var monthlyHeader = [
        "month",
        "event",
        "page",
        "section",
        "element",
        "project",
        "lang",
        "outcome",
        "count",
        new Date(cutoff).toISOString(),
      ];
      replaceRows(summary, [monthlyHeader].concat(monthly), 10);
    }

    if (expired.length) {
      replaceRows(events, [EVENT_FIELDS].concat(live), EVENT_FIELDS.length);
    }

    var visitas = book.getSheetByName("Visitas");
    if (visitas && visitas.getLastRow() > 1) {
      var vCols = typeof visitas.getLastColumn === "function" ? visitas.getLastColumn() : VISIT_FIELDS.length;
      var vRows = visitas.getRange(2, 1, visitas.getLastRow() - 1, vCols).getValues();
      var liveVisits = [];
      var expiredVisits = [];
      vRows.forEach(function (r) {
        (Date.parse(String(r[0])) >= cutoff ? liveVisits : expiredVisits).push(r);
      });
      if (expiredVisits.length) {
        replaceRows(visitas, [VISIT_FIELDS].concat(liveVisits), vCols);
      }
    }

    setupDashboard(book);
  } finally {
    lock.releaseLock();
  }
}
