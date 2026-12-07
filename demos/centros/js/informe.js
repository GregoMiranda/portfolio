/* =====================================================================================
   Panel de mando de centros · Evaluación de diagnóstico — INFORME COMPLETO (Excel y PDF)
   EV.capturar() repinta cada gráfica en todas sus variantes (las tres competencias, con y sin efecto ISEC,
   todos los factores de contexto y todos los temas), la fotografía en PNG y guarda sus tablas; al acabar
   deja la página como estaba. Con eso:
     EV.excelTodo()  libro de Excel con una hoja por sección: tablas y, debajo, sus gráficas como imágenes
     EV.pdf()        informe en PDF (A4) maquetado con pdfmake 0.2.7 y la tipografía Riojana
   pdfmake y las fuentes se cargan solo la primera vez que se pide un PDF.
   ===================================================================================== */

EV.INFORME = {
  pdfmake: "../plugin_cm/datatables/dt/pdfmake-0.2.7/pdfmake.min.js",
  fuentes: "../plugin_cm/font-family/riojana/ttf/",
  logoBlanco: "../plugin_cm/menu-swipe/image/Blanco_Logo_GobLaRioja.png",
  logoColor: "../plugin_cm/image/La%20Rioja_color.png",
  color: { monte: "#00523e", verde: "#6ab023", pizarra: "#2c3e50", pizarra2: "#36506a", banda: "#a7bccb", texto: "#3d4448", gris: "#6d726b",
           linea: "#e3e6e1", cebra: "#f7f9f4", centro: "#eef5e4", rioja: "#eef1f4", sube: "#2e7d32", baja: "#b23b3b", crema: "#f3f8ec" }
};

/* ---------------- Capa de “preparando” ---------------- */
EV.generando = function (titulo) {
  $("#ev-generando-titulo").text(titulo);
  $("#ev-generando-paso").text("");
  $("#ev-generando-avance").css("width", "0%");
  $("#ev-generando").prop("hidden", false);
};
EV.generandoPaso = function (texto, i, n) {
  $("#ev-generando-paso").text(texto);
  $("#ev-generando-avance").css("width", Math.round(i * 100 / n) + "%");
};
EV.generandoFin = function () { $("#ev-generando").prop("hidden", true); };

/* ---------------- Tablas que no son del componente Tabla ---------------- */
// Resumen (tabla con bandas): se lee de la página tal como está pintada
EV.resumenFoto = function () {
  var $t = $("#t-resumen"), filas = [];
  var cab = $t.find("thead tr:last th").map(function () { return $(this).text(); }).get();
  var num = function (s) { s = String(s).replace(/[▲▼%\s]/g, "").replace(/\./g, "").replace(",", "."); return s === "—" || s === "" ? "" : +s; };
  $t.find("tbody tr").each(function () {
    var $tr = $(this), $c = $tr.children("td");
    if ($tr.hasClass("banda")) { filas.push({ banda: true, t: $c.text() }); return; }
    filas.push({
      clase: $tr.hasClass("es-centro") ? "centro" : $tr.hasClass("es-rioja") ? "rioja" : "",
      celdas: $c.map(function (i) {
        var $x = $(this), t = i === 0 ? $x.clone().children().remove().end().text() : $x.find("b").length ? $x.find("b").text() : $x.clone().children(".barra-pct").remove().end().text();
        return { t: $.trim(t), v: i === 0 ? $.trim(t) : num(t), sube: $x.find(".sube").length > 0, baja: $x.find(".baja").length > 0 };
      }).get()
    });
  });
  return { cab: cab, filas: filas };
};
// Medias con su intervalo de confianza de cada grupo, del centro y de La Rioja
EV.intervalosFoto = function () {
  var cols = [{ t: "Competencia", ancho: 20 }, { t: "Ámbito", ancho: 22 }, { t: "Estudiantes con nota", der: true, ancho: 12 },
              { t: "Media", der: true, dec: true, ancho: 10 }, { t: "Límite inferior (95 %)", der: true, dec: true, ancho: 14 }, { t: "Límite superior (95 %)", der: true, dec: true, ancho: 14 }];
  var txt = [], xl = [], r2 = function (x) { return x == null ? "" : Math.round(x * 100) / 100; };
  $.each(C.competencias, function (i, c) {
    $.each(EV.grupos().concat(["C", "T"]), function (j, k) {
      var s = EV.comp(k, c.k), ok = s.n >= C.minimoIntervalo;
      txt.push([c.t, EV.nombreAmb(k), EV.n(s.n), EV.n(s.m, 1), ok ? EV.n(s.lo, 1) : "—", ok ? EV.n(s.hi, 1) : "—"]);
      xl.push([c.t, EV.nombreAmb(k), s.n, r2(s.m), ok ? r2(s.lo) : "", ok ? r2(s.hi) : ""]);
    });
  });
  return { titulo: "Intervalos de confianza", cols: cols, txt: txt, xl: xl };
};

