/* =====================================================================================
   Panel de mando de centros · Evaluación de diagnóstico — PÁGINA
   Pide a datos.jsp los agregados del centro elegido y pinta cada sección por su id (index.jsp).
   Colores, textos, factores y temas: js/config.js. Tablas: js/tabla.js (de /rsj). Excel: js/excel.js.

   Ámbitos (claves de datos.ambitos): T = La Rioja · C = centro · G:<clase> = grupo · Z, TIT, BIL = zona, titularidad, bilingüismo.
   Por competencia llega [n, suma, suma de cuadrados, N1..N5]; aquí se calculan media, desviación e intervalo al 95 %.

   Secciones:  pintarCabecera · pintarResumen · pintarComparacion · pintarNiveles · pintarDestrezas · pintarIntervalos
               pintarIsec · pintarMatLen · pintarContexto · pintarHabitos.  Excel: excelTodo y excelTabla.
   ===================================================================================== */

var EV = {
  datos: null,
  charts: {},
  tablas: {},
  estado: { comparacion: "todas", niveles: "todas", destrezas: "ambas", intervalos: "todas", isecComp: "CM", isec: "con", matlen: "con",
            factor: "SEXO", ambFactor: "C", tema: "refuerzo", ambTema: "C" }
};
var C = EV_CONFIG, COL = EV_CONFIG.colores;

/* ---------------- Utilidades ---------------- */
EV.n = function (x, dec) {
  if (x == null || isNaN(x)) return "—";
  return Number(x).toLocaleString("es-ES", { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0, useGrouping: true });
};
EV.pct = function (x, dec) { return x == null || isNaN(x) ? "—" : EV.n(x, dec == null ? 1 : dec) + " %"; };
EV.esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
EV.hoy = function () { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };

// Media, desviación típica e intervalo de confianza al 95 % a partir de [n, suma, cuadrados, ...] desde la posición b
EV.stats = function (a, b) {
  b = b || 0;
  if (!a || !a[b]) return { n: 0, m: null, sd: null, ic: null, lo: null, hi: null, niv: [0, 0, 0, 0, 0] };
  var n = a[b], m = a[b + 1] / n, v = n > 1 ? Math.max(0, (a[b + 2] - a[b + 1] * a[b + 1] / n) / (n - 1)) : 0, sd = Math.sqrt(v), ic = n > 1 ? 1.96 * sd / Math.sqrt(n) : null;
  return { n: n, m: m, sd: sd, ic: ic, lo: ic == null ? null : m - ic, hi: ic == null ? null : m + ic, niv: a.length >= b + 8 ? a.slice(b + 3, b + 8) : [0, 0, 0, 0, 0] };
};
EV.amb = function (k) { return EV.datos.ambitos[k]; };
EV.comp = function (k, c) { var a = EV.amb(k); return EV.stats(a && a.comp[c]); };
EV.media = function (k, col) { var a = EV.amb(k), x = a && a.num[col]; return x && x[0] ? x[1] / x[0] : null; };
EV.compDe = function (k) { return $.grep(C.competencias, function (c) { return c.k === k; })[0]; };
EV.grupos = function () { return $.map(EV.datos.centro.grupos, function (g) { return "G:" + g; }); };
EV.nombreAmb = function (k) {
  var c = EV.datos.centro;
  if (k === "T") return "La Rioja";
  if (k === "C") return "Centro";
  if (k === "Z") return c.region || "Su zona";
  if (k === "TIT") return c.titularidad === "Público" ? "Centros públicos" : c.titularidad === "Concertado" ? "Centros concertados" : "Titularidad " + (c.titularidad || "");
  if (k === "BIL") return "Centros " + (c.bilingue === "Bilingüe" ? "bilingües" : "no bilingües");
  return "Grupo " + k.substr(2);
};
EV.colorAmb = function (k, i) {
  if (k === "T") return COL.rioja;
  if (k === "C") return COL.centro;
  if (k === "Z") return COL.zona;
  if (k === "TIT") return COL.titularidad;
  if (k === "BIL") return COL.bilingue;
  return COL.serie[(i || 0) % COL.serie.length];
};
EV.colorGrupo = function (k) { return COL.serie[Math.max(0, EV.grupos().indexOf(k)) % COL.serie.length]; };
EV.etq = function (v, factor) {
  var f = factor && $.grep(C.factores, function (x) { return x.k === factor; })[0];
  if (f && f.etiquetas && f.etiquetas[v] != null) return f.etiquetas[v];
  return C.etiquetas[v] != null ? C.etiquetas[v] : v;
};
// Respuestas de un factor en su orden (las que no estén en la configuración, al final; “sin respuesta” solo si se pide)
EV.valores = function (factor, m, conVacio) {
  var f = $.grep(C.factores, function (x) { return x.k === factor; })[0], orden = (f && f.orden) || [], vals = [];
  $.each(orden, function (i, v) { if (m && m[v]) vals.push(v); });
  $.each(m || {}, function (v) { if (vals.indexOf(v) < 0 && v !== "") vals.push(v); });
  if (conVacio && m && m[""]) vals.push("");
  return vals;
};
EV.nombreFactor = function (k) { var f = $.grep(C.factores, function (x) { return x.k === k; })[0]; return f ? f.t : k; };

