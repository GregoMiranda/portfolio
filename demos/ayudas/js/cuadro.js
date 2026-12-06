/* =====================================================================================
   Resumen de ayudas de agricultura.

   Cómo está organizado:
     COLUMNAS / crearTabla()   tabla (js/tabla.js): filtro múltiple en Grupo y en Ayuda, 10 filas o todas
     cargarTabla()             pide filas y total a datos.jsp cuando cambia un filtro de la cabecera
     alFiltrarTabla()          los filtros de la tabla también mandan en el total y en las dos gráficas
     seleccionar()             pulsar una fila (o el total) actualiza la gráfica inferior
     pintarHeroe()             cifras y franja de financiación de arriba
     pintarGrupo/pintarAyuda() las dos gráficas, sin doble eje
     Las descargas (Excel, PDF y CSV) están en js/exportar.js

   Regla de los filtros:
     - Los de la cabecera se aplican en la base de datos. Los de año solo afectan a la tabla y a las cifras:
       las gráficas son la evolución de todos los años, como en el cuadro anterior. “Pagos hasta” sí manda en las gráficas.
     - Los de la tabla se aplican en el navegador, y se envía la lista de ayudas que quedan (areas) para recalcular el total
       (beneficiarios y expedientes no se pueden sumar fila a fila) y las gráficas.
   ===================================================================================== */

var AY = {
  f: {},                 // filtros de la cabecera: { plan: "...", tipo: "todos", ... }
  sel: { a: "todos" },   // fila seleccionada en la tabla: { a: código de área, cod, ay } o el total
  ind: "1",              // indicador de la gráfica superior
  anio: "1",             // año del eje de las gráficas
  selectores: {},
  tabla: null,
  total: null,
  charts: {},
  datos: {},             // último dato pintado en cada gráfica
  verValores: { grupo: false, ayuda: false },   // el ojo de cada gráfica: valores escritos sobre ella
  peticion: {},          // petición en curso por clave
  claves: {}             // parámetros de lo último pintado: si no cambian, no se vuelve a pedir
};