/* ---------------- Captura de todas las gráficas ---------------- */
EV.capturar = function (titulo) {
  var est = $.extend({}, EV.estado), F = { isec: [], factores: [], temas: [] }, pasos = [];
  var paso = function (t, f) { pasos.push([t, f]); };
  EV.generando(titulo);
  paso("Resumen", function () { F.resumen = EV.resumenFoto(); });
  paso("Comparación", function () { EV.estado.comparacion = "todas"; EV.pintarComparacion(); F.comparacion = EV.img("g-comparacion"); });
  paso("Niveles de competencia", function () { EV.estado.niveles = "todas"; EV.pintarNiveles(); F.niveles = { imgs: EV.imgsDe("g-niveles"), tabla: EV.tablaFoto(EV.tablas["tab-niveles"]) }; });
  paso("Destrezas", function () { EV.estado.destrezas = "ambas"; EV.pintarDestrezas(); F.destrezas = { imgs: EV.imgsDe("g-destrezas"), tabla: EV.tablaFoto(EV.tablas["tab-destrezas"]) }; });
  paso("Intervalos de confianza", function () { EV.estado.intervalos = "todas"; EV.pintarIntervalos(); F.intervalos = { imgs: EV.imgsDe("g-intervalos"), tabla: EV.intervalosFoto() }; });
  $.each(C.competencias, function (i, c) {
    paso("ISEC · " + c.t, function () {
      EV.estado.isecComp = c.k;
      EV.estado.isec = "con"; EV.pintarIsec(); var con = EV.img("g-isec");
      EV.estado.isec = "sin"; EV.pintarIsec(); var sin = EV.img("g-isec");
      F.isec.push({ t: c.t, con: con, sin: sin });
    });
  });
  paso("Matemáticas y lengua", function () {
    EV.estado.matlen = "con"; EV.pintarMatLen(); var con = EV.img("g-matlen");
    EV.estado.matlen = "sin"; EV.pintarMatLen(); F.matlen = { con: con, sin: EV.img("g-matlen") };
  });
  $.each(C.factores, function (i, f) {
    paso("Factor · " + f.t, function () {
      EV.estado.factor = f.k; EV.estado.ambFactor = "C"; EV.pintarContexto();
      F.factores.push({ t: f.t, img: EV.img("g-contexto"), tabla: EV.tablaFoto(EV.tablas["tab-contexto"]) });
    });
  });
  $.each(C.temas, function (i, t) {
    paso("Tema · " + t.t, function () {
      EV.estado.tema = t.k; EV.estado.ambTema = "C"; EV.pintarHabitos();
      F.temas.push({ t: t.t, img: EV.img("g-habitos"), tabla: EV.tablaFoto(EV.tablas["tab-habitos"]),
                     indice: t.indice ? { centro: EV.media("C", t.indice), rioja: EV.media("T", t.indice) } : null });
    });
  });
  F.nota = $("#ev-nota > li").map(function () { return $.trim($(this).clone().children("button").remove().end().text()); }).get();

  return new Promise(function (ok, mal) {
    var i = 0;
    EV.sinAnimacion = true;
    $("#ev").addClass("ev-capturando");
    $.each(EV.charts, function (k, ch) { if (!ch.isDisposed()) ch.resize(); });
    var fin = function (error) {
      // La página vuelve a como estaba
      $("#ev").removeClass("ev-capturando");
      EV.estado = est;
      $("#sel-factor").val(est.factor); $("#sel-factor-buscar").val($("#sel-factor option:selected").text());
      $("#sel-tema").val(est.tema); $("#sel-tema-buscar").val($("#sel-tema option:selected").text());
      try { EV.pintarTodo(); $.each(EV.charts, function (k, ch) { if (!ch.isDisposed()) ch.resize(); }); } catch (e) { if (window.console) console.error(e); }
      EV.sinAnimacion = false;
      if (error) { EV.generandoFin(); mal(error); } else ok(F);
    };
    var siguiente = function () {
      if (i >= pasos.length) { fin(); return; }
      var p = pasos[i++];
      EV.generandoPaso(p[0], i, pasos.length + 2);
      try { p[1](); } catch (e) { fin(e); return; }
      setTimeout(siguiente, 15);   // deja respirar al navegador para que se vea el avance
    };
    setTimeout(siguiente, 60);
  });
};