/* ---------------- Gráficas ---------------- */
EV.textoBase = { fontFamily: "Riojana, Helvetica Neue, Arial, sans-serif", color: "#3d4448" };
EV.chart = function (id) {
  var el = document.getElementById(id);
  if (!el) return null;
  var ch = echarts.getInstanceByDom(el);
  if (!ch) ch = echarts.init(el, null, { renderer: "canvas" });
  EV.charts[id] = ch;
  return ch;
};
EV.pintar = function (id, op) {
  var ch = EV.chart(id);
  if (!ch) return null;
  ch.setOption($.extend({ textStyle: EV.textoBase, animation: !EV.sinAnimacion, animationDuration: 700, animationEasing: "cubicOut",
                          toolbox: EV.toolbox(id) }, op), true);
  return ch;
};
EV.toolbox = function (id) {
  return { right: 0, top: 0, itemSize: 14, iconStyle: { borderColor: "#6d726b" }, emphasis: { iconStyle: { borderColor: "#00523e" } },
           feature: { saveAsImage: { title: "Descargar imagen", pixelRatio: 2, backgroundColor: "#fff",
                                     name: (EV.datos.centro.nombre + " - " + id.replace(/^g-/, "")).replace(/[\\/:*?"<>|]/g, "") } } };
};
// Varias gráficas en un mismo contenedor (una por competencia): crea un div por cada una con su título de color
EV.multiples = function (cont, claves, alto, titulo, columnas) {
  var $c = $("#" + cont);
  $.each($c.find(".ev-grafico"), function () { var ch = echarts.getInstanceByDom(this); if (ch) ch.dispose(); delete EV.charts[this.id]; });
  $c.empty()[0].style.setProperty("--columnas", String(columnas || claves.length));
  $.each(claves, function (i, k) {
    var t = titulo(k);
    $c.append('<div><span class="ev-grafico-tit" style="background:' + t.color + '">' + EV.esc(t.t) + '</span>' +
              '<div class="ev-grafico" id="' + cont + '-' + k + '" style="height:' + alto + 'px"></div></div>');
  });
  return $.map(claves, function (k) { return cont + "-" + k; });
};
// Competencias que se ven según el botón pulsado ("todas" o una)
EV.compsSel = function (v) { return v === "todas" ? $.map(C.competencias, function (c) { return c.k; }) : [v]; };

// Serie de intervalos (raya con topes) para gráficas con el eje vertical de categorías
EV.serieIntervalo = function (puntos, xi, yi) {
  return {
    type: "custom", xAxisIndex: xi || 0, yAxisIndex: yi || 0, z: 3, silent: true,
    renderItem: function (p, api) {
      var y = api.value(0), a = api.coord([api.value(1), y]), b = api.coord([api.value(2), y]), h = api.size([0, 1])[1] * 0.18, col = api.visual("color");
      var st = { stroke: col, lineWidth: 1.6 };
      return { type: "group", children: [
        { type: "line", shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, style: st },
        { type: "line", shape: { x1: a[0], y1: a[1] - h, x2: a[0], y2: a[1] + h }, style: st },
        { type: "line", shape: { x1: b[0], y1: b[1] - h, x2: b[0], y2: b[1] + h }, style: st }
      ] };
    },
    encode: { x: [1, 2], y: 0 },
    data: $.map(puntos, function (d) { return d.lo == null ? null : { value: [d.y, d.lo, d.hi], itemStyle: { color: d.color } }; })
  };
};

/* ---------------- Carga ---------------- */
EV.cargar = function (centro) {
  $("#ev").addClass("ev-cargando");
  $("#ev-aviso").prop("hidden", true);
  $.ajax({ url: "datos.jsp", data: centro ? { centro: centro } : {}, dataType: "json", cache: false })
    .done(function (d) {
      EV.datos = d;
      // Textos de las preguntas desde D_EVAL_DESCRIPCIONES; si falta alguno, se queda el de config.js
      $.each(C.temas, function (i, t) { $.each(t.items || [], function (j, it) { var x = (d.descripciones || {})[it[0]]; if (x) it[1] = x; }); });
      EV.estado.ambFactor = "C"; EV.estado.ambTema = "C";
      EV.pintarTodo();
    })
    .fail(function (x) {
      $("#ev-aviso").text(x.status === 403 ? "No tiene permiso para ver este centro." : "No ha sido posible cargar los datos en este momento. Inténtelo de nuevo más tarde.").prop("hidden", false);
    })
    .always(function () { $("#ev").removeClass("ev-cargando"); });
};

EV.pintarTodo = function () {
  var pasos = [EV.pintarCabecera, EV.pintarResumen, EV.pintarComparacion, EV.pintarNiveles, EV.pintarDestrezas, EV.pintarIntervalos,
               EV.pintarIsec, EV.pintarMatLen, EV.rellenarAmbitos, EV.pintarContexto, EV.pintarHabitos];
  $.each(pasos, function (i, f) {
    try { f(); } catch (e) { if (window.console) console.error(e); }
  });
  $("#ev-generado").text("Datos cargados el " + EV.datos.generado + ".");
};

/* ---------------- Cabecera y cifras ---------------- */
EV.pintarCabecera = function () {
  var c = EV.datos.centro, T = EV.amb("T"), A = EV.amb("C");
  $("#ev-nombre").text(c.nombre);
  var et = [["fa-location-dot", c.localidad], ["fa-map", c.region], ["fa-building-columns", c.titularidad], ["fa-language", c.bilingue]];
  $("#ev-etiquetas").html($.map(et, function (e) { return e[1] ? '<li><i class="fa-solid ' + e[0] + '"></i>' + EV.esc(e[1]) + '</li>' : null; }).join(""));
  var h = '<div><dt>Estudiantes</dt><dd><b>' + EV.n(A.n) + '</b><span>' + c.grupos.length + ' grupo' + (c.grupos.length === 1 ? '' : 's') + '</span></dd></div>';
  $.each(C.competencias, function (i, k) {
    var s = EV.comp("C", k.k), t = EV.comp("T", k.k), d = s.m - t.m;
    h += '<div><dt>' + k.t + '</dt><dd><b>' + EV.n(s.m, 0) + '</b><span class="' + (d >= 0 ? 'sube' : 'baja') + '">' + (d >= 0 ? '▲ +' : '▼ ') + EV.n(d, 1) +
         '</span> <span>frente a La Rioja (' + EV.n(t.m, 0) + ')</span></dd></div>';
  });
  h += '<div><dt>Cuestionarios de contexto</dt><dd><b>' + EV.n(A.cues) + '</b><span>' + EV.pct(A.n ? A.cues * 100 / A.n : null, 0) + ' del alumnado</span></dd></div>';
  h += '<div><dt>La Rioja</dt><dd><b>' + EV.n(T.n) + '</b><span>estudiantes evaluados</span></dd></div>';
  $("#ev-cifras").html(h);
};

/* ---------------- 1. Resumen (tabla con bandas, como en el documento) ---------------- */
// Las flechas (▲ ▼ frente a La Rioja) solo van en las filas del propio centro: grupos, total y sexo del centro
EV.filaResumen = function (nombre, n, comps, cues, clase, T, sinFlecha) {
  var h = '<tr class="' + (clase || "") + '"><td>' + EV.esc(nombre) + '</td><td>' + EV.n(n) + '</td>';
  $.each(comps, function (i, s) {
    var p = n ? s.n * 100 / n : null;
    h += '<td class="' + (i === 0 ? 'sep' : '') + '">' + EV.pct(p, 1) + '<span class="barra-pct"><i style="width:' + Math.min(100, p || 0) + '%"></i></span></td>';
  });
  $.each(comps, function (i, s) {
    var t = T[i].m, d = s.m - t, flecha = s.m == null || sinFlecha ? "" : '<span class="' + (d >= 0 ? 'sube' : 'baja') + '">' + (d >= 0 ? '▲' : '▼') + '</span>';
    h += '<td class="media' + (i === 0 ? ' sep' : '') + '"><b>' + EV.n(s.m, 0) + '</b>' + flecha + '</td>';
  });
  return h + '<td class="sep">' + (cues == null ? "—" : EV.n(cues)) + '</td></tr>';
};

EV.pintarResumen = function () {
  var c = EV.datos.centro, T = EV.amb("T"), comps = C.competencias;
  var tRioja = $.map(comps, function (k) { return EV.comp("T", k.k); });
  var h = '<thead><tr class="sup"><th></th><th></th><th colspan="3" class="sep">% que ha hecho la prueba</th><th colspan="3" class="sep">Puntuación media</th><th class="sep"></th></tr>' +
          '<tr><th>Grupo / colectivo</th><th>Nº estudiantes</th>';
  $.each(comps, function (i, k) { h += '<th class="' + (i === 0 ? 'sep' : '') + '">' + k.t + '</th>'; });
  $.each(comps, function (i, k) { h += '<th class="' + (i === 0 ? 'sep' : '') + '">' + k.t + '</th>'; });
  h += '<th class="sep">Cuestionarios de contexto</th></tr></thead><tbody>';
  var nComp = comps.length * 8, ncol = 2 + comps.length * 2 + 1, banda = function (t) { return '<tr class="banda"><td colspan="' + ncol + '">' + EV.esc(t) + '</td></tr>'; };

  h += banda("Grupos del centro");
  $.each(EV.grupos(), function (i, g) {
    var a = EV.amb(g);
    h += EV.filaResumen(g.substr(2), a.n, $.map(comps, function (k) { return EV.comp(g, k.k); }), a.cues, "", tRioja);
  });
  h += EV.filaResumen("Total del centro", EV.amb("C").n, $.map(comps, function (k) { return EV.comp("C", k.k); }), EV.amb("C").cues, "es-centro", tRioja);
  h += banda("La Rioja");
  h += EV.filaResumen("Total de La Rioja", T.n, tRioja, T.cues, "es-rioja", tRioja, true);

  // Sexo (respuesta del cuestionario de contexto): centro y La Rioja. Con menos de C.minimoMedia estudiantes no se da la media.
  var fSexo = $.grep(C.factores, function (f) { return f.k === "SEXO"; })[0], nombresSexo = { "Mujer": "Mujeres", "Hombre": "Hombres" };
  var filasSexo = "";
  $.each([["C", "del centro", "", false], ["T", "de La Rioja", "", true]], function (i, amb) {
    var m = (EV.amb(amb[0]).fac || {}).SEXO || {};
    var vals = fSexo.orden.filter(function (v) { return m[v]; }).concat(Object.keys(m).filter(function (v) { return v !== "" && fSexo.orden.indexOf(v) < 0; }));
    $.each(vals, function (j, v) {
      var a = m[v], st = $.map(comps, function (k, x) { var s = EV.stats(a, 1 + x * 8); if (s.n < C.minimoMedia) s.m = null; return s; });
      filasSexo += EV.filaResumen((nombresSexo[v] || v) + " " + amb[1], a[0], st, a[1 + nComp], amb[2], tRioja, amb[3]);
    });
  });
  if (filasSexo) h += banda("Sexo") + filasSexo;

  // Colectivos de centros: solo el del propio centro (su zona, su titularidad, su modalidad), como en “Puntuación media comparada”.
  // No se enseñan los resultados de los colectivos a los que no pertenece. Sin flechas: se comparan a ojo con el total del centro.
  var colectivos = [["REGION", "Zona geográfica", c.region], ["TITULARIDAD", "Titularidad del centro", c.titularidad], ["BILINGUE_SN", "Bilingüismo", c.bilingue]];
  $.each(colectivos, function (i, col) {
    var a = col[2] && (T.fac[col[0]] || {})[col[2]];
    if (!a) return;
    h += banda(col[1]);
    h += EV.filaResumen(col[2], a[0], $.map(comps, function (k, x) { return EV.stats(a, 1 + x * 8); }), a[1 + nComp], "", tRioja, true);
  });
  $("#t-resumen").html(h + '</tbody>');
};

/* ---------------- 2. Comparación (barras agrupadas) ---------------- */
EV.pintarComparacion = function () {
  var sel = EV.estado.comparacion, refs = sel === "todas" ? ["T", "Z", "TIT", "BIL"] : [sel], ambs = ["C"].concat(refs);
  var vals = [];
  var series = $.map(ambs, function (k) {
    var data = $.map(C.competencias, function (c) { var s = EV.comp(k, c.k); vals.push(s.m); return Math.round(s.m * 10) / 10; });
    return { name: EV.nombreAmb(k) === "Centro" ? "Su centro" : EV.nombreAmb(k), type: "bar", data: data, barGap: "8%", barMaxWidth: 56,
             itemStyle: { color: EV.colorAmb(k), borderRadius: [3, 3, 0, 0] },
             label: { show: true, position: ambs.length > 3 ? "top" : "insideTop", distance: 4, color: ambs.length > 3 ? "#3d4448" : "#fff", fontSize: 11,
                      formatter: function (p) { return EV.n(p.value, 1); } } };
  });
  var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
  EV.pintar("g-comparacion", {
    legend: { top: 0, left: "center", itemWidth: 12, itemHeight: 12, icon: "roundRect" },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: function (v) { return EV.n(v, 1); } },
    grid: { left: 44, right: 16, top: 48, bottom: 30 },
    xAxis: { type: "category", data: $.map(C.competencias, function (c) { return c.t; }), axisTick: { show: false }, axisLabel: { fontSize: 13, fontWeight: 600 } },
    yAxis: { type: "value", min: Math.floor((lo - 50) / 20) * 20, max: Math.ceil((hi + 20) / 20) * 20, splitLine: { lineStyle: { color: "#eceeec" } } },
    series: series
  });
};

/* ---------------- 3. Niveles de competencia (barras 100 % apiladas) ---------------- */
EV.pintarNiveles = function () {
  var comps = EV.compsSel(EV.estado.niveles), ambs = ["T", "C"].concat(EV.grupos());
  var alto = Math.max(230, ambs.length * 44 + 70);
  var ids = EV.multiples("g-niveles", comps, alto, function (k) { var c = EV.compDe(k); return { t: c.t, color: c.color }; }, 1);
  var nombres = $.map(ambs, function (k) { return k === "C" ? "Centro" : EV.nombreAmb(k).replace(/^Grupo /, ""); });
  $.each(comps, function (i, ck) {
    var st = $.map(ambs, function (k) { return [EV.comp(k, ck).niv]; });
    var series = $.map([0, 1, 2, 3, 4], function (l) {
      return { name: "N" + (l + 1), type: "bar", stack: "n", barWidth: "62%", itemStyle: { color: COL.niveles[l] },
               label: { show: true, color: l === 2 ? "#24323d" : "#fff", fontSize: 11, formatter: function (p) { return p.value >= 5 ? EV.n(p.value, 1) + " %" : ""; } },
               data: $.map(st, function (niv) { var t = niv.reduce(function (a, b) { return a + b; }, 0); return t ? Math.round(niv[l] * 1000 / t) / 10 : 0; }) };
    });
    EV.pintar(ids[i], {
      legend: { top: 0, left: 0, itemWidth: 12, itemHeight: 12, icon: "roundRect" },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: function (v) { return EV.n(v, 1) + " %"; } },
      grid: { left: 70, right: 26, top: 34, bottom: 24 },
      xAxis: { type: "value", max: 100, axisLabel: { formatter: "{value} %" }, splitLine: { lineStyle: { color: "#eceeec" } } },
      yAxis: { type: "category", inverse: true, data: nombres, axisTick: { show: false },
               axisLabel: { fontWeight: 600, color: function (v, j) { return j === 0 ? COL.rioja : j === 1 ? "#0b5a2a" : "#3d4448"; } } },
      series: series
    });
  });

  // Tabla con todos los ámbitos de las competencias que se ven en las gráficas
  var filas = [];
  $.each($.map(comps, EV.compDe), function (i, c) {
    $.each(ambs, function (j, k) {
      var s = EV.comp(k, c.k), t = s.niv.reduce(function (a, b) { return a + b; }, 0);
      var f = { id: c.k + k, comp: c.t, amb: EV.nombreAmb(k), color: EV.colorAmb(k, j - 2), n: t, m: s.m };
      $.each([0, 1, 2, 3, 4], function (l) { f["n" + l] = t ? s.niv[l] * 100 / t : null; });
      filas.push(f);
    });
  });
  var cols = [{ k: "comp", t: "Competencia", cls: "izq", val: function (r) { return r.comp; }, ancho: 20 },
              { k: "amb", t: "Ámbito", cls: "izq c-ambito", val: function (r) { return r.amb; }, html: function (r) { return '<i style="background:' + r.color + '"></i>' + EV.esc(r.amb); }, ancho: 26 },
              { k: "n", t: "Estudiantes con nivel", cls: "der", num: true, filtro: false, val: function (r) { return r.n; }, txt: function (r) { return EV.n(r.n); } }];
  $.each([0, 1, 2, 3, 4], function (l) {
    cols.push({ k: "n" + l, t: "% N" + (l + 1), cls: "der", num: true, filtro: false, dec: true, val: function (r) { return r["n" + l]; }, txt: function (r) { return EV.pct(r["n" + l]); },
                xl: function (r) { return r["n" + l] == null ? "" : Math.round(r["n" + l] * 100) / 100; } });
  });
  cols.push({ k: "m", t: "Puntuación media", cls: "der", num: true, filtro: false, dec: true, val: function (r) { return r.m; }, txt: function (r) { return EV.n(r.m, 1); },
              xl: function (r) { return r.m == null ? "" : Math.round(r.m * 100) / 100; } });
  EV.tabla("tab-niveles", "Niveles de competencia", ["fila", "filas"], cols, filas);
};

/* ---------------- 4. Destrezas de las lenguas ---------------- */
EV.pintarDestrezas = function () {
  var sel = EV.estado.destrezas, lenguas = sel === "ambas" ? ["CLE", "CLI"] : [sel], ambs = ["T", "C"].concat(EV.grupos());
  var ids = EV.multiples("g-destrezas", lenguas, 360, function (k) { var c = EV.compDe(k); return { t: c.t, color: c.color }; });
  $.each(lenguas, function (i, L) {
    var series = $.map(ambs, function (k, j) {
      return { name: k === "C" ? "Su centro" : EV.nombreAmb(k), type: "bar", barGap: "10%", barMaxWidth: 34,
               itemStyle: { color: EV.colorAmb(k, j - 2), borderRadius: [3, 3, 0, 0] },
               label: { show: ambs.length <= 4, position: "top", fontSize: 10, formatter: function (p) { return EV.n(p.value, 0); } },
               data: $.map(C.destrezas, function (d) { var m = EV.media(k, L + "_" + d[0] + "_PORC"); return m == null ? null : Math.round(m * 10) / 10; }) };
    });
    EV.pintar(ids[i], {
      legend: { top: 0, left: 0, right: 30, itemWidth: 12, itemHeight: 12, icon: "roundRect", type: "scroll" },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: function (v) { return EV.pct(v); } },
      grid: { left: 44, right: 10, top: 56, bottom: 28 },
      xAxis: { type: "category", data: $.map(C.destrezas, function (d) { return d[1]; }), axisTick: { show: false }, axisLabel: { fontWeight: 600 } },
      yAxis: { type: "value", max: 100, axisLabel: { formatter: "{value} %" }, splitLine: { lineStyle: { color: "#eceeec" } } },
      series: series
    });
  });
  var filas = [];
  $.each(lenguas, function (i, L) {
    $.each(ambs, function (j, k) {
      var f = { id: L + k, len: EV.compDe(L).t, amb: EV.nombreAmb(k), color: EV.colorAmb(k, j - 2), g: EV.media(k, L + "_PORC") };
      $.each(C.destrezas, function (x, d) { f[d[0]] = EV.media(k, L + "_" + d[0] + "_PORC"); });
      filas.push(f);
    });
  });
  var cols = [{ k: "len", t: "Lengua", cls: "izq", val: function (r) { return r.len; }, ancho: 20 },
              { k: "amb", t: "Ámbito", cls: "izq c-ambito", val: function (r) { return r.amb; }, html: function (r) { return '<i style="background:' + r.color + '"></i>' + EV.esc(r.amb); }, ancho: 26 }];
  $.each(C.destrezas.concat([["g", "Total de la prueba"]]), function (x, d) {
    cols.push({ k: d[0], t: d[1] + (d[0] === "g" ? "" : " (" + d[0] + ")"), cls: "der", num: true, filtro: false, dec: true, val: function (r) { return r[d[0]]; },
                txt: function (r) { return EV.pct(r[d[0]]); }, xl: function (r) { return r[d[0]] == null ? "" : Math.round(r[d[0]] * 100) / 100; } });
  });
  EV.tabla("tab-destrezas", "Destrezas (% de aciertos)", ["fila", "filas"], cols, filas);
};

/* ---------------- 5. Intervalos de confianza ---------------- */
EV.pintarIntervalos = function () {
  var comps = EV.compsSel(EV.estado.intervalos), ambs = EV.grupos().concat(["C"]);
  var alto = Math.max(220, ambs.length * 34 + 110);
  var ids = EV.multiples("g-intervalos", comps, alto, function (k) { var c = EV.compDe(k); return { t: c.t, color: c.color }; });
  $.each(comps, function (i, ck) {
    var t = EV.comp("T", ck), cortes = EV.datos.cortes[ck];
    var pts = $.map(ambs, function (k, j) {
      var s = EV.comp(k, ck), ok = s.n >= C.minimoIntervalo;
      return { y: j, m: s.m, lo: ok ? s.lo : null, hi: ok ? s.hi : null, n: s.n, nombre: k === "C" ? "Centro" : EV.nombreAmb(k), color: k === "C" ? COL.centroPunto : "#24323d" };
    });
    var valores = [t.lo, t.hi, cortes[0], cortes[3]];
    $.each(pts, function (j, p) { if (p.lo != null) valores.push(p.lo, p.hi); else if (p.m != null) valores.push(p.m); });
    var min = Math.floor((Math.min.apply(null, valores) - 40) / 50) * 50, max = Math.ceil((Math.max.apply(null, valores) + 40) / 50) * 50;
    var tramos = [];
    $.each([0, 1, 2, 3, 4], function (l) { tramos.push({ value: [0, l === 0 ? min : cortes[l - 1], l === 4 ? max : cortes[l]], nombre: "N" + (l + 1), color: COL.niveles[l] }); });
    EV.pintar(ids[i], {
      tooltip: { trigger: "item", formatter: function (p) { return p.data && p.data.info ? p.data.info : ""; } },
      grid: [{ left: 80, right: 18, top: 16, bottom: 58 }, { left: 80, right: 18, height: 22, bottom: 22 }],
      xAxis: [{ type: "value", min: min, max: max, splitLine: { lineStyle: { color: "#eceeec" } }, axisLabel: { show: false } },
              { type: "value", gridIndex: 1, min: min, max: max, splitLine: { show: false }, axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: "#6d726b" } }],
      yAxis: [{ type: "category", inverse: true, data: $.map(pts, function (p) { return p.nombre; }), axisTick: { show: false },
                axisLabel: { fontWeight: 600, color: function (v) { return v === "Centro" ? "#0b5a2a" : "#3d4448"; } } },
              { type: "category", gridIndex: 1, data: ["Niveles"], show: false }],
      series: [
        EV.serieIntervalo(pts),
        { type: "scatter", symbolSize: function (v, p) { return p.data.value[1] === pts.length - 1 ? 12 : 9; }, z: 4,
          data: $.map(pts, function (p) {
            return p.m == null ? null : { value: [p.m, p.y], itemStyle: { color: p.color },
              info: "<b>" + EV.esc(p.nombre) + "</b><br>Media: " + EV.n(p.m, 1) + (p.lo != null ? "<br>Intervalo 95 %: " + EV.n(p.lo, 1) + " – " + EV.n(p.hi, 1) : "<br>Pocos estudiantes para el intervalo") + "<br>Estudiantes: " + EV.n(p.n) };
          }),
          markArea: { silent: true, itemStyle: { color: COL.banda }, data: [[{ xAxis: t.lo }, { xAxis: t.hi }]] },
          markLine: { silent: true, symbol: "none", lineStyle: { color: "#7a7a7a", width: 1.4, type: "solid" },
                      label: { formatter: "La Rioja " + EV.n(t.m, 0), color: "#6d726b", fontSize: 10, position: "start" }, data: [{ xAxis: t.m }] } },
        { type: "custom", xAxisIndex: 1, yAxisIndex: 1, silent: true,
          renderItem: function (p, api) {
            var a = api.coord([api.value(1), 0]), b = api.coord([api.value(2), 0]), h = api.size([0, 1])[1];
            var r = echarts.graphic.clipRectByRect({ x: a[0], y: a[1] - h / 2, width: b[0] - a[0], height: h },
                                                   { x: p.coordSys.x, y: p.coordSys.y, width: p.coordSys.width, height: p.coordSys.height });
            if (!r) return null;
            var d = tramos[p.dataIndex];
            return { type: "rect", shape: r, style: { fill: d.color, stroke: "#fff", lineWidth: 1,
                     text: r.width > 24 ? d.nombre : "", textFill: p.dataIndex === 2 ? "#24323d" : "#fff", fontSize: 11, fontWeight: 600 } };
          },
          encode: { x: [1, 2] }, data: tramos }
      ]
    });
  });
};

/* ---------------- Recta de regresión de las medias de los centros sobre su ISEC ---------------- */
EV.regresion = function (pts, iy) {
  var xs = [], ys = [];
  $.each(pts, function (i, p) { if (p[iy] != null && p[3] != null) { xs.push(p[3]); ys.push(p[iy]); } });
  var n = xs.length, mx = xs.reduce(function (a, b) { return a + b; }, 0) / n, my = ys.reduce(function (a, b) { return a + b; }, 0) / n, sxx = 0, sxy = 0;
  for (var i = 0; i < n; i++) { sxx += (xs[i] - mx) * (xs[i] - mx); sxy += (xs[i] - mx) * (ys[i] - my); }
  var b = sxy / sxx, a = my - b * mx, sr = 0;
  for (i = 0; i < n; i++) { var e = ys[i] - a - b * xs[i]; sr += e * e; }
  var s = Math.sqrt(sr / Math.max(1, n - 2)), tc = 2.01;   // t de Student al 97,5 % con unos 50 grados de libertad
  return { a: a, b: b, y: function (x) { return a + b * x; }, banda: function (x) { return tc * s * Math.sqrt(1 / n + (x - mx) * (x - mx) / sxx); } };
};
// Puntuación “sin efecto ISEC”: la del centro menos la esperada por su ISEC, más la media de La Rioja
EV.ajustada = function (p, iy, reg, mediaT) { return p[iy] == null || p[3] == null ? null : p[iy] - reg.y(p[3]) + mediaT; };

/* ---------------- 6. Puntuación frente a ISEC ---------------- */
EV.pintarIsec = function () {
  var ck = EV.estado.isecComp, iy = ["CM", "CLE", "CLI"].indexOf(ck), sin = EV.estado.isec === "sin", d = EV.datos;
  var pts = $.grep(d.puntos, function (p) { return p[iy] != null && p[3] != null; }), reg = EV.regresion(pts, iy);
  var mT = EV.comp("T", ck).m, iT = EV.media("T", "ISEC"), comp = EV.compDe(ck);
  var yv = function (p) { return sin ? EV.ajustada(p, iy, reg, mT) : p[iy]; };
  var xs = $.map(pts, function (p) { return p[3]; }), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
  var xmin = Math.floor((x0 - 0.1) * 4) / 4, xmax = Math.ceil((x1 + 0.1) * 4) / 4;
  var curva = [], banda = [];
  for (var k = 0; k <= 40; k++) { var x = xmin + (xmax - xmin) * k / 40; curva.push([x, sin ? mT : reg.y(x)]); banda.push([x, reg.y(x) - reg.banda(x), reg.y(x) + reg.banda(x)]); }
  var ys = $.map(pts, function (p) { return yv(p); }).concat(sin ? [] : $.map(banda, function (b) { return [b[1], b[2]]; }));
  var ymin = Math.floor((Math.min.apply(null, ys) - 10) / 25) * 25, ymax = Math.ceil((Math.max.apply(null, ys) + 10) / 25) * 25;
  // El número de estudiantes solo se da del propio centro (de los demás ni llega: datos.jsp)
  var info = function (t, p) { return "<b>" + t + "</b><br>ISEC: " + EV.n(p[3], 2) + "<br>" + comp.t + (sin ? " sin efecto ISEC" : "") + ": " + EV.n(yv(p), 1) + (p[5] === 1 && p[4] ? "<br>Estudiantes: " + EV.n(p[4]) : ""); };
  var yo = $.grep(pts, function (p) { return p[5] === 1; })[0];
  var series = [];
  if (!sin) series.push({ type: "custom", silent: true, z: 1,
    renderItem: function (p, api) {
      var arriba = $.map(banda, function (b) { return [api.coord([b[0], b[2]])]; }), abajo = $.map(banda.slice().reverse(), function (b) { return [api.coord([b[0], b[1]])]; });
      return { type: "polygon", shape: { points: arriba.concat(abajo) }, style: { fill: "rgba(160,160,160,.28)" } };
    }, data: [0] });
  series.push({ name: sin ? "Media de La Rioja" : "Recta de regresión", type: "line", data: curva, showSymbol: false, silent: true, z: 2,
                lineStyle: { color: "#a9a9a9", width: 2.5, type: sin ? "dashed" : "solid" },
                markLine: { silent: true, symbol: "none", lineStyle: { color: COL.riojaPunto, type: "dashed", width: 1.4 },
                            label: { show: false }, data: [{ xAxis: d.isec.bajo }, { xAxis: d.isec.alto }] } });
  // Nombres de las tres zonas de ISEC, arriba (bajo: cuartil 1; alto: cuartil 4)
  series.push({ type: "scatter", symbolSize: 0, silent: true, tooltip: { show: false }, z: 1,
                data: $.map([[(xmin + d.isec.bajo) / 2, "ISEC bajo"], [(d.isec.bajo + d.isec.alto) / 2, "ISEC medio"], [(d.isec.alto + xmax) / 2, "ISEC alto"]], function (z) {
                  return { value: [z[0], ymax], label: { show: true, formatter: z[1], position: "inside", verticalAlign: "top", offset: [0, 8], color: "#9a9a9a", fontSize: 11 } };
                }) });
  series.push({ name: "Otros centros", type: "scatter", symbolSize: 8, itemStyle: { color: COL.otros, opacity: .85 }, z: 3,
                data: $.map($.grep(pts, function (p) { return p[5] !== 1; }), function (p) { return { value: [p[3], yv(p)], info: info("Otro centro", p) }; }) });
  series.push({ name: "La Rioja", type: "scatter", symbolSize: 15, itemStyle: { color: COL.riojaPunto, borderColor: "#fff", borderWidth: 1.5 }, z: 4,
                data: [{ value: [iT, mT], info: "<b>La Rioja</b><br>ISEC medio: " + EV.n(iT, 2) + "<br>" + comp.t + ": " + EV.n(mT, 1) }] });
  if (yo) series.push({ name: "Su centro", type: "scatter", symbolSize: 18, itemStyle: { color: COL.centroPunto, borderColor: "#fff", borderWidth: 2 }, z: 5,
                        label: { show: true, position: "right", formatter: "Su centro", fontWeight: 650, color: COL.centroPunto },
                        data: [{ value: [yo[3], yv(yo)], info: info(EV.esc(d.centro.nombre), yo) }] });
  EV.pintar("g-isec", {
    legend: { bottom: 0, data: ["Su centro", "La Rioja", "Otros centros"], itemWidth: 12, itemHeight: 12 },
    tooltip: { trigger: "item", formatter: function (p) { return p.data && p.data.info ? p.data.info : ""; } },
    grid: { left: 58, right: 24, top: 30, bottom: 64 },
    xAxis: { type: "value", name: "ISEC (índice socioeconómico y cultural)", nameLocation: "middle", nameGap: 28, min: xmin, max: xmax,
             axisLabel: { formatter: function (v) { return EV.n(v, 2); } }, splitLine: { lineStyle: { color: "#eceeec" } } },
    yAxis: { type: "value", name: comp.t + (sin ? " (sin efecto ISEC)" : ""), nameLocation: "middle", nameGap: 44, min: ymin, max: ymax,
             axisLine: { onZero: false }, splitLine: { lineStyle: { color: "#eceeec" } } },
    series: series
  });
};

/* ---------------- 7. Matemáticas frente a lengua castellana ---------------- */
EV.pintarMatLen = function () {
  var sin = EV.estado.matlen === "sin", d = EV.datos, iX = 1, iY = 0;
  var pts = $.grep(d.puntos, function (p) { return p[iX] != null && p[iY] != null && (!sin || p[3] != null); });
  var mX = EV.comp("T", "CLE").m, mY = EV.comp("T", "CM").m, rX = EV.regresion(pts, iX), rY = EV.regresion(pts, iY);
  var xv = function (p) { return sin ? EV.ajustada(p, iX, rX, mX) : p[iX]; }, yv = function (p) { return sin ? EV.ajustada(p, iY, rY, mY) : p[iY]; };
  var todos = $.map(pts, function (p) { return [xv(p), yv(p)]; }).concat([mX, mY]);
  var lo = Math.floor((Math.min.apply(null, todos) - 10) / 20) * 20, hi = Math.ceil((Math.max.apply(null, todos) + 10) / 20) * 20;
  var info = function (t, p) { return "<b>" + t + "</b><br>Lengua castellana: " + EV.n(xv(p), 1) + "<br>Matemáticas: " + EV.n(yv(p), 1) + (p[5] === 1 && p[4] ? "<br>Estudiantes: " + EV.n(p[4]) : ""); };
  var yo = $.grep(pts, function (p) { return p[5] === 1; })[0];
  var esquina = function (x, y, t, alin, vert) {
    return { value: [x, y], label: { show: true, formatter: t, align: alin, verticalAlign: vert, color: "#9a9a9a", fontSize: 11, lineHeight: 15,
                                      offset: [alin === "left" ? 6 : -6, vert === "top" ? 6 : -6] } };
  };
  var series = [
    { type: "scatter", symbolSize: 0, silent: true, tooltip: { show: false }, data: [
      esquina(lo, hi, "Por debajo de la media en lengua\ny por encima en matemáticas", "left", "top"),
      esquina(hi, hi, "Por encima de la media\nen las dos", "right", "top"),
      esquina(lo, lo, "Por debajo de la media\nen las dos", "left", "bottom"),
      esquina(hi, lo, "Por encima de la media en lengua\ny por debajo en matemáticas", "right", "bottom")],
      markLine: { silent: true, symbol: "none", label: { show: false }, lineStyle: { color: COL.riojaPunto, type: "dashed", width: 1.6 }, data: [{ xAxis: mX }, { yAxis: mY }] } },
    { name: "Otros centros", type: "scatter", symbolSize: 9, itemStyle: { color: COL.otros, opacity: .85 },
      data: $.map($.grep(pts, function (p) { return p[5] !== 1; }), function (p) { return { value: [xv(p), yv(p)], info: info("Otro centro", p) }; }) },
    { name: "La Rioja", type: "scatter", symbolSize: 15, itemStyle: { color: COL.riojaPunto, borderColor: "#fff", borderWidth: 1.5 },
      data: [{ value: [mX, mY], info: "<b>La Rioja</b><br>Lengua castellana: " + EV.n(mX, 1) + "<br>Matemáticas: " + EV.n(mY, 1) }] }
  ];
  if (yo) series.push({ name: "Su centro", type: "scatter", symbolSize: 18, z: 5, itemStyle: { color: COL.centroPunto, borderColor: "#fff", borderWidth: 2 },
                        label: { show: true, position: "right", formatter: "Su centro", fontWeight: 650, color: COL.centroPunto },
                        data: [{ value: [xv(yo), yv(yo)], info: info(EV.esc(d.centro.nombre), yo) }] });
  EV.pintar("g-matlen", {
    legend: { bottom: 0, data: ["Su centro", "La Rioja", "Otros centros"], itemWidth: 12, itemHeight: 12 },
    tooltip: { trigger: "item", formatter: function (p) { return p.data && p.data.info ? p.data.info : ""; } },
    grid: { left: 58, right: 20, top: 20, bottom: 70 },
    xAxis: { type: "value", name: "Lengua castellana" + (sin ? " (sin efecto ISEC)" : ""), nameLocation: "middle", nameGap: 28, min: lo, max: hi, splitLine: { lineStyle: { color: "#eceeec" } } },
    yAxis: { type: "value", name: "Matemáticas" + (sin ? " (sin efecto ISEC)" : ""), nameLocation: "middle", nameGap: 42, min: lo, max: hi, splitLine: { lineStyle: { color: "#eceeec" } } },
    series: series
  });
};

/* ---------------- Selectores de ámbito (centro o un grupo) ---------------- */
EV.rellenarAmbitos = function () {
  var h = '<option value="C">El centro</option>' + $.map(EV.grupos(), function (g) { return '<option value="' + EV.esc(g) + '">Grupo ' + EV.esc(g.substr(2)) + '</option>'; }).join("");
  $("#sel-ambito-factor").html(h).val(EV.estado.ambFactor);
  $("#sel-ambito-tema").html(h).val(EV.estado.ambTema);
};

/* ---------------- 8. Factores de contexto ---------------- */
EV.pintarContexto = function () {
  var F = EV.estado.factor, A = EV.estado.ambFactor, ambs = [A, "T"], comps = C.competencias, nComp = comps.length * 8;
  var mA = (EV.amb(A).fac || {})[F] || {}, mT = (EV.amb("T").fac || {})[F] || {};
  var vals = EV.valores(F, $.extend({}, mT, mA));
  var color = function (v) { return COL.serie[vals.indexOf(v) % COL.serie.length]; };
  var filaAlto = Math.max(22, Math.min(34, 200 / Math.max(1, vals.length)));
  var altoGrid = vals.length * filaAlto + 14, top0 = 34, sep = 26;
  $("#g-contexto").css("height", top0 + altoGrid * 2 + sep + 70);
  var chc = EV.chart("g-contexto"); if (chc) chc.resize();
  var grids = [], xAxis = [], yAxis = [], series = [];
  var ancho = Math.max(320, $("#g-contexto").width() - 96), anchoCol = ancho / comps.length, izq = function (ci) { return Math.round(ci * anchoCol + 16); };
  $.each(comps, function (ci, c) {
    // Escala común de la columna (centro y La Rioja)
    var vs = [];
    $.each(ambs, function (ai, k) { var m = ai === 0 ? mA : mT; $.each(vals, function (j, v) { var s = EV.stats(m[v], 1 + ci * 8); if (s.m != null) { vs.push(s.lo != null && s.n >= C.minimoIntervalo ? s.lo : s.m, s.hi != null && s.n >= C.minimoIntervalo ? s.hi : s.m); } }); });
    var min = vs.length ? Math.floor((Math.min.apply(null, vs) - 10) / 50) * 50 : 400, max = vs.length ? Math.ceil((Math.max.apply(null, vs) + 10) / 50) * 50 : 600;
    $.each(ambs, function (ai, k) {
      var gi = ci * 2 + ai, m = ai === 0 ? mA : mT;
      grids.push({ left: izq(ci), width: Math.round(anchoCol - 30), top: top0 + ai * (altoGrid + sep), height: altoGrid });
      xAxis.push({ type: "value", gridIndex: gi, min: min, max: max, splitNumber: 3, axisLabel: { show: ai === 1, fontSize: 11, hideOverlap: true }, splitLine: { lineStyle: { color: "#eceeec" } } });
      yAxis.push({ type: "category", gridIndex: gi, inverse: true, data: $.map(vals, function (v) { return EV.etq(v, F); }), axisLabel: { show: false }, axisTick: { show: false },
                   axisLine: { lineStyle: { color: "#d9dcd8" } } });
      var pts = $.map(vals, function (v, j) {
        var s = EV.stats(m[v], 1 + ci * 8), ok = s.n >= C.minimoIntervalo;
        return { y: j, v: v, m: s.n >= C.minimoMedia ? s.m : null, lo: ok ? s.lo : null, hi: ok ? s.hi : null, n: s.n, color: color(v) };
      });
      series.push(EV.serieIntervalo(pts, gi, gi));
      $.each(pts, function (j, p) {
        if (p.m == null) return;
        series.push({ name: EV.etq(p.v, F), type: "scatter", xAxisIndex: gi, yAxisIndex: gi, symbolSize: 10, z: 4, itemStyle: { color: p.color },
                      data: [{ value: [p.m, j], info: "<b>" + EV.esc(EV.etq(p.v, F)) + "</b> · " + EV.esc(EV.nombreAmb(k)) + "<br>" + c.t + ": " + EV.n(p.m, 1) +
                               (p.lo != null ? "<br>Intervalo 95 %: " + EV.n(p.lo, 1) + " – " + EV.n(p.hi, 1) : "<br>Pocos estudiantes para el intervalo") + "<br>Estudiantes: " + EV.n(p.n) }] });
      });
    });
  });
  // Cabeceras de competencia (arriba) y de ámbito (a la derecha de cada fila)
  var graficos = [];
  $.each(comps, function (ci, c) {
    graficos.push({ type: "text", left: izq(ci), top: 4,
                    style: { text: c.t, fill: "#24323d", font: "650 13px Riojana, Arial", backgroundColor: c.color, padding: [4, 12], borderRadius: 3 } });
  });
  $.each(ambs, function (ai, k) {
    graficos.push({ type: "text", right: 0, top: top0 + ai * (altoGrid + sep) + altoGrid / 2 - 9,
                    style: { text: k === "C" ? "Centro" : EV.nombreAmb(k), fill: "#fff", font: "600 11px Riojana, Arial", backgroundColor: ai === 0 ? COL.centroPunto : COL.rioja, padding: [3, 8], borderRadius: 3 } });
  });
  EV.pintar("g-contexto", {
    legend: { bottom: 0, data: $.map(vals, function (v) { return EV.etq(v, F); }), itemWidth: 12, itemHeight: 12, type: "scroll" },
    tooltip: { trigger: "item", formatter: function (p) { return p.data && p.data.info ? p.data.info : ""; } },
    graphic: graficos, grid: grids, xAxis: xAxis, yAxis: yAxis, series: series
  });

  // Tabla: todas las respuestas (también “sin respuesta”) del ámbito y de La Rioja
  var filas = [], valsT = EV.valores(F, $.extend({}, mT, mA), true);
  $.each(ambs, function (ai, k) {
    var m = ai === 0 ? mA : mT, tot = 0;
    $.each(m, function (v, a) { tot += a[0]; });
    $.each(valsT, function (j, v) {
      var a = m[v]; if (!a) return;
      var f = { id: k + "|" + v, amb: EV.nombreAmb(k), color: ai === 0 ? COL.centroPunto : COL.rioja, v: EV.etq(v, F), orden: j, n: a[0], p: tot ? a[0] * 100 / tot : null };
      $.each(comps, function (ci, c) { var s = EV.stats(a, 1 + ci * 8); f[c.k] = s.n >= C.minimoMedia ? s.m : null; f[c.k + "ic"] = s.n >= C.minimoIntervalo ? s.ic : null; f[c.k + "n"] = s.n; });
      filas.push(f);
    });
  });
  var cols = [{ k: "v", t: EV.nombreFactor(F), cls: "izq", val: function (r) { return r.orden; }, txt: function (r) { return r.v; }, ancho: 30 },
              { k: "amb", t: "Ámbito", cls: "izq c-ambito", val: function (r) { return r.amb; }, html: function (r) { return '<i style="background:' + r.color + '"></i>' + EV.esc(r.amb); }, ancho: 18 },
              { k: "n", t: "Estudiantes", cls: "der", num: true, filtro: false, val: function (r) { return r.n; }, txt: function (r) { return EV.n(r.n); } },
              { k: "p", t: "% del ámbito", cls: "der", num: true, filtro: false, dec: true, val: function (r) { return r.p; }, txt: function (r) { return EV.pct(r.p); },
                xl: function (r) { return r.p == null ? "" : Math.round(r.p * 100) / 100; } }];
  $.each(comps, function (ci, c) {
    cols.push({ k: c.k, t: c.t, cls: "der", num: true, filtro: false, dec: true, val: function (r) { return r[c.k]; },
                html: function (r) { return EV.n(r[c.k], 1) + (r[c.k + "ic"] != null ? ' <span class="ic">± ' + EV.n(r[c.k + "ic"], 1) + '</span>' : ''); },
                txt: function (r) { return EV.n(r[c.k], 1); }, xl: function (r) { return r[c.k] == null ? "" : Math.round(r[c.k] * 100) / 100; } });
  });
  EV.tabla("tab-contexto", "Factor - " + EV.nombreFactor(F), ["fila", "filas"], cols, filas, { k: "v", asc: true });
};

/* ---------------- 9. Hábitos, actitudes y entorno ---------------- */
EV.pintarHabitos = function () {
  var tema = $.grep(C.temas, function (t) { return t.k === EV.estado.tema; })[0], A = EV.estado.ambTema, ambs = [A, "T"];
  var catA = EV.amb(A).cat || {}, catT = EV.amb("T").cat || {}, nomA = A === "C" ? "Su centro" : EV.nombreAmb(A);
  var colA = A === "C" ? COL.centro : EV.colorGrupo(A);
  // Índice del tema (media 0 en La Rioja)
  if (tema.indice) {
    var iA = EV.media(A, tema.indice), iT = EV.media("T", tema.indice);
    $("#ind-tema").html('<span>Índice del tema · <b>' + EV.n(iA, 2) + '</b>' + EV.esc(nomA.toLowerCase()) + '</span><span><b>' + EV.n(iT, 2) + '</b>La Rioja</span>' +
                        '<span>El índice vale 0 de media en La Rioja; los valores positivos están por encima.</span>').prop("hidden", false);
  } else $("#ind-tema").prop("hidden", true).empty();

  var filas = [], op;
  var reparto = function (m, orden) {   // respuestas en orden y total respondido
    var tot = 0, vals = [];
    $.each(orden || [], function (i, v) { if (m && m[v] != null) vals.push(v); });
    $.each(m || {}, function (v, n) { tot += n; if (vals.indexOf(v) < 0) vals.push(v); });
    return { tot: tot, vals: vals };
  };

  if (tema.tipo === "participa" || tema.tipo === "si") {
    var esSi = tema.tipo === "si";
    var pct = function (cat, it) {
      var m = cat[it[0]] || {}, r = reparto(m), si = 0;
      $.each(m, function (v, n) { if (esSi ? v === "Y" : v !== "Nunca") si += n; });
      return r.tot ? si * 100 / r.tot : null;
    };
    var nombres = $.map(tema.items, function (it) { return it[1]; });
    op = {
      legend: { top: 0, left: 0, itemWidth: 12, itemHeight: 12, icon: "roundRect" },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: function (v) { return EV.pct(v); } },
      grid: { left: 10, right: 50, top: 34, bottom: 10, containLabel: true },
      xAxis: { type: "value", max: 100, axisLabel: { formatter: "{value} %" }, splitLine: { lineStyle: { color: "#eceeec" } } },
      yAxis: { type: "category", inverse: true, data: nombres, axisTick: { show: false }, axisLabel: { fontWeight: 600, width: 260, overflow: "break", lineHeight: 14 } },
      series: $.map([[catA, nomA, colA], [catT, "La Rioja", COL.rioja]], function (s) {
        return { name: s[1], type: "bar", barGap: "12%", barMaxWidth: 22, itemStyle: { color: s[2], borderRadius: [0, 3, 3, 0] },
                 label: { show: true, position: "right", fontSize: 11, formatter: function (p) { return EV.pct(p.value, 1); } },
                 data: $.map(tema.items, function (it) { var v = pct(s[0], it); return v == null ? null : Math.round(v * 10) / 10; }) };
      })
    };
    $("#g-habitos").css("height", Math.max(280, tema.items.length * 62 + 60));
  } else if (tema.tipo === "acuerdo") {
    var escala = C.escalas[tema.escala], colores = COL.acuerdo;
    var nombresA = $.map(tema.items, function (it) { return it[1]; });
    var grids = [{ left: "30%", width: "33%", top: 56, bottom: 10 }, { left: "66%", width: "33%", top: 56, bottom: 10 }];
    var series = [];
    $.each([catA, catT], function (gi, cat) {
      $.each(escala, function (e, v) {
        series.push({ name: v, type: "bar", stack: "s" + gi, xAxisIndex: gi, yAxisIndex: gi, barWidth: "64%", itemStyle: { color: colores[e] },
                      label: { show: true, fontSize: 10, color: "#3d4448", formatter: function (p) { return p.value >= 6 ? EV.n(p.value, 0) + " %" : ""; } },
                      data: $.map(tema.items, function (it) { var m = cat[it[0]] || {}, r = reparto(m, escala); return r.tot ? Math.round((m[v] || 0) * 1000 / r.tot) / 10 : 0; }) });
      });
    });
    op = {
      legend: { top: 0, left: "center", data: escala, itemWidth: 12, itemHeight: 12, icon: "roundRect" },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: function (v) { return EV.pct(v); } },
      graphic: [{ type: "text", left: "30%", top: 30, style: { text: nomA, fill: "#fff", font: "600 12px Riojana, Arial", backgroundColor: colA, padding: [3, 10], borderRadius: 3 } },
                { type: "text", left: "66%", top: 30, style: { text: "La Rioja", fill: "#fff", font: "600 12px Riojana, Arial", backgroundColor: COL.rioja, padding: [3, 10], borderRadius: 3 } }],
      grid: grids,
      xAxis: [{ type: "value", gridIndex: 0, max: 100, show: false }, { type: "value", gridIndex: 1, max: 100, show: false }],
      yAxis: [{ type: "category", gridIndex: 0, inverse: true, data: nombresA, axisTick: { show: false }, axisLine: { show: false },
                axisLabel: { width: 260, overflow: "break", lineHeight: 14, fontSize: 12, color: "#3d4448" } },
              { type: "category", gridIndex: 1, inverse: true, data: nombresA, show: false }],
      series: series
    };
    $("#g-habitos").css("height", Math.max(300, tema.items.length * 46 + 80));
  } else {   // factor: distribución de las respuestas
    var F = tema.factor, fA = (EV.amb(A).fac || {})[F] || {}, fT = (EV.amb("T").fac || {})[F] || {};
    var vals = EV.valores(F, $.extend({}, fT, fA)), tot = function (m) { var t = 0; $.each(m, function (v, a) { if (v !== "") t += a[0]; }); return t; };
    var tA = tot(fA), tT = tot(fT);
    op = {
      legend: { top: 0, left: 0, itemWidth: 12, itemHeight: 12, icon: "roundRect" },
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: function (v) { return EV.pct(v, 0); } },
      grid: { left: 44, right: 14, top: 40, bottom: 56 },
      xAxis: { type: "category", data: $.map(vals, function (v) { return EV.etq(v, F); }), axisTick: { show: false }, axisLabel: { interval: 0, width: 120, overflow: "break", fontWeight: 600 } },
      yAxis: { type: "value", axisLabel: { formatter: "{value} %" }, splitLine: { lineStyle: { color: "#eceeec" } } },
      series: $.map([[fA, tA, nomA, colA], [fT, tT, "La Rioja", COL.rioja]], function (s) {
        return { name: s[2], type: "bar", barGap: "8%", barMaxWidth: 48, itemStyle: { color: s[3], borderRadius: [3, 3, 0, 0] },
                 label: { show: true, position: "top", fontSize: 11, formatter: function (p) { return EV.n(p.value, 0) + " %"; } },
                 data: $.map(vals, function (v) { return s[1] ? Math.round((s[0][v] ? s[0][v][0] : 0) * 1000 / s[1]) / 10 : 0; }) };
      })
    };
    $("#g-habitos").css("height", 420);
  }
  var ch = EV.chart("g-habitos"); if (ch) ch.resize();
  EV.pintar("g-habitos", op);

  // Tabla: pregunta, respuesta, estudiantes y % del ámbito, % de La Rioja y diferencia
  var preguntas = tema.items || [[tema.factor, tema.t]];
  $.each(preguntas, function (i, it) {
    var mA2, mT2, orden;
    if (tema.tipo === "factor") {
      mA2 = {}; mT2 = {};
      $.each((EV.amb(A).fac || {})[it[0]] || {}, function (v, a) { if (v !== "") mA2[v] = a[0]; });
      $.each((EV.amb("T").fac || {})[it[0]] || {}, function (v, a) { if (v !== "") mT2[v] = a[0]; });
      orden = EV.valores(it[0], $.extend({}, mT2, mA2));
    } else {
      mA2 = catA[it[0]] || {}; mT2 = catT[it[0]] || {};
      orden = tema.tipo === "acuerdo" ? C.escalas[tema.escala] : tema.tipo === "si" ? C.escalas.sino : C.escalas.frecuencia;
    }
    var rA = reparto(mA2, orden), rT = reparto(mT2, orden);
    $.each(reparto($.extend({}, mT2, mA2), orden).vals, function (j, v) {
      var pA = rA.tot ? (mA2[v] || 0) * 100 / rA.tot : null, pT = rT.tot ? (mT2[v] || 0) * 100 / rT.tot : null;
      var dif = pA == null || pT == null ? null : Math.round((pA - pT) * 10) / 10;
      filas.push({ id: it[0] + "|" + v, p: it[1], pi: i, v: EV.etq(v, it[0]), vi: j, n: mA2[v] || 0, pA: pA, pT: pT, d: dif === 0 ? 0 : dif });
    });
  });
  var cols = [{ k: "p", t: "Pregunta", cls: "izq", val: function (r) { return r.pi; }, txt: function (r) { return r.p; }, ancho: 44 },
              { k: "v", t: "Respuesta", cls: "izq", val: function (r) { return r.vi; }, txt: function (r) { return r.v; }, ancho: 26 },
              { k: "n", t: "Estudiantes (" + nomA.toLowerCase() + ")", cls: "der", num: true, filtro: false, val: function (r) { return r.n; }, txt: function (r) { return EV.n(r.n); } },
              { k: "pA", t: "% " + nomA.toLowerCase(), cls: "der", num: true, filtro: false, dec: true, val: function (r) { return r.pA; },
                html: function (r) { return '<span class="c-barra">' + EV.pct(r.pA) + '<span style="width:' + Math.round((r.pA || 0) * 0.6) + 'px;background:' + colA + '"></span></span>'; },
                txt: function (r) { return EV.pct(r.pA); }, xl: function (r) { return r.pA == null ? "" : Math.round(r.pA * 100) / 100; } },
              { k: "pT", t: "% La Rioja", cls: "der", num: true, filtro: false, dec: true, val: function (r) { return r.pT; },
                html: function (r) { return '<span class="c-barra">' + EV.pct(r.pT) + '<span style="width:' + Math.round((r.pT || 0) * 0.6) + 'px;background:' + COL.rioja + '"></span></span>'; },
                txt: function (r) { return EV.pct(r.pT); }, xl: function (r) { return r.pT == null ? "" : Math.round(r.pT * 100) / 100; } },
              { k: "d", t: "Diferencia (puntos)", cls: "der", num: true, filtro: false, dec: true, val: function (r) { return r.d; },
                html: function (r) { return r.d == null ? "—" : '<span style="color:' + (r.d >= 0 ? '#2e7d32' : '#b23b3b') + '">' + (r.d > 0 ? "+" : "") + EV.n(r.d, 1) + '</span>'; },
                txt: function (r) { return r.d == null ? "—" : (r.d > 0 ? "+" : "") + EV.n(r.d, 1); }, xl: function (r) { return r.d == null ? "" : Math.round(r.d * 100) / 100; } }];
  EV.tabla("tab-habitos", tema.t, ["fila", "filas"], cols, filas, { k: "p", asc: true });
};