/* ---------------- Formato ---------------- */
AY.n = function (v) { return Tabla.n(v); };
AY.corto = function (v) {
  var a = Math.abs(v), f = function (x, d) { return x.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }); };
  if (a >= 1e6) return f(v / 1e6, 1) + " M€";
  if (a >= 1e3) return f(v / 1e3, 0) + " mil €";
  return f(v, 0) + " €";
};
AY.ejeEuros = function (v) {
  var a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " M€";
  if (a >= 1e3) return (v / 1e3).toLocaleString("es-ES", { maximumFractionDigits: 0 }) + " mil €";
  return v.toLocaleString("es-ES") + " €";
};
AY.ejeNum = function (v) { return AY.n(v); };
AY.hoy = function () { var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; }; return z(d.getDate()) + "-" + z(d.getMonth() + 1) + "-" + d.getFullYear(); };
AY.nombreFichero = function (s) { return (AY_CONFIG.titulo + " - " + s + " - " + AY.hoy()).replace(/[\\/:*?"<>|]/g, ""); };

// Color fijo de cada grupo, según su posición en el catálogo
AY.colorGrupo = function (g) {
  var i = AY_CATALOGOS.grupos.indexOf(g);
  return i >= 0 && i < AY_CONFIG.coloresGrupo.length ? AY_CONFIG.coloresGrupo[i] : AY_CONFIG.colorOtros;
};

/* ---------------- Peticiones ---------------- */
// Solo vale la última respuesta de cada clave: las anteriores se cancelan
AY.pedir = function (clave, url, params) {
  if (AY.peticion[clave]) AY.peticion[clave].abort();
  var x = $.ajax({ type: "POST", url: AY_CONFIG.carpeta + url, data: params, dataType: "json" });
  AY.peticion[clave] = x;
  x.always(function () { if (AY.peticion[clave] === x) AY.peticion[clave] = null; });
  x.fail(function (r, estado) { if (estado !== "abort") $("#aviso_error").prop("hidden", false); });
  return x;
};
AY.cargando = function ($p, si) { $p.toggleClass("cargando", !!si); };

/* ---------------- Tabla ---------------- */
function celdaImporteTotal(r) {
  var max = AY.tabla ? AY.tabla.maxTotal : 0, p = max > 0 ? Math.max(0, r.tot) / max * 100 : 0;
  return '<span class="c-barra" style="width:' + p.toFixed(1) + '%"></span><b>' + AY.n(r.tot) + '</b>';
}
function colNum(k, t, tit, ancho, extra) {
  return $.extend({ k: k, t: t, tit: tit, largo: tit, cls: "der c-num", filtro: false, num: true, ancho: ancho || 14, val: function (r) { return r[k]; },
                    txt: function (r) { return AY.n(r[k]); },
                    html: function (r) { return r[k] === 0 ? '<span class="c-cero">0</span>' : AY.n(r[k]); } }, extra);
}
var COLUMNAS = [
  { k: "g", t: "Grupo", largo: "Grupo de ayuda", cls: "izq c-grupo", ancho: 30, val: function (r) { return r.g; },
    html: function (r) { return '<span class="c-punto" title="' + Tabla.esc(r.g) + '" style="background:' + AY.colorGrupo(r.g) + '"></span><span>' + Tabla.esc(r.g) + '</span>'; },
    htmlPie: function (p) { return '<b>' + Tabla.esc(p.g) + '</b>'; } },
  { k: "ay", t: "Ayuda", cls: "izq c-ayuda", anchoFiltro: 460, ancho: 70, val: function (r) { return r.cod + " - " + r.ay; },
    html: function (r) { return '<div class="c-recorte" title="' + Tabla.esc(r.cod + " - " + r.ay) + '"><b>' + Tabla.esc(r.cod) + '</b> ' + Tabla.esc(r.ay) + '</div>'; },
    htmlPie: function (p) { return Tabla.esc(p.ay); } },
  colNum("ben", "Benef.", "Número de beneficiarios"),
  colNum("exp", "Exp.", "Número de expedientes"),
  colNum("sol", "Sol. pago", "Número de solicitudes de pago"),
  colNum("ue", "UE", "Importe de la Unión Europea", 15),
  colNum("mapa", "MAPA", "Importe del Ministerio", 15),
  colNum("car", "CAR", "Importe de la Comunidad Autónoma", 15),
  colNum("adi", "Adicional", "Importe adicional", 15),
  colNum("cof", "Cofinanciado", "Total cofinanciado", 16),
  colNum("tot", "Total", "Importe total", 16, { cls: "der c-num c-total", html: celdaImporteTotal, htmlPie: function (p) { return '<b>' + AY.n(p.tot) + '</b>'; } })
];

function crearTabla() {
  // La página no se desplaza al cambiar de página de la tabla: la tabla tiene su propio desplazamiento
  Tabla.irA = function () {};
  AY.tabla = new Tabla({
    el: "#ay_tabla", nombre: ["ayuda", "ayudas"], vacio: "Ninguna ayuda cumple estos filtros. Quite alguno para ver resultados.",
    porPagina: AY_CONFIG.filasPorPagina, bloque: 1000,
    id: function (r) { return r.a; }, cols: COLUMNAS, orden: { k: "tot", asc: false },
    cabGrupos: [{ t: "", n: 2 }, { t: "Número de", n: 3, cls: "grupo" }, { t: "Importe en euros", n: 6, cls: "grupo" }],
    marcada: function (r) { return r.a === AY.sel.a; },
    alClic: function (r) { seleccionar(r.a === AY.sel.a ? { a: "todos" } : r); },
    pie: function () {
      if (!AY.total) return null;
      var hay = hayFiltrosTabla();
      return $.extend({ g: hay ? "Total selección" : "Total", ay: hay ? AY.tabla.filtradas().length + " de " + AY.tabla.base.length + " ayudas" : AY.tabla.base.length + " ayudas",
                        cls: AY.sel.a === "todos" ? "marcada" : "" }, AY.total);
    },
    alPie: function () { seleccionar({ a: "todos" }); },
    alFiltrar: alFiltrarTabla,
    excel: excelTabla, pdf: pdfTabla, csv: csvTabla
  });
  AY.tabla.maxTotal = 0;
  AY.tabla.$el.children(".t-cont").html('<div class="ay-cargando">Cargando las ayudas…</div>');
}

function hayFiltrosTabla() {
  var t = AY.tabla;
  return Object.keys(t.filtros).length > 0 || Object.keys(t.contiene).length > 0;
}

// Tamaño de filas, letra y gráficas según el alto de la pantalla: la tabla de 10 filas y las dos gráficas se reparten lo que queda
// libre, para que en un portátil se vea todo sin bajar y en una pantalla grande no sobre sitio. Con menos de 1100 px de ancho
// los bloques van uno debajo de otro, la página se desplaza y estos valores no se usan.
var DENSIDAD = { filaMin: 24, filaMax: 44, graficaMin: 260, graficaMax: 440, parteTabla: .47 };
function ajustarDensidad() {
  var el = document.getElementById("ay2"), cont = document.getElementById("ajaxContent"), panel = document.getElementById("panel_ayuda");
  var filas = $("#ay_tabla tbody tr");
  if (!el || !cont || !panel) return;
  if (window.innerWidth < 1100) { ["--fila", "--letra", "--letra-ayuda", "--alto-grafica"].forEach(function (v) { el.style.removeProperty(v); }); return; }
  if (AY.tabla.todos || filas.length !== AY_CONFIG.filasPorPagina) return;     // se mide con la tabla en su forma normal
  // Lo que ocupan cabeceras, filtros y márgenes: todo menos las filas y una gráfica
  var r = el.getBoundingClientRect(), p = panel.getBoundingClientRect(), altoFilas = $("#ay_tabla tbody")[0].getBoundingClientRect().height;
  var libre = cont.clientHeight - (p.bottom - r.top + 10 - altoFilas - p.height), D = DENSIDAD;
  var fila = Math.max(D.filaMin, Math.min(D.filaMax, Math.floor(libre * D.parteTabla / AY_CONFIG.filasPorPagina)));
  var grafica = Math.max(D.graficaMin, Math.min(D.graficaMax, Math.floor(libre - fila * AY_CONFIG.filasPorPagina)));
  var letra = Math.max(10.5, Math.min(13.5, 6 + fila * .19));
  el.style.setProperty("--fila", fila + "px");
  el.style.setProperty("--letra", letra.toFixed(1) + "px");
  el.style.setProperty("--letra-ayuda", Math.max(9.5, letra - 1).toFixed(1) + "px");
  el.style.setProperty("--alto-grafica", grafica + "px");
  $(el).toggleClass("denso", fila < 30);
}

function cargarTabla() {
  var $p = $(".ay-panel-tabla"), $h = $("#cifras");
  AY.cargando($p, true); AY.cargando($h, true);
  $("#aviso_error").prop("hidden", true);
  // Sin filtros en la tabla, las gráficas no dependen de las filas: se piden a la vez, sin esperarlas
  if (!hayFiltrosTabla()) pintarGraficas();
  // Al llegar las filas nuevas se vuelven a calcular el total filtrado (y las gráficas, si cambia lo que muestran)
  AY.pedir("tabla", "datos.jsp", AY.f).done(function (d) {
    var t = AY.tabla;
    AY.totalBase = d.total;
    AY.total = d.total;
    t.maxTotal = d.filas.reduce(function (m, r) { return Math.max(m, r.tot); }, 0);
    if (AY.sel.a !== "todos" && !d.filas.some(function (r) { return r.a === AY.sel.a; })) AY.sel = { a: "todos" };
    AY.claves.total = null;
    t.datos(d.filas);        // avisa a alFiltrarTabla
    ajustarDensidad();
    AY.cargando($p, false);
  }).fail(function (r, e) { if (e !== "abort") { AY.cargando($p, false); AY.cargando($h, false); } });
}

// Lista de ayudas que quedan con los filtros de la tabla. "todos" si no hay filtros; "" si no queda ninguna.
function areasVisibles() {
  if (!hayFiltrosTabla()) return "todos";
  return $.map(AY.tabla.filtradas(), function (r) { return r.a; }).join(",");
}

var esperaFiltro;
function alFiltrarTabla() {
  // Si la fila seleccionada ya no pasa los filtros, se vuelve al total
  var t = AY.tabla;
  if (AY.sel.a !== "todos" && !t.filtradas().some(function (r) { return r.a === AY.sel.a; })) AY.sel = { a: "todos" };
  clearTimeout(esperaFiltro);
  esperaFiltro = setTimeout(function () { actualizarTotal(); pintarGraficas(); }, 300);
}

function actualizarTotal() {
  var areas = areasVisibles(), clave = JSON.stringify([AY.f, areas]);
  if (areas === "todos") { AY.total = AY.totalBase; AY.claves.total = clave; AY.tabla._render(); pintarHeroe(); AY.cargando($("#cifras"), false); return; }
  if (areas === "") { AY.total = { ben: 0, exp: 0, sol: 0, ue: 0, mapa: 0, car: 0, adi: 0, cof: 0, tot: 0 }; AY.claves.total = clave; AY.tabla._render(); pintarHeroe(); AY.cargando($("#cifras"), false); return; }
  if (AY.claves.total === clave) return;
  AY.cargando($("#cifras"), true);
  AY.pedir("total", "datos.jsp", $.extend({}, AY.f, { solo_total: "si", areas: areas })).done(function (d) {
    AY.total = d.total; AY.claves.total = clave;
    AY.tabla._render(); pintarHeroe();
    AY.cargando($("#cifras"), false);
  });
}

// Pulsar una fila o el total: marca la fila y actualiza la gráfica inferior
function seleccionar(r) {
  AY.sel = r;
  // Sin repintar la tabla: en “Todos” perdería su desplazamiento y la fila pulsada se iría de la vista
  AY.tabla.$el.find("tbody tr").each(function () {
    var es = String($(this).data("id")) === String(r.a);
    $(this).toggleClass("marcada", es).attr("aria-pressed", es);
  });
  AY.tabla.$el.find("tfoot tr").attr("data-marca", r.a === "todos" ? "marcada" : "");
  pintarGraficaAyuda();
  mostrarGrafica();
}

// La gráfica que cambia al pulsar una fila está debajo de la tabla. Si no se ve entera, la página baja lo justo para que se vea,
// pero nunca tanto como para perder de vista la fila pulsada: lo primero es ver a qué ayuda corresponde.
function mostrarGrafica() {
  var cont = document.getElementById("ajaxContent"), panel = document.getElementById("panel_ayuda");
  if (!cont || !panel) return;
  var fila = AY.tabla.$el.find("tr.marcada")[0] || AY.tabla.$el.find("tfoot tr")[0];
  var c = cont.getBoundingClientRect(), p = panel.getBoundingClientRect(), f = fila.getBoundingClientRect();
  var bajar = Math.min(p.bottom - c.bottom + 8, f.top - c.top - 6);
  var quieto = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (bajar > 0) $(cont).stop().animate({ scrollTop: cont.scrollTop + bajar }, quieto ? 0 : 350);
}

/* ---------------- Cifras de arriba ---------------- */
function pintarHeroe() {
  var t = AY.total, C = AY_CONFIG;
  if (!t) return;
  $("#h_total").text(AY.corto(t.tot));
  $("#h_ben").text(AY.n(t.ben)); $("#h_exp").text(AY.n(t.exp)); $("#h_sol").text(AY.n(t.sol));

  // De dónde sale el dinero. El reparto se calcula sobre la suma de las fuentes con importe positivo (puede haber reintegros en negativo)
  var suma = 0, h = "";
  $.each(C.fuentes, function (i, f) { suma += Math.max(0, t[f.k]); });
  $.each(C.fuentes, function (i, f) {
    var v = t[f.k], p = suma > 0 ? Math.max(0, v) / suma * 100 : 0;
    var pct = p.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " %";
    h += '<div class="ay-c ay-c-fuente" title="' + Tabla.esc(f.largo + ": " + AY.n(v) + " € (" + pct + ")") + '"><span>' + Tabla.esc(f.t) + ' <em>' + pct + '</em></span><b>' + AY.corto(v) + '</b>' +
         '<i class="ay-c-pista" aria-hidden="true"><i style="width:' + p.toFixed(1) + '%"></i></i></div>';
  });
  $("#h_fuentes").html(h);
}

/* ---------------- Gráficas ---------------- */
AY.chart = function (id) { return AY.charts[id] || (AY.charts[id] = echarts.init(document.getElementById(id))); };

function parametrosGraficas() {
  return { plan: AY.f.plan, tipo: AY.f.tipo, tipo_pago: AY.f.tipo_pago, estado: AY.f.estado, fecha_hasta: AY.f.fecha_hasta, anio_evolucion: AY.anio, areas: areasVisibles() };
}

function pintarGraficas() { pintarGraficaGrupo(); pintarGraficaAyuda(); }

function pintarGraficaGrupo() {
  var p = $.extend(parametrosGraficas(), { vista: "grupo", indicador: AY.ind }), clave = JSON.stringify(p), $p = $("#g_grupo").closest(".ay-panel");
  if (AY.claves.grupo === clave) return;
  if (p.areas === "") { AY.claves.grupo = clave; AY.datos.grupo = { anios: [], series: [] }; pintarGrupo(); return; }
  AY.cargando($p, true);
  AY.pedir("grupo", "evolucion.jsp", p).done(function (d) {
    AY.claves.grupo = clave; AY.datos.grupo = d; pintarGrupo(); AY.cargando($p, false);
  }).fail(function (r, e) { if (e !== "abort") AY.cargando($p, false); });
}

function pintarGraficaAyuda() {
  var unica = AY.sel.a !== "todos", p = $.extend(parametrosGraficas(), { vista: "ayuda", ayuda: AY.sel.a }), $p = $("#panel_ayuda");
  if (unica) delete p.areas;
  var clave = JSON.stringify(p);
  // Título del panel: dice qué ayuda se ve
  var tit = unica ? AY.sel.cod + " " + AY.sel.ay : (hayFiltrosTabla() ? "Total de la selección (" + AY.tabla.filtradas().length + " ayudas)" : "Total de ayudas");
  $("#tit_ayuda").text(tit).attr("title", tit);
  $p.toggleClass("con-ayuda", unica);
  $("#quitar_sel").prop("hidden", !unica);
  if (AY.claves.ayuda === clave) return;
  if (!unica && p.areas === "") { AY.claves.ayuda = clave; AY.datos.ayuda = { anios: [], expedientes: [], solicitantes: [], importe: [] }; pintarAyuda(); return; }
  AY.cargando($p, true);
  AY.pedir("ayuda", "evolucion.jsp", p).done(function (d) {
    AY.claves.ayuda = clave; AY.datos.ayuda = d; pintarAyuda(); AY.cargando($p, false);
  }).fail(function (r, e) { if (e !== "abort") AY.cargando($p, false); });
}

var EJE = {
  texto: { color: "#6b6b6b", fontSize: 10, fontFamily: "Public Sans, Arial, sans-serif" },
  linea: { lineStyle: { color: "#c5cfba" } },
  rejilla: { lineStyle: { color: "#e8ecdf" } }
};
var TOOLTIP = {
  trigger: "axis", backgroundColor: "#fff", borderColor: "#c5cfba", borderWidth: 1, padding: [8, 10], confine: true,
  textStyle: { color: "#3a3f38", fontSize: 11, fontFamily: "Public Sans, Arial, sans-serif" }, extraCssText: "box-shadow:0 6px 18px rgba(0,50,35,.16);border-radius:6px;"
};
function filaTooltip(color, nombre, valor) {
  return '<tr><td style="padding:2px 6px 2px 0;border:0;background:none;color:inherit;font-size:11px;"><span style="display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px;background:' + color + ';"></span>' + Tabla.esc(nombre) +
         '</td><td style="padding:2px 0 2px 10px;border:0;background:none;color:inherit;font-size:11px;text-align:right;font-weight:600;white-space:nowrap;">' + valor + '</td></tr>';
}
// Con muchos años: se abre en los últimos y aparece la barra para ir a los anteriores
function zoomAnios(n, ejes) {
  if (n <= AY_CONFIG.aniosVisibles) return [];
  return [{ type: "slider", xAxisIndex: ejes, bottom: 2, height: 12, startValue: n - AY_CONFIG.aniosVisibles, endValue: n - 1, showDetail: false, brushSelect: false,
            borderColor: "#D9E2D8", fillerColor: "rgba(90,100,90,.15)", handleSize: "120%", dataBackground: { lineStyle: { opacity: 0 }, areaStyle: { opacity: 0 } } }];
}
// Aviso en el centro de la gráfica cuando lo elegido no tiene datos
function sinDatos(vacia) {
  return vacia ? [{ type: "text", left: "center", top: "middle", style: { text: "Sin datos con estos filtros", fill: "#6b6b6b", font: "12px Public Sans, Arial, sans-serif" } }] : [];
}
// Valores escritos sobre las gráficas (el ojo). Tamaños en px; una letra de esta fuente ocupa unos 5 px de ancho
var VALORES = { letra: 9, anchoLetra: 5, altoSegmento: 13, anchoColumna: 52 };
function etiquetaCorta(v, euros) {
  if (!euros) return AY.n(v);
  var a = Math.abs(v), f = function (x, d) { return x.toLocaleString("es-ES", { minimumFractionDigits: d, maximumFractionDigits: d }); };
  return a >= 1e6 ? f(v / 1e6, 1) + " M" : a >= 1e3 ? f(v / 1e3, 0) + " mil" : f(v, 0);
}
// Texto oscuro sobre los colores claros y blanco sobre los demás
function colorSobre(hex) {
  var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
  return (r * .299 + g * .587 + b * .114) > 150 ? "#2f3a33" : "#fff";
}
function indicadorActual() { return $.grep(AY_CONFIG.indicadores, function (x) { return x.v === AY.ind; })[0]; }

function pintarGrupo() {
  var d = AY.datos.grupo, c = AY.chart("g_grupo"), ind = indicadorActual(), eje = ind.euros ? AY.ejeEuros : AY.ejeNum;
  var fmt = ind.euros ? function (v) { return AY.n(v) + " €"; } : AY.n;
  // Los grupos sin ningún dato no ocupan sitio en la leyenda
  var series = $.grep(d.series, function (s) { return s.data.some(function (v) { return v !== 0; }); });
  var hayZoom = zoomAnios(d.anios.length, [0]), ver = AY.verValores.grupo;
  // Cada tramo lleva su valor solo si le cabe; arriba, el total de la columna. Los recuentos no se suman porque un mismo beneficiario puede estar en varios grupos
  var conTotal = ver && ind.euros;
  var totales = function (elegidos) {
    return $.map(d.anios, function (a, i) {
      var t = 0;
      $.each(series, function (j, s) { if (!elegidos || elegidos[s.name] !== false) t += s.data[i]; });
      return t;
    });
  };
  var textoTramo = function (p) {
    if (!p.value) return "";
    var t = etiquetaCorta(p.value, ind.euros);
    var alto = Math.abs(c.convertToPixel({ yAxisIndex: 0 }, p.value) - c.convertToPixel({ yAxisIndex: 0 }, 0));
    var banda = Math.abs(c.convertToPixel({ xAxisIndex: 0 }, 1) - c.convertToPixel({ xAxisIndex: 0 }, 0)) || Infinity;
    return alto >= VALORES.altoSegmento && Math.min(VALORES.anchoColumna, banda * .75) >= t.length * VALORES.anchoLetra ? t : "";
  };
  var serieTotal = conTotal ? [{ id: "total", name: "total", type: "line", data: totales(), symbol: "circle", symbolSize: 0, lineStyle: { opacity: 0 }, silent: true,
    label: { show: true, position: "top", distance: 3, fontSize: VALORES.letra + 1, fontWeight: 700, color: "#2f3a33", fontFamily: EJE.texto.fontFamily, formatter: function (p) { return p.value ? etiquetaCorta(p.value, true) : ""; } },
    labelLayout: { hideOverlap: true } }] : [];
  c.off("legendselectchanged");
  if (conTotal) c.on("legendselectchanged", function (e) { c.setOption({ series: [{ id: "total", data: totales(e.selected) }] }); });
  $("#g_grupo").attr("aria-label", "Evolución anual de " + ind.t.toLowerCase() + " por grupo de ayuda");
  c.setOption({
    animationDuration: 500,
    graphic: sinDatos(!series.length),
    grid: { left: 8, right: 10, top: conTotal ? 36 : 28, bottom: hayZoom.length ? 20 : 4, containLabel: true },
    legend: { type: "scroll", top: 0, left: 0, right: 0, itemWidth: 10, itemHeight: 10, icon: "roundRect", textStyle: EJE.texto, data: $.map(series, function (s) { return s.name; }), pageIconSize: 10, pageTextStyle: EJE.texto },
    tooltip: $.extend({}, TOOLTIP, { axisPointer: { type: "shadow", shadowStyle: { color: "rgba(90,100,90,.06)" } }, formatter: function (ps) {
      var tot = 0, filas = "";
      $.each(ps.slice().reverse(), function (i, p) { if (p.value && p.seriesType === "bar") { tot += p.value; filas += filaTooltip(p.color, p.seriesName, fmt(p.value)); } });
      return '<b>' + ps[0].axisValue + '</b><table style="border-collapse:collapse;width:auto;margin-top:4px;">' + (filas || '<tr><td style="border:0;background:none;color:inherit;">Sin datos</td></tr>') + (filas && ind.euros ? filaTooltip("transparent", "Total", fmt(tot)) : "") + '</table>';
    } }),
    xAxis: { type: "category", data: d.anios, axisLabel: EJE.texto, axisLine: EJE.linea, axisTick: { show: false } },
    yAxis: { type: "value", axisLabel: $.extend({}, EJE.texto, { formatter: eje }), splitLine: EJE.rejilla, axisLine: { show: false }, axisTick: { show: false } },
    dataZoom: hayZoom,
    series: $.map(series, function (s, i) {
      var color = AY.colorGrupo(s.name);
      return { name: s.name, type: "bar", stack: "t", data: s.data, barMaxWidth: ver ? VALORES.anchoColumna : 38, barCategoryGap: ver ? "25%" : undefined, itemStyle: { color: color, borderColor: "#fff", borderWidth: 1 },
               label: { show: ver, position: "inside", fontSize: VALORES.letra, fontWeight: 600, color: colorSobre(color), fontFamily: EJE.texto.fontFamily, formatter: textoTramo } };
    }).concat(serieTotal)
  }, true);
  refrescarDatos("grupo");
}

var MARGEN_EJE_Y = 58;     // px para las etiquetas del eje Y de la gráfica inferior (“900 mil €”, “125.000”)

function pintarAyuda() {
  var d = AY.datos.ayuda, c = AY.chart("g_ayuda"), C = AY_CONFIG;
  c.resize();
  var h = c.getHeight();
  var zoom = zoomAnios(d.anios.length, [0, 1]), abajo = (zoom.length ? 18 : 0) + 22, cab = 18, separa = 14, alto = Math.max(30, Math.floor((h - abajo - cab * 2 - 12 - separa) / 2));
  $("#g_ayuda").attr("aria-label", "Evolución anual de importe, expedientes y solicitantes");
  var t1 = cab + 6, t2 = t1 + alto + separa + cab + 6, ver = AY.verValores.ayuda;
  // Con los valores a la vista: los recuentos van en vertical para que no se pisen entre las dos columnas de cada año, y el eje deja sitio encima de la más alta
  var maxRecuento = Math.max.apply(null, [0].concat(d.expedientes, d.solicitantes));
  var altoTexto = AY.n(maxRecuento).length * VALORES.anchoLetra + 5;
  var etiquetaColumna = { show: ver, position: "top", rotate: 90, align: "left", verticalAlign: "middle", distance: 3, fontSize: VALORES.letra, color: "#3a3f38", fontFamily: EJE.texto.fontFamily,
                          formatter: function (p) { return p.value ? AY.n(p.value) : ""; } };
  var ejeX = function (i, visible) {
    return { type: "category", gridIndex: i, data: d.anios, axisLabel: $.extend({}, EJE.texto, { show: visible }), axisLine: EJE.linea, axisTick: { show: false } };
  };
  var ejeY = function (i, f) {
    return { type: "value", gridIndex: i, splitNumber: 2, axisLabel: $.extend({}, EJE.texto, { formatter: f }), splitLine: EJE.rejilla, axisLine: { show: false }, axisTick: { show: false } };
  };
  c.setOption({
    animationDuration: 500,
    graphic: sinDatos(!d.anios.length),
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    title: [
      { text: "Importe", left: 0, top: 1, textStyle: { color: "#3a3f38", fontSize: 11, fontWeight: 600, fontFamily: "Public Sans, Arial, sans-serif" } },
      { text: "Expedientes y solicitantes", left: 0, top: t2 - cab - 5, textStyle: { color: "#3a3f38", fontSize: 11, fontWeight: 600, fontFamily: "Public Sans, Arial, sans-serif" } }
    ],
    legend: { top: t2 - cab - 5, right: 0, itemWidth: 10, itemHeight: 10, icon: "roundRect", textStyle: EJE.texto, data: ["Expedientes", "Solicitantes"] },
    grid: [
      // Margen fijo y no containLabel: si cada parte se ajustara a sus etiquetas, sus ejes no quedarían alineados
      { left: MARGEN_EJE_Y, right: 10, top: t1, height: alto },
      { left: MARGEN_EJE_Y, right: 10, top: t2, height: alto }
    ],
    tooltip: $.extend({}, TOOLTIP, { axisPointer: { type: "line", lineStyle: { color: "#c5cfba" } }, formatter: function (ps) {
      var i = ps[0].dataIndex;
      return '<b>' + d.anios[i] + '</b><table style="border-collapse:collapse;width:auto;margin-top:4px;">' +
             filaTooltip(C.colorImporte, "Importe", AY.n(d.importe[i]) + " €") + filaTooltip(C.colorExpedientes, "Expedientes", AY.n(d.expedientes[i])) +
             filaTooltip(C.colorSolicitantes, "Solicitantes", AY.n(d.solicitantes[i])) + '</table>';
    } }),
    xAxis: [ejeX(0, false), ejeX(1, true)],
    yAxis: [$.extend(ejeY(0, AY.ejeEuros), ver ? { boundaryGap: [0, .3] } : {}),
            $.extend(ejeY(1, AY.ejeNum), { minInterval: 1 }, ver ? { boundaryGap: [0, Math.min(2, altoTexto / Math.max(10, alto - altoTexto))] } : {})],   // los recuentos, siempre enteros
    dataZoom: zoom,
    series: [
      { name: "Importe", type: "line", xAxisIndex: 0, yAxisIndex: 0, data: d.importe, symbol: "circle", symbolSize: 8, lineStyle: { width: 2, color: C.colorImporte },
        itemStyle: { color: C.colorImporte, borderColor: "#fff", borderWidth: 2 }, areaStyle: { color: C.colorImporte, opacity: .09 },
        label: { show: ver, position: "top", distance: 5, fontSize: VALORES.letra, fontWeight: 600, color: "#3a3f38", fontFamily: EJE.texto.fontFamily, formatter: function (p) { return p.value ? etiquetaCorta(p.value, true) + " €" : ""; } }, labelLayout: { hideOverlap: true } },
      { name: "Expedientes", type: "bar", xAxisIndex: 1, yAxisIndex: 1, data: d.expedientes, barMaxWidth: 16, barGap: "12%", itemStyle: { color: C.colorExpedientes, borderRadius: [3, 3, 0, 0] }, label: etiquetaColumna },
      { name: "Solicitantes", type: "bar", xAxisIndex: 1, yAxisIndex: 1, data: d.solicitantes, barMaxWidth: 16, itemStyle: { color: C.colorSolicitantes, borderRadius: [3, 3, 0, 0] }, label: etiquetaColumna }
    ]
  }, true);
  refrescarDatos("ayuda");
}

/* ---------------- Ver los datos de una gráfica y descargas ---------------- */
// Cabeceras y filas de lo que muestra cada gráfica
function tablaGrafica(g) {
  var d = AY.datos[g];
  if (g === "grupo") {
    var series = $.grep(d.series, function (s) { return s.data.some(function (v) { return v !== 0; }); });
    return { titulo: "Evolución por grupo de ayuda: " + indicadorActual().t, cab: ["Año"].concat($.map(series, function (s) { return s.name; })),
             filas: $.map(d.anios.slice().reverse(), function (a, i) { var k = d.anios.length - 1 - i; return [[a].concat($.map(series, function (s) { return s.data[k]; }))]; }) };
  }
  return { titulo: "Evolución: " + $("#tit_ayuda").text(), cab: ["Año", "Importe (€)", "Expedientes", "Solicitantes"],
           filas: $.map(d.anios.slice().reverse(), function (a, i) { var k = d.anios.length - 1 - i; return [[a, d.importe[k], d.expedientes[k], d.solicitantes[k]]]; }) };
}

function refrescarDatos(g) {
  var $d = $(g === "grupo" ? "#g_grupo" : "#g_ayuda").siblings(".ay-datos");
  if ($d.prop("hidden")) return;
  var t = tablaGrafica(g), h = '<div class="ay-datos-tabla"><table><thead><tr>';
  $.each(t.cab, function (i, x) { h += '<th>' + Tabla.esc(x) + '</th>'; });
  h += '</tr></thead><tbody>';
  $.each(t.filas, function (i, f) { h += '<tr>'; $.each(f, function (j, v) { h += j === 0 ? '<th scope="row">' + Tabla.esc(v) + '</th>' : '<td>' + AY.n(v) + '</td>'; }); h += '</tr>'; });
  $d.html(h + '</tbody></table></div>');
}

// Los mismos dibujos que la barra de herramientas de ECharts (saveAsImage y dataView), que son los que usan el resto de cuadros
var ICONO = {
  png: '<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M4.7,22.9L29.3,45.5L54.7,23.4M4.6,43.6L4.6,58L53.8,58L53.8,43.6M29.2,45.1L29.2,0"/></svg>',
  datos: '<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M17.5,17.3H33M45.4,29.5h-28M11.5,2v56H51V14.8L38.4,2H11.5zM38.4,2.2v12.7H51M45.4,41.7h-28"/></svg>'
};

function crearAcciones() {
  $(".ay-acciones").each(function () {
    $(this).html('<button type="button" class="t-excel" data-a="excel" hidden><i class="fa-solid fa-file-excel" aria-hidden="true"></i> Excel</button>' +
                 '<button type="button" data-a="valores" title="Mostrar los valores en la gráfica" aria-label="Mostrar los valores en la gráfica" aria-pressed="false"><i class="fa-solid fa-eye" aria-hidden="true"></i></button>' +
                 '<button type="button" data-a="datos" title="Ver los datos de la gráfica" aria-label="Ver los datos de la gráfica" aria-pressed="false">' + ICONO.datos + '</button>' +
                 '<button type="button" data-a="png" title="Descargar la gráfica como imagen" aria-label="Descargar la gráfica como imagen">' + ICONO.png + '</button>');
  });
  $(".ay-acciones").on("click", "button", function () {
    var g = $(this).parent().data("g"), id = g === "grupo" ? "g_grupo" : "g_ayuda";
    if ($(this).data("a") === "excel") { excelDatos(g, $(this)); }
    else if ($(this).data("a") === "valores") {
      var ver = AY.verValores[g] = !AY.verValores[g], texto = ver ? "Ocultar los valores de la gráfica" : "Mostrar los valores en la gráfica";
      $(this).attr({ "aria-pressed": ver, title: texto, "aria-label": texto }).toggleClass("activo", ver);
      if (ver && !$("#" + id).siblings(".ay-datos").prop("hidden")) $(this).siblings("[data-a=datos]").click();   // si estaba abierta la tabla de datos, se vuelve a la gráfica
      if (AY.datos[g]) { if (g === "grupo") pintarGrupo(); else pintarAyuda(); }
    }
    else if ($(this).data("a") === "png") {
      var a = document.createElement("a");
      a.href = AY.charts[id].getDataURL({ type: "png", pixelRatio: 2, backgroundColor: "#fff" });
      a.download = AY.nombreFichero(g === "grupo" ? "Por grupo de ayuda" : $("#tit_ayuda").text()).substr(0, 150) + ".png";
      a.click();
    } else {
      var $d = $("#" + id).siblings(".ay-datos"), ver = $d.prop("hidden");
      $d.prop("hidden", !ver);
      $(this).attr("aria-pressed", ver).toggleClass("activo", ver);
      $(this).siblings("[data-a=excel]").prop("hidden", !ver);
      refrescarDatos(g);
    }
  });
}

/* ---------------- Filtros de la cabecera ---------------- */
function valorInicial(f, ops) { return f.inicial === "ultimo" && ops.length ? ops[ops.length - 1][0] : "todos"; }
function opcionesFiltro(f) {
  if (f.ops) return f.ops;
  return $.map(AY_CATALOGOS[f.cat], function (o) { return [$.isArray(o) ? o : [o, o]]; });
}

function crearFiltros() {
  var $c = $("#filtros");
  $.each(AY_CONFIG.filtros, function (i, f) {
    var id = "f_" + f.k;
    $c.append('<div class="ay-filtro ay-filtro-' + f.k + '"><label for="' + id + '" id="et_' + id + '">' + Tabla.esc(f.t) + '</label><div id="' + id + '"></div></div>');
    if (f.tipo === "fecha") {
      f._ini = "todos";
      AY.f[f.k] = f._ini;
      AY.selectores[f.k] = new SelectorFecha({
        el: "#" + id, titulo: f.t, ayuda: f.ayuda,
        alCambiar: function (v) { AY.f[f.k] = v; marcarQuitar(); cargarTabla(); }
      });
      return;
    }
    var ops = opcionesFiltro(f);
    f._ini = valorInicial(f, ops);
    AY.f[f.k] = f._ini;
    AY.selectores[f.k] = new Selector({
      el: "#" + id, titulo: f.t, todos: "Todos", opciones: ops, valor: f._ini,
      alCambiar: function (v) { AY.f[f.k] = v; marcarQuitar(); cargarTabla(); }
    });
  });
  $c.append('<button type="button" class="ay-quitar-filtros" id="quitar_filtros" hidden><i class="fa-solid fa-filter-circle-xmark" aria-hidden="true"></i> Quitar filtros</button>' +
            '<a class="t-excel ay-manual" href="' + AY_CONFIG.manual + '" target="_blank" rel="noopener" title="Cómo se usa esta página (PDF)"><i class="fa-solid fa-file-pdf" aria-hidden="true"></i> Manual de uso</a>');
  // “Quitar filtros” deja todo en “Todos”, también el plan que se pone al abrir (petición del usuario, 1-dic-2026)
  $("#quitar_filtros").on("click", function () {
    $.each(AY_CONFIG.filtros, function (i, f) { AY.f[f.k] = "todos"; AY.selectores[f.k].valor("todos"); });
    marcarQuitar();
    cargarTabla();
  });
  marcarQuitar();
}
// Visible mientras algún selector no esté en “Todos”
function marcarQuitar() {
  $("#quitar_filtros").prop("hidden", !AY_CONFIG.filtros.some(function (f) { return AY.f[f.k] !== "todos"; }));
}

/* ---------------- Inicio ---------------- */
$(function () {
  crearFiltros();
  crearTabla();
  crearAcciones();

  // Qué año se usa en las dos gráficas: las opciones siempre a la vista
  var anios = "";
  $.each(AY_CONFIG.aniosEvolucion, function (i, x) { anios += '<button type="button" data-v="' + x[0] + '" aria-pressed="' + (x[0] === AY.anio) + '" class="' + (x[0] === AY.anio ? "activo" : "") + '">' + Tabla.esc(x[1]) + '</button>'; });
  $("#sel_anio").html(anios).on("click", "button", function () {
    AY.anio = String($(this).data("v"));
    $(this).addClass("activo").attr("aria-pressed", "true").siblings().removeClass("activo").attr("aria-pressed", "false");
    pintarGraficas();
  });

  var pild = "";
  $.each(AY_CONFIG.indicadores, function (i, x) { pild += '<button type="button" data-v="' + x.v + '" aria-pressed="' + (x.v === AY.ind) + '" class="' + (x.v === AY.ind ? "activo" : "") + '">' + x.t + '</button>'; });
  $("#ind_grupo").html(pild).on("click", "button", function () {
    AY.ind = String($(this).data("v"));
    $(this).addClass("activo").attr("aria-pressed", "true").siblings().removeClass("activo").attr("aria-pressed", "false");
    pintarGraficaGrupo();
  });

  $("#quitar_sel").on("click", function () { seleccionar({ a: "todos" }); });

  // Las gráficas se ajustan cuando cambia el tamaño de su caja: al cambiar la ventana y también cuando la cabecera del panel
  // ocupa más o menos (el nombre de una ayuda larga). La inferior reparte su alto entre sus dos partes, así que se vuelve a pintar.
  var esperaTam, ajustar = function () {
    clearTimeout(esperaTam);
    esperaTam = setTimeout(function () {
      ajustarDensidad();
      if (AY.charts.g_grupo) AY.charts.g_grupo.resize();
      if (AY.charts.g_ayuda) { AY.charts.g_ayuda.resize(); if (AY.datos.ayuda) pintarAyuda(); }
    }, 80);
  };
  if (window.ResizeObserver) { var ro = new ResizeObserver(ajustar); ro.observe(document.getElementById("g_grupo")); ro.observe(document.getElementById("g_ayuda")); }
  $(window).on("resize.ay", ajustar);

  cargarTabla();
});