/* ---------------- Excel completo ---------------- */
EV.excelTodo = function () {
  if (typeof JSZip === "undefined" || !EV.datos) return;
  var $b = $("#ev-excel");
  EV.capturar("Preparando el Excel").then(function (F) {
    EV.generandoPaso("Generando el libro de Excel", 1, 1);
    var libro = EV.nuevoLibro(), anchos10 = [16, 14, 14, 14, 14, 14, 14, 14, 14, 14];
    var hojaImgs = function (nombre, titulo, bloques) {
      var h = libro.hoja(nombre, { anchos: anchos10 }), f = EV.xlCabecera(h, 10, titulo);
      $.each(bloques, function (i, b) { f = EV.xlImagen(h, f, b) + 1; });
      return h;
    };
    var hojaTablaImgs = function (nombre, foto, imgs) {
      var h = libro.hoja(nombre, { anchos: foto.cols.map(function (c) { return c.ancho; }) }), f = EV.xlCabecera(h, foto.cols.length, foto.titulo);
      f = EV.xlTabla(h, f, foto) + 1;
      $.each(imgs, function (i, im) { f = EV.xlImagen(h, f, im) + 1; });
    };
    EV.xlHojaResumen(libro);
    hojaImgs("Comparación", "Puntuación media comparada", [F.comparacion]);
    hojaTablaImgs("Niveles", F.niveles.tabla, F.niveles.imgs);
    hojaTablaImgs("Destrezas", F.destrezas.tabla, F.destrezas.imgs);
    hojaTablaImgs("Intervalos", F.intervalos.tabla, F.intervalos.imgs);
    hojaImgs("ISEC", "Puntuación media e ISEC", $.map(F.isec, function (x) {
      return [$.extend({}, x.con, { t: x.t + " · con efecto ISEC" }), $.extend({}, x.sin, { t: x.t + " · sin efecto ISEC" })];
    }));
    hojaImgs("Matemáticas y lengua", "Matemáticas frente a lengua castellana",
             [$.extend({}, F.matlen.con, { t: "Con efecto ISEC" }), $.extend({}, F.matlen.sin, { t: "Sin efecto ISEC" })]);
    // Factores y temas: una hoja cada uno, con un bloque (título, tabla y gráfica) por factor o tema
    var hojaBloques = function (nombre, titulo, lista) {
      var ancho = [30, 22, 14, 14, 14, 14, 14], h = libro.hoja(nombre, { anchos: ancho }), f = EV.xlCabecera(h, ancho.length, titulo);
      $.each(lista, function (i, b) {
        h.celda(f++, 0, b.t, EV.XL_EST.subtitulo);
        if (b.indice) h.celda(f++, 0, "Índice del tema: centro " + EV.n(b.indice.centro, 2) + " · La Rioja " + EV.n(b.indice.rioja, 2), EV.XL_EST.periodo);
        f = EV.xlTabla(h, f, b.tabla) + 1;
        f = EV.xlImagen(h, f, b.img) + 2;
      });
    };
    hojaBloques("Factores de contexto", "Resultados por factores de contexto (centro y La Rioja)", F.factores);
    hojaBloques("Hábitos y entorno", "Distribución del alumnado: hábitos, actitudes y entorno (centro y La Rioja)", F.temas);
    EV.descargar(libro, "Panel de centro", $b);
    EV.generandoFin();
  }).catch(function (e) {
    if (window.console) console.error(e);
    $("#ev-aviso").text("No ha sido posible generar el Excel.").prop("hidden", false);
  });
};

/* ---------------- PDF ---------------- */
EV.base64 = function (buf) {
  var b = new Uint8Array(buf), s = "", trozo = 0x8000;
  for (var i = 0; i < b.length; i += trozo) s += String.fromCharCode.apply(null, b.subarray(i, i + trozo));
  return btoa(s);
};
EV.binario = function (url) {
  return new Promise(function (ok, mal) {
    var x = new XMLHttpRequest();
    x.open("GET", url, true); x.responseType = "arraybuffer";
    x.onload = function () { if (x.status === 200) ok(x.response); else mal(new Error(url + ": " + x.status)); };
    x.onerror = function () { mal(new Error(url)); };
    x.send();
  });
};
// pdfmake, las fuentes Riojana y los logos, una sola vez
EV.prepararPdf = function () {
  if (EV._pdf) return EV._pdf;
  var I = EV.INFORME, ttf = {
    "Riojana-Regular.ttf": "Riojana/Riojana-Regular.ttf", "Riojana-SemiBold.ttf": "Riojana/Riojana-SemiBold.ttf",
    "Riojana-Italic.ttf": "Riojana/Riojana-Italic.ttf", "Riojana-SemiBoldItalic.ttf": "Riojana/Riojana-SemiBoldItalic.ttf",
    "Riojana-Bold.ttf": "Riojana/Riojana-Bold.ttf", "Riojana-Book.ttf": "Riojana/Riojana-Book.ttf",
    "RiojanaSlab-SemiBold.ttf": "Riojana Slab/RiojanaSlab-SemiBold.ttf", "RiojanaSlab-Bold.ttf": "Riojana Slab/RiojanaSlab-Bold.ttf"
  };
  var cargaScript = window.pdfMake && window.pdfMake.createPdf ? Promise.resolve() :
    new Promise(function (ok, mal) { $.ajax({ url: I.pdfmake, dataType: "script", cache: true }).done(function () { ok(); }).fail(function () { mal(new Error("pdfmake")); }); });
  EV._pdf = cargaScript.then(function () {
    var nombres = Object.keys(ttf);
    return Promise.all($.map(nombres, function (n) { return EV.binario(I.fuentes + encodeURI(ttf[n])); })
                .concat([EV.binario(I.logoBlanco), EV.binario(I.logoColor)])).then(function (bufs) {
      var vfs = {};
      $.each(nombres, function (i, n) { vfs[n] = EV.base64(bufs[i]); });
      return {
        vfs: vfs,
        fuentes: {
          Riojana: { normal: "Riojana-Regular.ttf", bold: "Riojana-SemiBold.ttf", italics: "Riojana-Italic.ttf", bolditalics: "Riojana-SemiBoldItalic.ttf" },
          RiojanaFuerte: { normal: "Riojana-Bold.ttf", bold: "Riojana-Bold.ttf", italics: "Riojana-Bold.ttf", bolditalics: "Riojana-Bold.ttf" },
          RiojanaFina: { normal: "Riojana-Book.ttf", bold: "Riojana-Regular.ttf", italics: "Riojana-Italic.ttf", bolditalics: "Riojana-Italic.ttf" },
          Slab: { normal: "RiojanaSlab-SemiBold.ttf", bold: "RiojanaSlab-Bold.ttf", italics: "RiojanaSlab-SemiBold.ttf", bolditalics: "RiojanaSlab-Bold.ttf" }
        },
        logoBlanco: "data:image/png;base64," + EV.base64(bufs[nombres.length]),
        logoColor: "data:image/png;base64," + EV.base64(bufs[nombres.length + 1])
      };
    });
  });
  EV._pdf.catch(function () { EV._pdf = null; });   // si falla, se reintenta la próxima vez
  return EV._pdf;
};