/* ---------------- Tablas (componente de /rsj) ---------------- */
EV.tabla = function (id, titulo, nombre, cols, filas, orden) {
  var t = EV.tablas[id];
  if (!t) {
    t = new Tabla({ el: "#" + id, nombre: nombre, id: function (r) { return r.id; }, cols: function () { return EV.tablas[id]._cols; },
                    porPagina: 10, excel: function (tb) { EV.excelTabla(tb); } });
    EV.tablas[id] = t;
  }
  t._cols = cols; t._titulo = titulo;
  t.orden = orden || null; t.filtros = {}; t.contiene = {}; t.pagina = 0; t.todos = filas.length <= 30;
  t.datos(filas);
};
// Las páginas van dentro de #ajaxContent, que es quien tiene la barra de desplazamiento
Tabla.raiz = function () { return document.getElementById("ajaxContent"); };
Tabla.irA = function (y, soloSiSube) {
  var $c = $("#ajaxContent");
  if (!$c.length) { $("html, body").animate({ scrollTop: y }, 300); return; }
  var destino = Math.max(0, $c.scrollTop() + y - $c.offset().top - ($("#ev-indice-barra").outerHeight() || 0) - 8);
  if (soloSiSube && $c.scrollTop() <= destino) return;
  $c.animate({ scrollTop: destino }, 300);
};

/* ---------------- Excel ---------------- */
EV.XL = { verde: "00523E", gris: "6D726B", cebra: "F7F9F2", banda: "A7BCCB" };
EV.XL_EST = {
  titulo:   { b: true, sz: 15, color: EV.XL.verde },
  periodo:  { sz: 10, color: EV.XL.gris },
  linea:    { borde: "linea" },
  cab:      { b: true, color: "FFFFFF", fondo: EV.XL.verde, borde: "fino", h: "center", ajustar: true },
  banda:    { b: true, color: "FFFFFF", fondo: EV.XL.banda, borde: "fino", h: "center" },
  etq:      { borde: "fino", ajustar: true },
  num:      { borde: "fino", num: true, h: "right" },
  dec:      { borde: "fino", num: 2, h: "right" },
  etqCebra: { borde: "fino", fondo: EV.XL.cebra, ajustar: true },
  numCebra: { borde: "fino", num: true, h: "right", fondo: EV.XL.cebra },
  decCebra: { borde: "fino", num: 2, h: "right", fondo: EV.XL.cebra },
  nota:     { i: true, sz: 9, color: EV.XL.gris },
  subtitulo: { b: true, sz: 12, color: EV.XL.verde }
};
EV.nuevoLibro = function () { return new LibroExcel({ titulo: C.titulo, autor: C.organismo, pie: EV.datos.centro.nombre + " · " + C.organismo }); };
EV.xlCabecera = function (h, ncols, titulo) {
  var E = EV.XL_EST, c = EV.datos.centro;
  h.alto(0, 18).alto(1, 18).alto(2, 18);
  h.rango(3, 0, ncols - 1, E.linea).alto(3, 6);
  h.celda(5, 0, titulo, E.titulo).alto(5, 22);
  h.celda(6, 0, c.nombre + (c.localidad ? " (" + c.localidad + ")" : "") + " · Evaluación de diagnóstico " + EV.datos.nivel + " · Curso " + EV.datos.curso, E.periodo);
  h.celda(7, 0, "Fuente: " + C.organismo + ". Datos cargados el " + EV.datos.generado + ".", E.nota);
  return 9;
};
EV.xlFilas = function (h, f, filas, decimales) {
  var E = EV.XL_EST;
  $.each(filas, function (i, fila) {
    var cebra = i % 2 === 1;
    $.each(fila, function (c, v) {
      var est = typeof v !== "number" ? (cebra ? E.etqCebra : E.etq) : decimales.indexOf(c) >= 0 ? (cebra ? E.decCebra : E.dec) : (cebra ? E.numCebra : E.num);
      h.celda(f + i, c, v, est);
    });
  });
  return f + filas.length;
};
EV.xlHojaTabla = function (libro, t, imagenes) {
  var foto = EV.tablaFoto(t);
  var h = libro.hoja(t._titulo, { anchos: foto.cols.map(function (c) { return c.ancho; }), congelar: { filas: 10, columnas: 1 } });
  var f = EV.xlCabecera(h, foto.cols.length, t._titulo);
  f = EV.xlTabla(h, f, foto);
  $.each(imagenes || [], function (i, im) { f = EV.xlImagen(h, f + 1, im); });
};
// Tabla (foto de EV.tablaFoto) a partir de la fila f. Devuelve la fila siguiente.
EV.xlTabla = function (h, f, foto) {
  var E = EV.XL_EST, dec = [];
  $.each(foto.cols, function (c, col) { h.celda(f, c, col.t, E.cab); if (col.dec) dec.push(c); });
  h.alto(f, 30);
  return EV.xlFilas(h, f + 1, foto.xl, dec);
};
// Gráfica (foto de EV.img) a partir de la fila f, con su título si lo tiene. Devuelve la fila siguiente.
EV.xlImagen = function (h, f, im, anchoMax) {
  if (!im) return f;
  if (im.t) { h.celda(f, 0, im.t, EV.XL_EST.subtitulo); f++; }
  var ancho = Math.min(im.w, anchoMax || 920), alto = Math.round(im.h * ancho / im.w);
  h.imagen(f, 0, EV.pngDe(im.url), ancho, alto, im.t || "Gráfica");
  return f + Math.ceil(alto / 20) + 1;
};
// PNG en binario a partir de una dirección data:image/png;base64,...
EV.pngDe = function (url) {
  var b = atob(url.split(",")[1]), a = new Uint8Array(b.length);
  for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
};
EV.xlHojaResumen = function (libro) {
  var E = EV.XL_EST, $t = $("#t-resumen"), ncol = $t.find("thead tr:last th").length;
  var h = libro.hoja("Resumen", { anchos: [28].concat($.map(new Array(ncol - 1), function () { return 14; })), congelar: { filas: 10, columnas: 1 } });
  var f = EV.xlCabecera(h, ncol, "Resumen del centro");
  var cab = $t.find("thead tr:last th").map(function (i) { var x = $(this).text(); return i >= 2 && i <= 4 ? "% ha hecho " + x : i >= 5 && i <= 7 ? "Media " + x : x; }).get();
  $.each(cab, function (c, x) { h.celda(f, c, x, E.cab); });
  h.alto(f, 30); f++;
  var num = function (s) { s = String(s).replace(/[▲▼%\s]/g, "").replace(/\./g, "").replace(",", "."); return s === "—" || s === "" ? "" : +s; };
  $t.find("tbody tr").each(function () {
    var $c = $(this).children("td");
    if ($(this).hasClass("banda")) { h.rango(f, 0, ncol - 1, E.banda); h.celda(f++, 0, $c.text(), E.banda); return; }
    $c.each(function (i) { var x = i === 0 ? $(this).clone().children().remove().end().text() : num($(this).text()); h.celda(f, i, x, i === 0 ? E.etq : (i >= 2 && i <= 4 ? E.dec : E.num)); });
    f++;
  });
};
EV.descargar = function (libro, nombre, $b) {
  var ico = $b.find("i").first().attr("class");
  $b.prop("disabled", true).find("i").first().attr("class", "fa-solid fa-spinner fa-spin");
  libro.descargar((EV.datos.centro.nombre + " - " + nombre + " - " + EV.hoy()).replace(/[\\/:*?"<>|]/g, "") + ".xlsx", C.logo)
    .catch(function (err) { if (window.console) console.error(err); $("#ev-aviso").text("No ha sido posible generar el Excel.").prop("hidden", false); })
    .then(function () { $b.prop("disabled", false).find("i").first().attr("class", ico); });
};
// Excel de una tabla, con las gráficas que se ven en su sección
EV.graficasDeTabla = { "tab-niveles": "g-niveles", "tab-destrezas": "g-destrezas", "tab-contexto": "g-contexto", "tab-habitos": "g-habitos" };
EV.excelTabla = function (t) {
  if (typeof JSZip === "undefined") return;
  var libro = EV.nuevoLibro(), id = t.$el.attr("id");
  EV.xlHojaTabla(libro, t, EV.imgsDe(EV.graficasDeTabla[id]));
  EV.descargar(libro, t._titulo, t.$el.find(".t-excel"));
};

/* ---------------- Fotos de gráficas y tablas (para el Excel y el PDF; js/informe.js) ---------------- */
EV.img = function (id) {
  var ch = EV.charts[id];
  if (!ch || ch.isDisposed()) return null;
  return { url: ch.getDataURL({ type: "png", pixelRatio: 2, backgroundColor: "#fff", excludeComponents: ["toolbox"] }), w: ch.getWidth(), h: ch.getHeight() };
};
// Gráficas de un contenedor (una o varias, con el título de cada una si lo tiene)
EV.imgsDe = function (cont) {
  var $c = $("#" + cont), $g = $c.hasClass("ev-grafico") ? $c : $c.find(".ev-grafico");
  return $g.map(function () { var im = EV.img(this.id); if (im) im.t = $(this).prev(".ev-grafico-tit").text() || ""; return im; }).get();
};
// Contenido de una tabla (todas las filas, en su orden): columnas, textos y valores para el Excel
EV.tablaFoto = function (t) {
  var cols = t.columnasExcel(), filas = t.ordenadas();
  return { titulo: t._titulo,
           cols: $.map(cols, function (c) { return { t: c.t, der: /(^| )der( |$)/.test(c.cls || ""), ancho: c.ancho || 14, dec: !!c.dec }; }),
           txt: $.map(filas, function (r) { return [$.map(cols, function (c) { return t.txt(c, r); })]; }),
           xl: t.filasExcel() };
};

/* ---------------- Selectores con búsqueda (centro y factor) ---------------- */
// Caja de texto con lista desplegable: filtra al escribir (sin distinguir mayúsculas, tildes ni puntuación; deben aparecer todas
// las palabras, en el nombre o en el detalle), se maneja con las flechas, Intro y Escape, y al elegir cambia el <select> oculto,
// que lanza su evento change. Cada <option> puede llevar data-nombre y data-detalle (texto pequeño a la derecha, p. ej. la localidad).
//   op: { sel: "#ev-centro", input: "#ev-centro-buscar", lista: "#ev-centro-lista", vacio: "Ningún centro coincide con" }
EV.buscador = function (op) {
  var $sel = $(op.sel), $in = $(op.input), $lista = $(op.lista), activo = -1, vistos = [], idOp = $lista.attr("id") + "-op";
  // Texto para buscar: sin tildes, en minúsculas y sin puntuación (“I.E.S.” se encuentra escribiendo “ies”).
  // pos[k] = posición en el texto original de la letra k del texto normalizado (para resaltar lo encontrado)
  var normPos = function (t) {
    t = String(t || ""); var r = "", pos = [];
    for (var k = 0; k < t.length; k++) {
      var c = t[k].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^0-9a-zà-ɏ\s]/g, "");
      for (var x = 0; x < c.length; x++) { r += c[x]; pos.push(k); }
    }
    return { t: r, pos: pos };
  };
  var norm = function (t) { return normPos(t).t; };
  var opciones = $sel.find("option").map(function () {
    var n = $(this).data("nombre") || $(this).text(), l = $(this).data("detalle") || "";
    return { v: this.value, n: String(n), l: String(l), t: $(this).text(), b: norm(n + " " + l) };
  }).get();
  var texto = function () { return $sel.find("option:selected").text(); };
  $in.val(texto());
  // La caja se ajusta a la opción más larga, para que la elegida se lea entera (sin pasar del ancho disponible)
  var ajustar = function () {
    var cs = getComputedStyle($in[0]), cv = EV._lienzo || (EV._lienzo = document.createElement("canvas").getContext("2d")), w = 0;
    cv.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    $.each(opciones, function (i, o) { w = Math.max(w, cv.measureText(o.t).width); });
    w = Math.max(w, cv.measureText($in.attr("placeholder") || "").width * 0.8);
    $in.parent().css("width", Math.ceil(w + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 6));
  };
  ajustar();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajustar);
  if (!$lista.length) return;                                       // una sola opción: no hay nada que elegir

  // Marca en el texto original los tramos de cada palabra buscada (se buscan en el texto normalizado)
  var resaltar = function (t, palabras) {
    var np = normPos(t), marca = [];
    $.each(palabras, function (i, p) {
      var at = np.t.indexOf(p);
      if (at < 0) return;
      for (var k = np.pos[at]; k <= np.pos[at + p.length - 1]; k++) marca[k] = true;
    });
    var h = "", dentro = false;
    for (var k = 0; k < t.length; k++) {
      if (!!marca[k] !== dentro) { h += dentro ? "</mark>" : "<mark>"; dentro = !dentro; }
      h += EV.esc(t[k]);
    }
    return h + (dentro ? "</mark>" : "");
  };
  var pintar = function (q) {
    var palabras = norm(q).trim().split(/\s+/).filter(Boolean);
    vistos = $.grep(opciones, function (c) { return palabras.every(function (p) { return c.b.indexOf(p) >= 0; }); });
    activo = vistos.length ? Math.max(0, $.map(vistos, function (c) { return c.v; }).indexOf($sel.val())) : -1;
    if (palabras.length) activo = vistos.length ? 0 : -1;
    $lista.html(vistos.length ? $.map(vistos, function (c, i) {
      return '<li role="option" id="' + idOp + i + '" data-i="' + i + '" aria-selected="' + (c.v === $sel.val()) + '"' + (i === activo ? ' class="activo"' : '') + '>' +
             '<span>' + (palabras.length > 0 ? resaltar(c.n, palabras) : EV.esc(c.n)) + '</span>' + (c.l ? '<small>' + (palabras.length ? resaltar(c.l, palabras) : EV.esc(c.l)) + '</small>' : '') + '</li>';
    }).join("") : '<li class="ev-combo-vacio">' + EV.esc(op.vacio) + ' “' + EV.esc(q.trim()) + '”</li>');
    $lista.prop("hidden", false); $in.attr("aria-expanded", "true");
    marcar(false);
  };
  var marcar = function (desplazar) {
    var $li = $lista.children("li[data-i]").removeClass("activo");
    if (activo < 0) { $in.removeAttr("aria-activedescendant"); return; }
    var $a = $li.eq(activo).addClass("activo");
    $in.attr("aria-activedescendant", idOp + activo);
    var el = $a[0];
    if (el) {
      var arriba = el.offsetTop, abajo = arriba + el.offsetHeight, l = $lista[0];
      if (desplazar === false) l.scrollTop = Math.max(0, arriba - l.clientHeight / 2);
      else if (arriba < l.scrollTop) l.scrollTop = arriba; else if (abajo > l.scrollTop + l.clientHeight) l.scrollTop = abajo - l.clientHeight;
    }
  };
  var cerrar = function (restaurar) {
    $lista.prop("hidden", true); $in.attr("aria-expanded", "false").removeAttr("aria-activedescendant");
    if (restaurar) $in.val(texto());
  };
  var elegir = function (i) {
    var c = vistos[i];
    if (!c) return;
    cerrar(false);
    $in.val(c.t).blur();
    if (c.v !== $sel.val()) $sel.val(c.v).trigger("change");
  };

  $in.on("focus click", function () { if ($lista.prop("hidden")) { this.select(); pintar(""); } });
  $in.on("input", function () { pintar(this.value); });
  $in.on("keydown", function (e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if ($lista.prop("hidden")) { pintar(""); return; }
      if (!vistos.length) return;
      activo = (activo + (e.key === "ArrowDown" ? 1 : -1) + vistos.length) % vistos.length;
      marcar();
    } else if (e.key === "Enter") { e.preventDefault(); if (activo >= 0) elegir(activo); }
    else if (e.key === "Escape") { cerrar(true); this.select(); }
    else if (e.key === "Tab") cerrar(true);
  });
  // mousedown (y no click) para elegir antes de que la caja pierda el foco
  $lista.on("mousedown", "li[data-i]", function (e) { e.preventDefault(); elegir(+$(this).data("i")); });
  $lista.on("mousemove", "li[data-i]", function () { var i = +$(this).data("i"); if (i !== activo) { activo = i; marcar(); } });
  $in.on("blur", function () { setTimeout(function () { if (!$in.is(":focus")) cerrar(true); }, 120); });
  // La caja muestra siempre la opción elegida (también si se cambia el <select> desde el código)
  $sel.on("change", function () { if (!$in.is(":focus")) $in.val(texto()); });
};