EV.pdf = function () {
  if (!EV.datos) return;
  EV.generando("Preparando el informe PDF");
  EV.prepararPdf().then(function (R) {
    return EV.capturar("Preparando el informe PDF").then(function (F) {
      EV.generandoPaso("Maquetando el documento", 1, 1);
      var doc = EV.documentoPdf(F, R);
      return new Promise(function (ok) {
        pdfMake.createPdf(doc, null, R.fuentes, R.vfs)
          .download((EV.datos.centro.nombre + " - Informe evaluación de diagnóstico " + EV.datos.nivel + " " + EV.datos.curso.replace("/", "-") + " - " + EV.hoy())
                      .replace(/[\\/:*?"<>|]/g, "") + ".pdf", function () { ok(); });
      });
    });
  }).then(EV.generandoFin).catch(function (e) {
    if (window.console) console.error(e);
    EV.generandoFin();
    $("#ev-aviso").text("No ha sido posible generar el PDF.").prop("hidden", false);
  });
};

// Definición del documento (pdfmake): portada, nota metodológica y una sección por página
EV.documentoPdf = function (F, R) {
  var K = EV.INFORME.color, d = EV.datos, c = d.centro, W = 511, ANCHO_PAG = 595.28, ALTO_MAX = 600;
  var antetitulo = "Evaluación de diagnóstico · " + d.nivel + " · Curso " + d.curso;
  var limpio = function (t) { return String(t == null ? "" : t).replace(/√n/g, "raíz de n").replace(/[▲▼✓]/g, ""); };

  // Piezas
  var nSeccion = 0, indice = [];
  var seccion = function (titulo, intro, saltar) {
    nSeccion++;
    var n = (nSeccion < 10 ? "0" : "") + nSeccion;
    indice.push([n, titulo]);
    return [
      { text: [{ text: n + "   ", font: "Slab", color: K.verde }, { text: titulo }], style: "h1", pageBreak: saltar === false ? undefined : "before" },
      { canvas: [{ type: "line", x1: 0, y1: 1, x2: W, y2: 1, lineWidth: 0.6, lineColor: K.linea }, { type: "rect", x: 0, y: 0, w: 38, h: 2.6, color: K.verde }], margin: [0, 5, 0, 10] },
      intro ? { text: limpio(intro), style: "intro" } : null
    ];
  };
  var subtitulo = function (t, extra) {
    return { table: { widths: [3, "*"], body: [[{ text: "", fillColor: K.verde }, { stack: [{ text: t, style: "h2" }].concat(extra ? [{ text: extra, style: "pie" }] : []) }]] },
             layout: { hLineWidth: function () { return 0; }, vLineWidth: function () { return 0; }, paddingLeft: function (i) { return i === 1 ? 8 : 0; },
                       paddingRight: function () { return 0; }, paddingTop: function () { return 1; }, paddingBottom: function () { return 1; } },
             margin: [0, 10, 0, 6] };
  };
  var imagen = function (im, ancho, margen) {
    if (!im) return null;
    var w = Math.min(ancho || W, W), h = im.h * w / im.w;
    if (h > ALTO_MAX) { w = w * ALTO_MAX / h; }
    return { image: im.url, width: w, alignment: "center", margin: margen || [0, 4, 0, 8] };
  };
  var etiquetaImg = function (t, color) { return { text: t, fontSize: 8, bold: true, color: "#24323d", background: color || K.crema, margin: [0, 4, 0, 0] }; };
  var maquetaTabla = {
    hLineWidth: function (i, node) { return i === 0 ? 0 : i === 1 ? 1 : 0.5; },
    vLineWidth: function () { return 0; },
    hLineColor: function (i) { return i === 1 ? K.monte : K.linea; },
    paddingLeft: function () { return 5; }, paddingRight: function () { return 5; },
    paddingTop: function () { return 3.2; }, paddingBottom: function () { return 3.2; }
  };
  // Anchos: lo que necesita cada columna (la palabra más larga de la cabecera y el texto más largo de sus celdas);
  // si sobra sitio se reparte entre las columnas de texto, y si falta se reduce todo en proporción
  var anchos = function (cabeceras, filas, der, total) {
    var pad = 10, nec = $.map(cabeceras, function (t, j) {
      var palabra = 0, celda = 0;
      $.each(String(t).split(/\s+/), function (k, p) { palabra = Math.max(palabra, p.length); });
      $.each(filas, function (k, f) { celda = Math.max(celda, String(f[j] == null ? "" : f[j]).length); });
      return Math.max(palabra * 4.7, celda * 4.8, 26);
    });
    var suma = nec.reduce(function (a, b) { return a + b; }, 0), libre = total - pad * nec.length;
    if (suma >= libre) return $.map(nec, function (x) { return x * libre / suma; });
    var texto = $.grep(nec, function (x, j) { return !der[j]; }).length || nec.length;
    return $.map(nec, function (x, j) { return x + (der[j] && texto !== nec.length ? 0 : (libre - suma) / texto); });
  };
  // titulo (opcional): va dentro de la propia tabla, en la cabecera que se repite, para que nunca quede solo al pie de una página
  var tabla = function (foto, ancho, titulo) {
    var widths = anchos($.map(foto.cols, function (c) { return c.t.toUpperCase(); }), foto.txt, $.map(foto.cols, function (c) { return c.der; }), ancho || W);
    var cab = $.map(foto.cols, function (col) { return { text: limpio(col.t).toUpperCase(), style: "th", alignment: col.der ? "right" : "left" }; });
    var cuerpo = $.map(foto.txt, function (fila, i) {
      return [$.map(fila, function (v, j) {
        return { text: limpio(v), alignment: foto.cols[j].der ? "right" : "left", fillColor: i % 2 ? K.cebra : null,
                 bold: j === 1 && /^(Centro|La Rioja)$/.test(v), color: v === "Centro" ? K.monte : v === "La Rioja" ? K.pizarra : undefined };
      })];
    });
    if (!titulo) return { table: { headerRows: 1, dontBreakRows: true, widths: widths, body: [cab].concat(cuerpo) }, layout: maquetaTabla, style: "tabla", margin: [0, 4, 0, 10] };
    var tit = [{ text: titulo, style: "h2", colSpan: cab.length, margin: [-5, 6, 0, 4] }];
    for (var k = 1; k < cab.length; k++) tit.push({});
    return { table: { headerRows: 2, dontBreakRows: true, widths: widths, body: [tit, cab].concat(cuerpo) },
             layout: $.extend({}, maquetaTabla, { hLineWidth: function (i) { return i < 2 ? 0 : i === 2 ? 1 : 0.5; }, hLineColor: function (i) { return i === 2 ? K.monte : K.linea; } }),
             style: "tabla", margin: [0, 6, 0, 10] };
  };

  // Tabla del resumen (con bandas, como en la página)
  var tablaResumen = function () {
    var R2 = F.resumen, n = R2.cab.length;
    var sup = [{ text: "", border: [false, false, false, false] }, { text: "" },
               { text: "% QUE HA HECHO LA PRUEBA", colSpan: 3, style: "thSup" }, {}, {},
               { text: "PUNTUACIÓN MEDIA", colSpan: 3, style: "thSup" }, {}, {}, { text: "" }];
    var cortos = ["GRUPO / COLECTIVO", "ESTUDIANTES"].concat($.map(C.competencias, function (k) { return k.corto.toUpperCase(); }),
                  $.map(C.competencias, function (k) { return k.corto.toUpperCase(); }), ["CUESTIONARIOS"]);
    var cab = $.map(R2.cab, function (t, i) { return { text: cortos[i] || limpio(t).toUpperCase(), style: "th", alignment: i === 0 ? "left" : "right" }; });
    var cuerpo = [];
    $.each(R2.filas, function (i, f) {
      if (f.banda) {
        var fila = [{ text: f.t, colSpan: n, alignment: "center", bold: true, color: "#ffffff", fillColor: K.banda, fontSize: 8.5, margin: [0, 1, 0, 1] }];
        for (var k = 1; k < n; k++) fila.push({});
        cuerpo.push(fila); return;
      }
      var fill = f.clase === "centro" ? K.centro : f.clase === "rioja" ? K.rioja : null;
      cuerpo.push($.map(f.celdas, function (x, j) {
        var esMedia = j >= 5 && j <= 7;
        return { text: x.t,
                 alignment: j === 0 ? "left" : "right", fillColor: fill, bold: !!fill || esMedia, font: esMedia ? "Slab" : undefined,
                 color: esMedia && x.sube ? K.sube : esMedia && x.baja ? K.baja : f.clase === "centro" ? K.monte : f.clase === "rioja" ? K.pizarra : undefined };
      }));
    });
    return { table: { headerRows: 2, dontBreakRows: true, widths: [92, 46, 44, 38, 34, 44, 38, 34, 50], body: [sup, cab].concat(cuerpo) },
             layout: $.extend({}, maquetaTabla, { hLineWidth: function (i) { return i < 2 ? 0 : i === 2 ? 1 : 0.5; }, hLineColor: function (i) { return i === 2 ? K.monte : K.linea; } }),
             style: "tabla", fontSize: 7.8, margin: [0, 4, 0, 6] };
  };

  // Cifras de la portada
  var cifra = function (etq, valor, nota, colorNota) {
    return { stack: [{ text: etq.toUpperCase(), style: "cifraEtq" }, { text: valor, style: "cifra" }, { text: nota || " ", fontSize: 7.5, color: colorNota || K.gris }],
             fillColor: "#f6f8f4", margin: [2, 6, 2, 6] };
  };
  var A = EV.amb("C"), T = EV.amb("T");
  var cifras = [cifra("Estudiantes", EV.n(A.n), c.grupos.length + " grupo" + (c.grupos.length === 1 ? "" : "s"))];
  $.each(C.competencias, function (i, k) {
    var s = EV.comp("C", k.k), t = EV.comp("T", k.k), dif = s.m - t.m;
    cifras.push(cifra(k.t, EV.n(s.m, 0), (dif >= 0 ? "+" : "") + EV.n(dif, 1) + " frente a La Rioja", dif >= 0 ? K.sube : K.baja));
  });
  cifras.push(cifra("Cuestionarios", EV.n(A.cues), EV.pct(A.n ? A.cues * 100 / A.n : null, 0) + " del alumnado"));

  // ---------------- Contenido ----------------
  var cont = [];
  // Portada (la banda azul y los logos van en background y en posiciones absolutas)
  cont.push(
    { image: R.logoBlanco, width: 150, absolutePosition: { x: 42, y: 40 } },
    { stack: [
        { text: antetitulo.toUpperCase(), color: "#b8c9d6", fontSize: 8.5, characterSpacing: 1.2, bold: true },
        { text: c.nombre, color: "#ffffff", font: "RiojanaFuerte", fontSize: 27, lineHeight: 1.05, margin: [0, 8, 0, 6] },
        { text: [c.localidad, c.region, c.titularidad, c.bilingue].filter(Boolean).join("  ·  "), color: "#d6e6c2", fontSize: 10.5 }
      ], absolutePosition: { x: 42, y: 150 }, width: W },
    { text: "Informe de resultados del centro", style: "portadaTit", margin: [0, 270, 0, 4] },
    { text: "Resultados de la evaluación de diagnóstico del alumnado de " + d.nivel + " del curso " + d.curso +
            ", comparados con La Rioja y con los centros de su zona, titularidad y modalidad lingüística.", style: "intro" },
    { table: { widths: $.map(cifras, function () { return "*"; }), body: [cifras] },
      layout: { hLineWidth: function () { return 0; }, vLineWidth: function (i, node) { return i === 0 || i === node.table.widths.length ? 0 : 5; },
                vLineColor: function () { return "#ffffff"; }, paddingLeft: function () { return 8; }, paddingRight: function () { return 6; },
                paddingTop: function () { return 4; }, paddingBottom: function () { return 4; } },
      margin: [0, 6, 0, 22] },
    { text: "Contenido", style: "h2", margin: [0, 0, 0, 6] },
    { id: "indice", text: "" }   // se rellena al final, cuando se conocen todas las secciones
  );
  var posIndice = cont.length - 1;

  // Nota metodológica al principio, como en la página, para saber de qué son los datos antes de leerlos
  cont = cont.concat(seccion("Nota metodológica"));
  cont.push({ ul: $.map(F.nota, function (t) { return { text: limpio(t), margin: [0, 0, 0, 4] }; }), style: "nota", markerColor: K.verde });

  cont = cont.concat(seccion("Resumen del centro", "Estudiantes de cada grupo, porcentaje que ha hecho cada prueba y puntuación media, comparados con La Rioja y con los centros de su zona, de su titularidad y de su modalidad lingüística. En los grupos, el total y el sexo del centro, en verde las medias por encima de La Rioja y en rojo las que están por debajo."));
  cont.push(tablaResumen());

  cont = cont.concat(seccion("Puntuación media comparada", "Puntuación media del centro frente a La Rioja, a los centros de su zona, de su titularidad y de su modalidad lingüística."));
  cont.push(imagen(F.comparacion));

  cont = cont.concat(seccion("Distribución por nivel de competencia", "Porcentaje de estudiantes en cada nivel (N1, el más bajo, a N5, el más alto) en La Rioja, en el centro y en cada grupo."));
  $.each(F.niveles.imgs, function (i, im) { cont.push({ stack: [subtitulo(im.t), imagen(im, W, [0, 0, 0, 4])], unbreakable: true }); });
  cont.push(tabla(F.niveles.tabla, W, "Tabla de niveles"));

  // Qué sabe hacer el alumnado en cada nivel (js/niveles.js): una tabla por competencia
  var N = window.EV_NIVELES;
  if (N) {
    cont = cont.concat(seccion("Descripción de los niveles de competencia", N.intro));
    $.each(C.competencias, function (i, comp) {
      var d = N.comps[comp.k];
      if (!d) return;
      var filas = $.map(["N5", "N4", "N3", "N2", "N1"], function (n, j) {
        var l = 4 - j, pila = [];
        $.each(d.niveles[n] || [], function (x, b) {
          if (b[0]) pila.push({ text: b[0], bold: true, color: K.monte, margin: [0, x ? 4 : 0, 0, 1] });
          pila.push({ ul: b[1], markerColor: K.gris });
        });
        return [[{ text: n, bold: true, alignment: "center", fillColor: COL.niveles[l], color: l === 2 ? "#24323d" : "#ffffff", fontSize: 10, margin: [0, 2, 0, 0] }, { stack: pila }]];
      });
      cont.push(subtitulo(d.t));
      cont.push({ table: { widths: [28, "*"], dontBreakRows: true, body: filas },
                  layout: { hLineWidth: function () { return 0.5; }, vLineWidth: function () { return 0; }, hLineColor: function () { return K.linea; },
                            paddingLeft: function (i) { return i ? 8 : 4; }, paddingRight: function () { return 4; }, paddingTop: function () { return 4; }, paddingBottom: function () { return 4; } },
                  style: "tabla", margin: [0, 0, 0, 10] });
    });
  }

  cont = cont.concat(seccion("Destrezas en lengua castellana y lengua inglesa", "Porcentaje medio de preguntas acertadas en comprensión oral (CO), comprensión escrita (CE) y expresión escrita (EE)."));
  $.each(F.destrezas.imgs, function (i, im) { cont.push({ stack: [subtitulo(im.t), imagen(im, W, [0, 0, 0, 4])], unbreakable: true }); });
  cont.push(tabla(F.destrezas.tabla));

  cont = cont.concat(seccion("Puntuación media con intervalo de confianza al 95 %", "Cada punto es la media y la raya, su intervalo de confianza al 95 %. La franja gris es el intervalo de La Rioja y la barra inferior, los niveles de competencia."));
  $.each(F.intervalos.imgs, function (i, im) { cont.push({ stack: [subtitulo(im.t), imagen(im, 470, [0, 0, 0, 2])], unbreakable: true }); });
  cont.push(tabla(F.intervalos.tabla, W, "Medias e intervalos"));

  cont = cont.concat(seccion("Puntuación media e índice socioeconómico y cultural (ISEC)", "Cada punto gris representa un centro educativo y la recta de regresión muestra la relación lineal estimada entre ambas variables. Esta representación permite analizar hasta qué punto las diferencias en el contexto socioeconómico del alumnado están asociadas con diferencias en los resultados académicos de los centros. “Sin efecto ISEC” descuenta lo que se espera de cada centro por su ISEC: muestra cuánto se aleja de lo esperado."));
  $.each(F.isec, function (i, x) {
    if (i > 0) cont.push({ text: "", pageBreak: "before" });
    cont.push(subtitulo(x.t), etiquetaImg("  Con efecto ISEC  "), imagen(x.con, W, [0, 2, 0, 6]), etiquetaImg("  Sin efecto ISEC  "), imagen(x.sin, W, [0, 2, 0, 6]));
  });

  cont = cont.concat(seccion("Matemáticas frente a lengua castellana", "Puntuación media de cada centro en las dos competencias. Las líneas discontinuas son la media de La Rioja y dividen el gráfico en cuatro cuadrantes."));
  cont.push({ columns: [
    { stack: [etiquetaImg("  Con efecto ISEC  "), imagen(F.matlen.con, 250, [0, 4, 0, 0])], width: "*" },
    { stack: [etiquetaImg("  Sin efecto ISEC  "), imagen(F.matlen.sin, 250, [0, 4, 0, 0])], width: "*" }
  ], columnGap: 12 });

  cont = cont.concat(seccion("Resultados por factores de contexto", "Puntuación media con su intervalo de confianza al 95 % según cada factor, en el centro y en La Rioja. Con menos de " + C.minimoMedia + " estudiantes no se da la media."));
  $.each(F.factores, function (i, b) {
    cont.push({ stack: [subtitulo(b.t), imagen(b.img, W, [0, 0, 0, 2]), tabla(b.tabla)], unbreakable: true });
  });

  cont = cont.concat(seccion("Distribución del alumnado: hábitos, actitudes y entorno", "Respuestas al cuestionario de contexto del alumnado del centro, comparadas con La Rioja. Los índices valen 0 de media en La Rioja; los valores positivos están por encima."));
  $.each(F.temas, function (i, b) {
    var extra = b.indice ? "Índice del tema: centro " + EV.n(b.indice.centro, 2) + "  ·  La Rioja " + EV.n(b.indice.rioja, 2) : null;
    cont.push({ stack: [subtitulo(b.t, extra), imagen(b.img, W, [0, 0, 0, 2])], unbreakable: true });
    cont.push(tabla(b.tabla));
  });

  cont.push({ text: "Documento generado el " + new Date().toLocaleString("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) + ".", style: "pie", margin: [0, 10, 0, 0] });

  // Índice de la portada: dos columnas con número y título
  var mitad = Math.ceil(indice.length / 2), colIndice = function (lista) {
    return { stack: $.map(lista, function (x) { return { text: [{ text: x[0] + "   ", font: "Slab", color: K.verde }, { text: x[1], color: K.texto }], fontSize: 9.5, margin: [0, 0, 0, 5] }; }) };
  };
  cont[posIndice] = { columns: [colIndice(indice.slice(0, mitad)), colIndice(indice.slice(mitad))], columnGap: 20 };

  return {
    pageSize: "A4",
    pageMargins: [42, 62, 42, 52],
    info: { title: c.nombre + " · " + antetitulo, author: C.organismo, subject: "Informe de resultados del centro", creator: "Panel de centro · Evaluación de diagnóstico" },
    defaultStyle: { font: "Riojana", fontSize: 9, color: K.texto, lineHeight: 1.15 },
    background: function (pagina) {
      if (pagina === 1) return { canvas: [
        { type: "rect", x: 0, y: 0, w: ANCHO_PAG, h: 300, color: K.pizarra },
        { type: "ellipse", x: ANCHO_PAG - 40, y: 40, r1: 190, r2: 190, color: K.pizarra2 },
        { type: "ellipse", x: ANCHO_PAG - 40, y: 40, r1: 120, r2: 120, color: K.pizarra },
        { type: "rect", x: 0, y: 300, w: ANCHO_PAG, h: 5, color: K.verde },
        { type: "rect", x: 0, y: 300, w: ANCHO_PAG * 0.35, h: 5, color: K.monte }
      ] };
      return { canvas: [{ type: "rect", x: 0, y: 0, w: ANCHO_PAG, h: 3, color: K.verde }] };
    },
    header: function (pagina) {
      if (pagina === 1) return null;
      return { margin: [42, 22, 42, 0], stack: [
        { columns: [{ text: c.nombre, bold: true, color: K.monte, fontSize: 8 }, { text: antetitulo, alignment: "right", color: K.gris, fontSize: 7.5 }] },
        { canvas: [{ type: "line", x1: 0, y1: 5, x2: W, y2: 5, lineWidth: 0.5, lineColor: K.linea }] }
      ] };
    },
    footer: function (pagina, total) {
      if (pagina === 1) return { margin: [42, 18, 42, 0], text: "Datos de la evaluación cargados el " + d.generado + ". " + C.organismo + ".", fontSize: 7.5, color: K.gris };
      return { margin: [42, 18, 42, 0], columns: [
        { image: R.logoColor, fit: [70, 16], width: 70 },
        { text: C.organismo, color: K.gris, fontSize: 7.5, margin: [10, 3, 0, 0] },
        { text: [{ text: String(pagina), font: "Slab", color: K.monte }, { text: "  /  " + total, color: K.gris }], alignment: "right", fontSize: 8, margin: [0, 2, 0, 0] }
      ] };
    },
    styles: {
      h1: { font: "RiojanaFuerte", fontSize: 17, color: K.monte, margin: [0, 0, 0, 0] },
      h2: { bold: true, fontSize: 11, color: K.monte },
      intro: { fontSize: 9.5, color: K.gris, lineHeight: 1.3, margin: [0, 0, 0, 10] },
      th: { bold: true, fontSize: 6.8, color: K.monte, characterSpacing: 0.3 },
      thSup: { bold: true, fontSize: 6.5, color: K.gris, alignment: "center", characterSpacing: 0.3 },
      tabla: { fontSize: 8 },
      cifra: { font: "Slab", fontSize: 21, color: K.monte, margin: [0, 2, 0, 1] },
      cifraEtq: { fontSize: 6.8, bold: true, color: K.gris, characterSpacing: 0.4 },
      portadaTit: { font: "RiojanaFuerte", fontSize: 15, color: K.monte },
      nota: { fontSize: 8.8, color: K.texto, lineHeight: 1.3 },
      pie: { fontSize: 8, color: K.gris, italics: true }
    },
    content: cont.filter(function (x) { return x != null; })
  };
};