/* ---------------- Qué significa cada nivel (ventana emergente con el texto de js/niveles.js) ---------------- */
EV.dialogoNiveles = function () {
  var dlg = document.getElementById("ev-niveles"), $seg = $("#seg-niveles-desc"), N = window.EV_NIVELES;
  if (!dlg || !N) { $("[data-niveles]").remove(); return; }
  $("#ev-niveles-intro").text(N.intro);
  var comps = $.grep(C.competencias, function (c) { return N.comps[c.k]; });
  $seg.html($.map(comps, function (c) { return '<button type="button" role="tab" data-v="' + c.k + '" aria-selected="false"><i style="background:' + c.color + '"></i>' + c.t + '</button>'; }).join(""));
  var ver = function (k) {
    var d = N.comps[k], h = '<p class="ev-niveles-comp">' + EV.esc(d.t) + '</p><ol class="ev-niveles-lista">';
    $.each(["N5", "N4", "N3", "N2", "N1"], function (i, n) {
      var l = 4 - i;
      h += '<li><span class="ev-niveles-n" style="background:' + COL.niveles[l] + ';color:' + (l === 2 ? "#24323d" : "#fff") + '">' + n + '</span><div>';
      $.each(d.niveles[n] || [], function (j, b) {
        h += (b[0] ? '<b>' + EV.esc(b[0]) + '</b>' : '') + '<ul>' + $.map(b[1], function (t) { return '<li>' + EV.esc(t) + '</li>'; }).join("") + '</ul>';
      });
      h += '</div></li>';
    });
    $("#ev-niveles-cuerpo").html(h + '</ol>').scrollTop(0);
    $seg.find("button").each(function () { $(this).attr("aria-selected", $(this).data("v") === k ? "true" : "false").attr("aria-pressed", $(this).data("v") === k ? "true" : "false"); });
  };
  $seg.on("click", "button", function () { ver(String($(this).data("v"))); });
  // Se abre en la competencia que se esté viendo en la gráfica de niveles (o en la primera)
  $(document).on("click", "[data-niveles]", function () {
    var k = N.comps[EV.estado.niveles] ? EV.estado.niveles : comps[0].k;
    ver(k);
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute("open", "");
  });
  var cerrar = function () { if (dlg.close) dlg.close(); else dlg.removeAttribute("open"); };
  $(dlg).on("click", "[data-cerrar]", cerrar);
  $(dlg).on("click", function (e) { if (e.target === dlg) cerrar(); });   // pulsar fuera de la ventana la cierra
};

/* ---------------- Índice de secciones y controles ---------------- */
EV.indice = function () {
  var $c = $("#ajaxContent"), $barra = $("#ev-indice-barra"), $enlaces = $barra.find("a");
  var marcar = function () {
    var arriba = $barra[0].getBoundingClientRect().bottom + 30, actual = null;
    $(".ev-seccion").each(function () { if (this.getBoundingClientRect().top <= arriba) actual = this.id; });
    actual = actual || "s-nota";
    $enlaces.each(function () { $(this).attr("aria-current", $(this).attr("href") === "#" + actual ? "true" : "false"); });
    $barra.toggleClass("es-flotante", $barra[0].getBoundingClientRect().top <= ($c.length ? $c[0].getBoundingClientRect().top + 1 : 1) && ($c.scrollTop() || $(window).scrollTop()) > 0);
  };
  ($c.length ? $c : $(window)).on("scroll", function () { window.requestAnimationFrame(marcar); });
  $enlaces.on("click", function (e) {
    e.preventDefault();
    var $s = $($(this).attr("href"));
    if (!$s.length) return;
    var y = $s[0].getBoundingClientRect().top - $barra.outerHeight() + 4;
    if ($c.length) $c.animate({ scrollTop: $c.scrollTop() + y - $c[0].getBoundingClientRect().top + $barra.outerHeight() * 0 }, 450);
    else $("html, body").animate({ scrollTop: $(window).scrollTop() + y }, 450);
    $(".ev-seccion").removeClass("es-destino");
    setTimeout(function () { $s.addClass("es-destino"); setTimeout(function () { $s.removeClass("es-destino"); }, 1400); }, 460);
  });
  marcar();
};

EV.controles = function () {
  // Botones de competencia (Matemáticas · Lengua castellana · Lengua inglesa · Las tres)
  $(".seg-comp").each(function () {
    var conTodas = this.id !== "seg-isec-comp", h = "";
    $.each(C.competencias, function (i, c) { h += '<button type="button" data-v="' + c.k + '" aria-pressed="false"><i style="background:' + c.color + '"></i>' + c.t + '</button>'; });
    if (conTodas) h += '<button type="button" data-v="todas" aria-pressed="false">Las tres</button>';
    $(this).html(h);
  });
  var marcar = function (id, v) { $("#" + id + " button").each(function () { $(this).attr("aria-pressed", String($(this).data("v")) === String(v) ? "true" : "false"); }); };
  var segs = { "seg-comparacion": ["comparacion", "pintarComparacion"], "seg-niveles": ["niveles", "pintarNiveles"], "seg-destrezas": ["destrezas", "pintarDestrezas"],
               "seg-intervalos": ["intervalos", "pintarIntervalos"], "seg-isec-comp": ["isecComp", "pintarIsec"], "seg-isec": ["isec", "pintarIsec"], "seg-matlen": ["matlen", "pintarMatLen"] };
  $.each(segs, function (id, s) {
    marcar(id, EV.estado[s[0]]);
    $("#" + id).on("click", "button", function () {
      EV.estado[s[0]] = String($(this).data("v"));
      marcar(id, EV.estado[s[0]]);
      if (EV.datos) EV[s[1]]();
    });
  });
  $("#sel-factor").html($.map(C.factores, function (f) { return '<option value="' + f.k + '">' + EV.esc(f.t) + '</option>'; }).join("")).val(EV.estado.factor)
    .on("change", function () { EV.estado.factor = this.value; EV.pintarContexto(); });
  EV.buscador({ sel: "#sel-factor", input: "#sel-factor-buscar", lista: "#sel-factor-lista", vacio: "Ningún factor coincide con" });
  $("#sel-tema").html($.map(C.temas, function (t) { return '<option value="' + t.k + '">' + EV.esc(t.t) + '</option>'; }).join("")).val(EV.estado.tema)
    .on("change", function () { EV.estado.tema = this.value; EV.pintarHabitos(); });
  EV.buscador({ sel: "#sel-tema", input: "#sel-tema-buscar", lista: "#sel-tema-lista", vacio: "Ningún tema coincide con" });
  $("#sel-ambito-factor").on("change", function () { EV.estado.ambFactor = this.value; EV.pintarContexto(); });
  $("#sel-ambito-tema").on("change", function () { EV.estado.ambTema = this.value; EV.pintarHabitos(); });
  $("#ev-centro").on("change", function () { EV.cargar(this.value); });
  $("#ev-excel").on("click", function () { EV.excelTodo(); });
  $("#ev-pdf").on("click", function () { EV.pdf(); });
  $(window).on("resize", function () {
    clearTimeout(EV._t);
    EV._t = setTimeout(function () {
      $.each(EV.charts, function (k, c) { if (!c.isDisposed()) c.resize(); });
      if (EV.datos) EV.pintarContexto();   // sus columnas se colocan en píxeles
    }, 120);
  });
};

$(function () {
  EV.buscador({ sel: "#ev-centro", input: "#ev-centro-buscar", lista: "#ev-centro-lista", vacio: "Ningún centro coincide con" });
  EV.controles();
  EV.dialogoNiveles();
  EV.indice();
  EV.cargar($("#ev-centro").val());
});
