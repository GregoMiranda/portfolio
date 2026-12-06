/* =====================================================================================
   Registro de Servicios Jurídicos - Resumen de expedientes (resumen/index.jsp).
   Una sola petición a datos.jsp (sin textos); filtros, cifras y gráficas se recalculan en el navegador.

   Cómo está organizado:
     filtros          -> los filtros elegidos (año, jurisdicción, materia, letrado, estado, situación)
     pintarTodo()     -> repinta cabecera, cifras y todas las gráficas con los filtros actuales
     pintarXxx()      -> una función por bloque de la página (entradas y salidas, y duración: con las fechas de inicio y fin)
     verValores       -> el ojo de la evolución anual: cifras escritas sobre las barras (RSJ_CONFIG.valores)
     barras()         -> gráfica de barras horizontales reutilizable (pulsar una barra = filtrar)
     descargarExcel() -> Excel con todas las tablas que hay detrás de las gráficas

   Idea clave: cada gráfica se calcula con RSJ.filtrar(filtros, "su_filtro"), es decir, con todos los filtros MENOS
   el suyo. Así, con “Laboral” elegido, la gráfica de jurisdicciones sigue mostrando todas (Laboral resaltada y el resto
   atenuadas) y se puede cambiar de una a otra con un clic.

   Las gráficas son de ECharts 5 (../plugin_cm/echarts). Documentación de cada opción: https://echarts.apache.org/es/option.html
   ===================================================================================== */

// ---- Estado de la página ----
// Filtros elegidos, con códigos. Cada uno es una lista (se pueden elegir varios valores):
// { anyo: ["2024"], jur: ["CO", "LA"], mat: ["CO|PE"], let: ["JLA"], est: ["11", "15"] }
var filtros = {};
var selectores = {};           // selectores múltiples de la cabecera (js/selector.js): { anyo, jur, let, est }
var PLURAL = { anyo: "años", jur: "jurisdicciones", mat: "materias", let: "letrados", est: "estados", dur: "tramos de duración" };
var evoTipo = "jur";           // desglose de la evolución: "jur" (jurisdicción) o "sit" (situación)
var ventanaEvo = null;         // años visibles en la evolución tras desplazarla { desde, hasta }; null = vista inicial
var verValores = false;        // el ojo de la evolución: true = cifras escritas sobre las barras
var ANYO_ACTUAL = String(new Date().getFullYear());

/* ---------------- Cuentas ---------------- */
// Cuenta expedientes por una clave: contar(lista, function (e) { return e.jur; }) -> { "CO": 120, "PE": 30 }
function contar(lista, clave) {
  var c = {};
  $.each(lista, function (i, e) { var k = clave(e); c[k] = (c[k] || 0) + 1; });
  return c;
}

/* ---------------- Pintado ---------------- */
// Se llama cada vez que cambia un filtro: repinta la página entera (con ~24.000 expedientes tarda unas décimas de segundo)
function pintarTodo() {
  RSJ.guardarEstados(filtros.est);     // los estados son lo único que se lleva al detalle (y se recuperan al volver)
  pintarFiltros();
  pintarCifras();
  pintarEvolucion();
  pintarEntradasSalidas();
  pintarDuracion();
  pintarDuracionMaterias();
  pintarJurisdicciones();
  pintarEstados();
  pintarMaterias();
  pintarLetrados();
}

// Pone los selectores de la cabecera en el valor de cada filtro (también cuando el filtro viene de pulsar una gráfica)
// y pinta las etiquetas moradas de los filtros activos, con “Quitar todos”
function pintarFiltros() {
  $.each(selectores, function (k, s) { s.valores(filtros[k]); });

  var h = "", hay = false;
  $.each(filtros, function (k, v) {
    if (!RSJ.hayFiltro(v)) return;
    hay = true;
    // Con más de dos valores, la etiqueta dice cuántos (la lista completa sale al pasar el ratón)
    // (o el nombre del grupo, si son justo todos los de un grupo del selector: “Estado: En trámite”)
    var grupo = selectores[k] && v.length > 1 ? selectores[k].grupoExacto() : "";
    var txt = grupo || ($.isArray(v) && v.length > 2 ? v.length + " " + PLURAL[k] : RSJ.txtFiltro(k, v));
    h += '<button type="button" class="chip" data-k="' + k + '" title="' + RSJ.esc(RSJ.NOMBRE_FILTRO[k] + ": " + RSJ.txtFiltro(k, v) + " (pulse para quitar este filtro)") + '">' +
         RSJ.NOMBRE_FILTRO[k] + ': ' + RSJ.esc(txt) + ' <i class="fa-solid fa-xmark"></i></button>';
  });
  if (hay) h = '<span>Filtrado por:</span>' + h + '<button type="button" class="chip-limpiar" id="limpiar">Quitar todos</button>';
  $("#activos").html(h).toggleClass("hay", hay);   // la fila de etiquetas solo se ve si hay filtros
}

// Cifras principales (bloque crema de arriba) y barra de situación
function pintarCifras() {
  var F = RSJ.filtrar(filtros);                                         // expedientes que cumplen todos los filtros
  var tramite = F.filter(function (e) { return !RSJ.concluido(e); });
  var conCuantia = F.filter(function (e) { return e.cua !== null; });
  var cuantia = conCuantia.reduce(function (s, e) { return s + e.cua; }, 0);
  // "Nuevos" del año elegido (o del año en curso) y comparación con el año anterior
  // Si hay un solo año elegido, “nuevos” es ese año; si no, el año en curso
  var anyo = filtros.anyo && filtros.anyo.length === 1 ? filtros.anyo[0] : ANYO_ACTUAL, anterior = String(+anyo - 1);
  var sinAnyo = RSJ.filtrar(filtros, "anyo");
  var nuevos = sinAnyo.filter(function (e) { return e.anyo === anyo; }).length;
  var nuevosAnt = sinAnyo.filter(function (e) { return e.anyo === anterior; }).length;
  var letrados = {}; $.each(tramite, function (i, e) { letrados[e.let] = 1; });
  var dias = duraciones(F), med = RSJ.mediana(dias);

  // RSJ.contar anima la cifra desde su valor anterior hasta el nuevo
  RSJ.contar("#h_total", F.length);
  RSJ.contar("#h_tramite", tramite.length);
  RSJ.contar("#h_concluidos", F.length - tramite.length);
  RSJ.contar("#h_nuevos", nuevos);
  RSJ.contar("#h_cuantia", cuantia, RSJ.eurosCorto);
  RSJ.contar("#h_letrados", Object.keys(letrados).length);
  $("#h_nuevos_txt").text("Nuevos en " + anyo + (anyo === ANYO_ACTUAL ? " (en curso)" : ""));
  $("#h_nuevos_ant").text(anterior + ": " + RSJ.fmt(nuevosAnt));
  $("#h_cuantia_n").text("en " + RSJ.fmt(conCuantia.length) + " expedientes");
  $("#h_duracion").text(med === null ? "—" : RSJ.txtDuracion(med));
  $("#h_duracion_ayuda").html(dias.length ?
    "<b>¿Qué es?</b>Ordenados de más rápido a más lento, es lo que tarda el expediente que queda en medio: " +
    "<b class='ayuda-dato'>la mitad acabó en menos de " + RSJ.txtDuracion(med) + " y la otra mitad, en más.</b>" +
    "<span>Calculado con " + RSJ.fmt(dias.length) + " expedientes concluidos, desde su fecha de inicio hasta la de fin. Unos pocos expedientes larguísimos no lo alteran, como pasaría con la media.</span>"
    : "No hay expedientes concluidos con fechas de inicio y fin con estos filtros.");
  $("#h_periodo").text(RSJ.hayFiltro(filtros.anyo) ? (filtros.anyo.length === 1 ? "Año " : "Años ") + filtros.anyo.slice().sort().join(", ") : "Todos los años · desde " + RSJ.exp.reduce(function (m, e) { return e.anyo && e.anyo < m ? e.anyo : m; }, "9999"));

  // Barra de situación
  var pt = F.length ? tramite.length / F.length * 100 : 0;
  $("#h_barra .s-tramite").css("width", pt + "%");
  $("#h_barra .s-concluido").css("width", (F.length ? 100 - pt : 0) + "%");
  $("#h_leyenda").html(
    '<span><i style="background:' + RSJ_CONFIG.colorTramite + '"></i>En trámite: <b>' + RSJ.fmt(tramite.length) + '</b> (' + Math.round(pt) + ' %)</span>' +
    '<span><i style="background:' + RSJ_CONFIG.colorConcluido + '"></i>Concluidos: <b>' + RSJ.fmt(F.length - tramite.length) + '</b> (' + (F.length ? 100 - Math.round(pt) : 0) + ' %)</span>');
}

// Texto oscuro sobre los colores claros y blanco sobre los demás (cifras dentro de los tramos)
function colorSobre(hex) {
  var r = parseInt(hex.substr(1, 2), 16), g = parseInt(hex.substr(3, 2), 16), b = parseInt(hex.substr(5, 2), 16);
  return (r * .299 + g * .587 + b * .114) > 150 ? "#2f3a33" : "#fff";
}

// Evolución anual: barras apiladas por jurisdicción o por situación (pulsar un año = filtrar por ese año).
// Con el ojo (verValores) cada tramo lleva su cifra si le cabe, sin pisarse con las vecinas, y encima va el total del año.
function pintarEvolucion() {
  var F = RSJ.filtrar(filtros, "anyo");                                 // todos los filtros menos el del año
  // Eje X: todos los años desde RSJ_CONFIG.primerAnyo hasta el año actual (aunque alguno no tenga expedientes)
  var ultimo = Math.max(+ANYO_ACTUAL, +F.reduce(function (m, e) { return e.anyo > m ? e.anyo : m; }, "0"));
  var anyos = [];
  for (var a = RSJ_CONFIG.primerAnyo; a <= ultimo; a++) anyos.push(String(a));

  // Grupos que se apilan en cada barra: las jurisdicciones (con su color) o en trámite / concluidos
  var grupos = evoTipo === "jur" ? RSJ.gruposJur()
    : [{ cod: "tramite", txt: "En trámite", color: RSJ_CONFIG.colorTramite }, { cod: "concluido", txt: "Concluidos", color: RSJ_CONFIG.colorConcluido }];
  var clave = evoTipo === "jur" ? function (e) { return e.jur; } : function (e) { return RSJ.concluido(e) ? "concluido" : "tramite"; };
  var cuenta = {};   // "año|grupo" -> n
  $.each(F, function (i, e) { var k = e.anyo + "|" + clave(e); cuenta[k] = (cuenta[k] || 0) + 1; });

  var g = RSJ.chart("g_evolucion"), V = RSJ_CONFIG.valores;
  // Cifra de un tramo: solo si cabe en su alto y en el ancho de la barra; si no, queda vacía (está en el recuadro del año)
  var textoTramo = function (p) {
    if (!p.value) return "";
    var t = RSJ.fmt(p.value);
    var alto = Math.abs(g.convertToPixel({ yAxisIndex: 0 }, p.value) - g.convertToPixel({ yAxisIndex: 0 }, 0));
    var banda = Math.abs(g.convertToPixel({ xAxisIndex: 0 }, 1) - g.convertToPixel({ xAxisIndex: 0 }, 0)) || Infinity;
    return alto >= V.altoTramo && Math.min(V.anchoBarra, banda * 0.8) >= t.length * V.anchoLetra ? t : "";
  };

  // Una serie de ECharts por grupo; si hay un año elegido, el resto de años se atenúan (opacity 0.3)
  var series = $.map(grupos, function (g) {
    var datos = anyos.map(function (a) { return cuenta[a + "|" + g.cod] || 0; });
    if (!datos.some(function (v) { return v; })) return null;   // grupos sin expedientes: fuera de la leyenda
    return {
      name: g.txt, type: "bar", stack: "total", barMaxWidth: verValores ? V.anchoBarra : 26, barMinHeight: RSJ_CONFIG.alturaMinimaTramo, itemStyle: { color: g.color, borderColor: "#fff", borderWidth: 1 },
      emphasis: { focus: "series" },
      label: { show: verValores, position: "inside", fontSize: V.letra, fontWeight: 600, color: colorSobre(g.color), formatter: textoTramo },
      // Sin expedientes = null, no 0: con altura mínima, un 0 también se dibujaría
      data: datos.map(function (v, i) { return { value: v || null, itemStyle: RSJ.hayFiltro(filtros.anyo) && filtros.anyo.indexOf(anyos[i]) < 0 ? { opacity: 0.3 } : null }; })
    };
  });

  // Total de cada año encima de la barra (solo con el ojo): una línea invisible con etiqueta. Si en la leyenda se apaga
  // un grupo, el total se rehace sin él. Lleva un símbolo de tamaño 0: con symbol "none", ECharts no escribe la etiqueta
  var totales = function (elegidos) {
    return anyos.map(function (a, i) {
      var t = 0;
      $.each(series, function (j, s) { if (!elegidos || elegidos[s.name] !== false) t += s.data[i].value || 0; });
      return t || null;
    });
  };
  var serieTotal = verValores ? [{ id: "total", name: "total", type: "line", data: totales(), symbol: "circle", symbolSize: 0, lineStyle: { opacity: 0 }, silent: true, z: 5,
    label: { show: true, position: "top", distance: 3, fontSize: V.letra + 1, fontWeight: 700, color: "#2f3a33", formatter: function (p) { return p.value ? RSJ.fmt(p.value) : ""; } },
    labelLayout: { hideOverlap: true } }] : [];
  g.off("legendselectchanged");
  if (verValores) g.on("legendselectchanged", function (e) { g.setOption({ series: [{ id: "total", data: totales(e.selected) }] }); });

  // Años visibles: todos los que quepan bien en la pantalla (RSJ_CONFIG.anchoAnyo píxeles por año, o valores.anchoAnyo con el ojo),
  // los más recientes. Si caben todos, no hay barra de desplazamiento. Al repintar por un filtro se conserva lo que se estaba viendo;
  // al pulsar el ojo (desde = null) se mantiene el último año visto y se recalcula cuántos caben.
  var n = Math.max(3, Math.floor(($("#g_evolucion").width() - 70) / (verValores ? V.anchoAnyo : RSJ_CONFIG.anchoAnyo)));
  var caben = n >= anyos.length;
  if (caben) ventanaEvo = null;
  if (ventanaEvo && !ventanaEvo.desde) ventanaEvo.desde = anyos[Math.max(0, anyos.indexOf(ventanaEvo.hasta) - n + 1)];
  var vista = ventanaEvo || { desde: anyos[Math.max(0, anyos.length - n)], hasta: anyos[anyos.length - 1] };

  // Opciones de la gráfica. El "true" del final reemplaza las anteriores en vez de mezclarlas
  var ojo = { ver: verValores, alPulsar: function () {
    verValores = !verValores;
    if (ventanaEvo) ventanaEvo.desde = null;
    pintarEvolucion();
  } };
  g.setOption({
    animationDuration: 600,
    toolbox: RSJ.toolbox("Evolución anual de expedientes por " + (evoTipo === "jur" ? "jurisdicción" : "situación"), RSJ.textoFiltros(filtros).length > 0, !caben, ojo),
    grid: { left: 50, right: 20, top: 46, bottom: caben ? 30 : 62 },
    // Barra de desplazamiento bajo la gráfica (arrastrarla o estirar sus extremos) y arrastre con el ratón sobre las barras
    dataZoom: [
      { type: "slider", show: !caben, xAxisIndex: 0, startValue: vista.desde, endValue: vista.hasta, height: 20, bottom: 8, brushSelect: false,
        borderColor: "#d6dcc9", fillerColor: "rgba(62,128,60,0.15)", handleStyle: { color: "#3e803c", borderColor: "#3e803c" },
        moveHandleStyle: { color: "#3e803c" }, textStyle: { fontSize: 10, color: "#495534" },
        dataBackground: { lineStyle: { color: "#9fb391" }, areaStyle: { color: "#e3ead9" } } },
      { type: "inside", disabled: caben, xAxisIndex: 0, zoomOnMouseWheel: false, moveOnMouseWheel: false, moveOnMouseMove: true }
    ],
    legend: { top: 4, left: "center", itemWidth: 12, itemHeight: 12, textStyle: { fontSize: 11, color: "#495534" }, data: series.map(function (s) { return s.name; }) },
    // Recuadro al pasar el ratón por un año: total y desglose
    tooltip: {
      trigger: "axis", axisPointer: { type: "shadow" }, confine: true, textStyle: { fontSize: 11 },
      formatter: function (ps) {
        var tot = 0, h = "";
        $.each(ps, function (i, p) { if (!p.value || p.seriesType !== "bar") return; tot += p.value; h += '<tr><td style="padding:1px 10px 1px 0">' + p.marker + p.seriesName + '</td><td style="text-align:right;font-weight:bold">' + RSJ.fmt(p.value) + '</td></tr>'; });
        return '<b>' + ps[0].axisValue + (ps[0].axisValue === ANYO_ACTUAL ? " (en curso)" : "") + '</b>: ' + RSJ.fmt(tot) + ' expedientes<table style="margin-top:4px">' + h + '</table>' +
               '<div style="color:#888;font-size:10px;margin-top:4px">Pulse para ' + ((filtros.anyo || []).indexOf(ps[0].axisValue) >= 0 ? "quitar este año del filtro" : RSJ.hayFiltro(filtros.anyo) ? "añadir este año al filtro" : "filtrar por este año") + '</div>';
      }
    },
    xAxis: { type: "category", data: anyos, axisLabel: { fontSize: 10, color: "#495534" }, axisTick: { show: false }, axisLine: { lineStyle: { color: "#c9d1bd" } } },
    // Con el ojo, el eje deja sitio encima de la barra más alta para su total
    yAxis: { type: "value", minInterval: 1, boundaryGap: [0, verValores ? "10%" : 0], axisLabel: { fontSize: 10, color: "#6b6b6b", formatter: RSJ.fmt }, splitLine: { lineStyle: { color: "#eef1e8" } } },
    series: series.concat(serieTotal)
  }, true);
  alPulsar("g_evolucion", function (p) { return { k: "anyo", v: p.name }; });

  // Recordar los años que se ven al desplazar; "Reiniciar" vuelve a los años más recientes
  g.off("datazoom").on("datazoom", function () {
    var dz = g.getOption().dataZoom[0];
    ventanaEvo = { desde: anyos[dz.startValue], hasta: anyos[dz.endValue] };
  });
  g.off("restore").on("restore", function () { ventanaEvo = null; pintarEvolucion(); });
}

// Duraciones creíbles (días) de los expedientes concluidos de una lista (RSJ.duracion en js/comun.js)
function duraciones(lista) {
  var l = [];
  $.each(lista, function (i, e) { var d = RSJ.concluido(e) ? RSJ.duracion(e) : null; if (d !== null) l.push(d); });
  return l;
}

// Entradas y salidas por año: iniciados (año del expediente) y finalizados (año de su fecha de fin), con todos los filtros menos el
// del año (como la evolución: los años elegidos se resaltan). No filtra al pulsarla: el año de fin no es el del expediente.
function pintarEntradasSalidas() {
  var F = RSJ.filtrar(filtros, "anyo"), ini = {}, fin = {};
  $.each(F, function (i, e) {
    if (e.anyo) ini[e.anyo] = (ini[e.anyo] || 0) + 1;
    if (e.ffin && e.ffin >= RSJ_CONFIG.fechaMinima && e.ffin <= RSJ.HOY_ISO) { var a = e.ffin.substr(0, 4); fin[a] = (fin[a] || 0) + 1; }
  });
  var anyos = [];
  for (var a = RSJ_CONFIG.primerAnyo; a <= +ANYO_ACTUAL; a++) anyos.push(String(a));
  // Años que caben (dos barras por año: algo más de ancho que en la evolución), los más recientes; el resto con la barra de abajo
  var n = Math.max(3, Math.floor(($("#g_es").width() - 70) / (RSJ_CONFIG.anchoAnyo * 1.4))), caben = n >= anyos.length;
  var atenuar = function (i) { return RSJ.hayFiltro(filtros.anyo) && filtros.anyo.indexOf(anyos[i]) < 0 ? { opacity: 0.3 } : null; };
  var serie = function (nombre, cuenta, color) {
    return { name: nombre, type: "bar", barMaxWidth: 14, barGap: "10%", itemStyle: { color: color, borderRadius: [3, 3, 0, 0] },
             data: anyos.map(function (a, i) { return { value: cuenta[a] || 0, itemStyle: atenuar(i) }; }) };
  };
  var g = RSJ.chart("g_es");
  g.setOption({
    animationDuration: 600,
    toolbox: RSJ.toolbox("Entradas y salidas por año", RSJ.textoFiltros(filtros).length > 0, !caben),
    grid: { left: 50, right: 20, top: 46, bottom: caben ? 30 : 62 },
    dataZoom: [
      { type: "slider", show: !caben, xAxisIndex: 0, startValue: anyos[Math.max(0, anyos.length - n)], endValue: anyos[anyos.length - 1], height: 20, bottom: 8, brushSelect: false,
        borderColor: "#d6dcc9", fillerColor: "rgba(62,128,60,0.15)", handleStyle: { color: "#3e803c", borderColor: "#3e803c" },
        moveHandleStyle: { color: "#3e803c" }, textStyle: { fontSize: 10, color: "#495534" },
        dataBackground: { lineStyle: { color: "#9fb391" }, areaStyle: { color: "#e3ead9" } } },
      { type: "inside", disabled: caben, xAxisIndex: 0, zoomOnMouseWheel: false, moveOnMouseWheel: false, moveOnMouseMove: true }
    ],
    legend: { top: 4, left: "center", itemWidth: 12, itemHeight: 12, textStyle: { fontSize: 11, color: "#495534" } },
    tooltip: {
      trigger: "axis", axisPointer: { type: "shadow" }, confine: true, textStyle: { fontSize: 11 },
      formatter: function (ps) {
        var a = ps[0].axisValue, i = ini[a] || 0, f = fin[a] || 0, d = i - f;
        return '<b>' + a + (a === ANYO_ACTUAL ? " (en curso)" : "") + '</b><table style="margin-top:4px">' +
          $.map(ps, function (p) { return '<tr><td style="padding:1px 10px 1px 0">' + p.marker + p.seriesName + '</td><td style="text-align:right;font-weight:bold">' + RSJ.fmt(p.value) + '</td></tr>'; }).join("") +
          '</table><div style="margin-top:4px">' + (d > 0 ? "Entran " + RSJ.fmt(d) + " más de los que salen" : d < 0 ? "Salen " + RSJ.fmt(-d) + " más de los que entran" : "Entran tantos como salen") + '</div>';
      }
    },
    xAxis: { type: "category", data: anyos, axisLabel: { fontSize: 10, color: "#495534" }, axisTick: { show: false }, axisLine: { lineStyle: { color: "#c9d1bd" } } },
    yAxis: { type: "value", minInterval: 1, axisLabel: { fontSize: 10, color: "#6b6b6b", formatter: RSJ.fmt }, splitLine: { lineStyle: { color: "#eef1e8" } } },
    series: [serie("Iniciados", ini, RSJ_CONFIG.colorIniciados), serie("Finalizados", fin, RSJ_CONFIG.colorFinalizados)]
  }, true);
}

// Duración de los concluidos por tramos (RSJ_CONFIG.tramosDuracion): pulsar un tramo filtra la página por él
function pintarDuracion() {
  var F = RSJ.filtrar(filtros, "dur").filter(RSJ.concluido), c = {};
  $.each(F, function (i, e) { var t = RSJ.tramoDuracion(e); if (t) c[t] = (c[t] || 0) + 1; });
  var items = $.map(RSJ_CONFIG.tramosDuracion, function (t) { return { k: t.cod, txt: t.txt, n: c[t.cod] || 0, color: RSJ_CONFIG.colorConcluido }; });
  barras("g_dur", items, "dur", "expedientes concluidos");
}

// Duración mediana de los concluidos en las 12 materias con más concluidos con fechas (pulsar una materia filtra por ella)
function pintarDuracionMaterias() {
  var por = {};
  $.each(RSJ.filtrar(filtros, "mat"), function (i, e) {
    var d = RSJ.concluido(e) ? RSJ.duracion(e) : null;
    if (d !== null) (por[e.jur + "|" + e.mat] = por[e.jur + "|" + e.mat] || []).push(d);
  });
  var items = $.map(por, function (l, k) { var p = k.split("|"); return { k: k, txt: RSJ.txtMat(p[0], p[1]) + " · " + p[0], n: l.length, med: RSJ.mediana(l), color: RSJ.colorJur(p[0]) }; })
               .sort(function (a, b) { return b.n - a.n; });
  var elegidas = filtros.mat || [];
  items = items.slice(0, 12).concat($.grep(items.slice(12), function (x) { return elegidas.indexOf(x.k) >= 0; }))
               .sort(function (a, b) { return b.med - a.med; })
               .map(function (x) { return $.extend(x, { cuantos: x.n, n: x.med }); });
  barras("g_durmat", items, "mat", "", function (x) { return "<b>" + RSJ.txtDuracion(x.n) + "</b> de duración habitual<br>La mitad de sus " + RSJ.fmt(x.cuantos) + " expedientes concluidos acabó antes y la otra mitad, después"; }, RSJ.txtDuracion);
}

// Barras horizontales (RSJ.barras, en js/comun.js). items: [{ k: código, txt: nombre, n: número, color }]; dim: filtro que pone
// cada barra (jur, est, mat, let, dur). texto(item) y etiqueta(n), opcionales: ver RSJ.barras
function barras(id, items, dim, nombreSerie, texto, etiqueta) {
  RSJ.barras({ id: id, items: items, sel: filtros[dim] || [], serie: nombreSerie, filtrado: RSJ.textoFiltros(filtros).length > 0,
               texto: texto, etiqueta: etiqueta, vacio: "Sin expedientes con estos filtros",
               alPulsar: function (x) { RSJ.alternar(filtros, dim, x.k); pintarTodo(); } });
}

// Pulsar una barra añade su valor al filtro (o lo quita si ya estaba) y repinta la página
function alPulsar(id, filtroDe) {
  RSJ.chart(id).off("click").on("click", function (p) {
    var f = filtroDe(p);
    RSJ.alternar(filtros, f.k, f.v);
    pintarTodo();
  });
}

// Lista ordenada de mayor a menor para barras()
// cuenta: { código: n }; txt(código): nombre que se ve; color(código): color de la barra
function ordenar(cuenta, txt, color) {
  return $.map(cuenta, function (n, k) { return { k: k, txt: txt(k), n: n, color: color(k) }; })
          .sort(function (a, b) { return b.n - a.n; });
}

// Las cuatro gráficas de barras: cuentan expedientes por una clave y se las pasan a barras()
function pintarJurisdicciones() {
  var c = contar(RSJ.filtrar(filtros, "jur"), function (e) { return e.jur; });
  barras("g_jur", ordenar(c, RSJ.txtJur, RSJ.colorJur), "jur", "expedientes");
}

// Sólo los estados de expedientes en trámite (los concluidos son la gran mayoría y taparían el resto)
function pintarEstados() {
  var F = RSJ.filtrar(filtros, "est").filter(function (e) { return !RSJ.concluido(e); });
  var c = contar(F, function (e) { return e.est; });
  barras("g_est", ordenar(c, function (k) { return RSJ.txtEst(+k); }, function () { return RSJ_CONFIG.colorTramite; }), "est", "expedientes en trámite");
}

function pintarMaterias() {
  var c = contar(RSJ.filtrar(filtros, "mat"), function (e) { return e.jur + "|" + e.mat; });
  var items = ordenar(c, function (k) { var p = k.split("|"); return RSJ.txtMat(p[0], p[1]) + " · " + p[0]; }, function (k) { return RSJ.colorJur(k.split("|")[0]); });
  // Las 12 primeras; las materias elegidas que no estén entre ellas se añaden al final para poder quitarlas
  var elegidas = filtros.mat || [];
  var top = items.slice(0, 12).concat($.grep(items.slice(12), function (x) { return elegidas.indexOf(x.k) >= 0; }));
  barras("g_mat", top, "mat", "expedientes");
}

function pintarLetrados() {
  var F = RSJ.filtrar(filtros, "let").filter(function (e) { return !RSJ.concluido(e); });
  barras("g_let", ordenar(contar(F, function (e) { return e.let; }), RSJ.txtLet, function () { return RSJ_CONFIG.colorTramite; }), "let", "expedientes en trámite");
}

/* ---------------- Selectores ---------------- */
// Crea los selectores múltiples de la cabecera (js/selector.js). Las opciones de año, jurisdicción y letrado salen de los propios
// datos (solo valores con expedientes); las de estado, de D_RSJ_PTH_ESTADOS (RSJ.selectorEstado, en js/comun.js).
// Cada opción muestra cuántos expedientes tiene con los demás filtros puestos.
function crearSelectores() {
  var anyos = {}, jurs = {}, lets = {};
  $.each(RSJ.exp, function (i, e) { if (e.anyo) anyos[e.anyo] = 1; jurs[e.jur] = 1; lets[e.let] = 1; });
  var porNombre = function (txt) { return function (a, b) { return txt(a).localeCompare(txt(b), "es"); }; };
  // Al marcar o desmarcar en un selector: se cambia su filtro y se repinta la página
  var cambio = function (k) { return function (valores) { if (valores.length) filtros[k] = valores; else delete filtros[k]; pintarTodo(); }; };
  // Recuento de cada opción: expedientes con todos los filtros menos el de este selector
  var cuenta = function (k) { return function () { return contar(RSJ.filtrar(filtros, k), function (e) { return RSJ.codigo(e, k); }); }; };

  selectores.anyo = new SelectorMultiple({
    el: "#f_anyo", titulo: "Año", nombre: ["año", "años"], todos: "Todos los años", cuenta: cuenta("anyo"), alCambiar: cambio("anyo"),
    opciones: Object.keys(anyos).sort().reverse().map(function (a) { return { v: a, txt: a }; })
  });
  selectores.jur = new SelectorMultiple({
    el: "#f_jur", titulo: "Jurisdicción", nombre: ["jurisdicción", "jurisdicciones"], todos: "Todas", cuenta: cuenta("jur"), alCambiar: cambio("jur"),
    opciones: Object.keys(jurs).sort(porNombre(RSJ.txtJur)).map(function (j) { return { v: j, txt: RSJ.txtJur(j) }; })
  });
  // Letrados: primero los activos (D_RSJ_PTH_LETRADOS.ACTIVO = 'S'), luego el resto
  var activo = function (l) { var d = RSJ.datos.let[l]; return d && d[1] === "S" ? 1 : 0; };
  selectores.let = new SelectorMultiple({
    el: "#f_let", titulo: "Letrado", nombre: ["letrado", "letrados"], todos: "Todos", cuenta: cuenta("let"), alCambiar: cambio("let"),
    opciones: Object.keys(lets).sort(function (a, b) { return (activo(b) - activo(a)) || porNombre(RSJ.txtLet)(a, b); })
                .map(function (l) { return { v: l, txt: RSJ.txtLet(l), grupo: activo(l) ? "Letrados activos" : "Otros letrados" }; })
  });
  selectores.est = RSJ.selectorEstado("#f_est", cuenta("est"), cambio("est"));
}

/* ---------------- Excel: las tablas que hay detrás de cada gráfica ---------------- */
// Un libro con una hoja por tabla, todas con los filtros actuales. Las piezas comunes (cabecera con logo, filas con bandas,
// notas) están en js/comun.js (RSJ.xlCabecera, RSJ.xlFilas, RSJ.xlNotas) y el generador de .xlsx en js/excel.js
function descargarExcel() {
  if (!RSJ.datos || typeof JSZip === "undefined") return;
  var libro = RSJ.nuevoLibro(), F = RSJ.filtrar(filtros), txtF = RSJ.textoFiltros(filtros), E = RSJ.XL_EST, h, f;
  var cabecera = function (h, f, titulos) { $.each(titulos, function (c, t) { h.celda(f, c, t, E.cab); }); h.alto(f, 30); return f + 1; };

  // Evolución: año x jurisdicción, con en trámite y concluidos
  var grupos = RSJ.gruposJur(), anyos = {};
  $.each(F, function (i, e) { if (e.anyo) anyos[e.anyo] = 1; });
  var titulos = ["Año"].concat(grupos.map(function (g) { return g.txt; }), ["Total", "En trámite", "Concluidos"]);
  h = libro.hoja("Evolución", { anchos: [10].concat(grupos.map(function () { return 16; }), [12, 12, 12]), congelar: { filas: 10, columnas: 1 } });
  f = cabecera(h, RSJ.xlCabecera(h, titulos.length, "Evolución anual de expedientes", txtF), titulos);
  f = RSJ.xlFilas(h, f, Object.keys(anyos).sort().map(function (a) {
    var delAnyo = F.filter(function (e) { return e.anyo === a; }), t = delAnyo.filter(function (e) { return !RSJ.concluido(e); }).length;
    return [a].concat(grupos.map(function (g) { return delAnyo.filter(function (e) { return e.jur === g.cod; }).length; }), [delAnyo.length, t, delAnyo.length - t]);
  }));
  RSJ.xlNotas(h, f + 1);

  // Tablas por una dimensión: nombre, total, en trámite, concluidos, cuantía
  function hoja(nombre, titulo, etiqueta, clave, txt) {
    var grupos = {};
    $.each(F, function (i, e) {
      var k = clave(e), g = grupos[k] || (grupos[k] = { k: k, n: 0, t: 0, cua: 0 });
      g.n++; if (!RSJ.concluido(e)) g.t++; if (e.cua !== null) g.cua += e.cua;
    });
    var filas = $.map(grupos, function (g) { return g; }).sort(function (a, b) { return b.n - a.n; });
    var tit = [etiqueta, "Expedientes", "En trámite", "Concluidos", "Cuantía reclamada (€)"];
    var h = libro.hoja(nombre, { anchos: [52, 13, 13, 13, 20], congelar: { filas: 10, columnas: 1 } });
    var f = cabecera(h, RSJ.xlCabecera(h, tit.length, titulo, txtF), tit);
    f = RSJ.xlFilas(h, f, filas.map(function (g) { return [txt(g.k), g.n, g.t, g.n - g.t, Math.round(g.cua * 100) / 100]; }), [4]);
    RSJ.xlNotas(h, f + 1);
  }
  hoja("Jurisdicciones", "Expedientes por jurisdicción", "Jurisdicción", function (e) { return e.jur; }, RSJ.txtJur);
  hoja("Estados", "Expedientes por estado", "Estado", function (e) { return e.est; }, function (k) { return RSJ.txtEst(+k); });
  hoja("Materias", "Expedientes por materia", "Materia (jurisdicción)", function (e) { return e.jur + "|" + e.mat; },
       function (k) { var p = k.split("|"); return RSJ.txtMat(p[0], p[1]) + " (" + RSJ.txtJur(p[0]) + ")"; });
  hoja("Letrados", "Expedientes por letrado", "Letrado", function (e) { return e.let; }, RSJ.txtLet);

  // Entradas y salidas por año (los mismos filtros que la gráfica: todos menos el año)
  var S = RSJ.filtrar(filtros, "anyo"), es = {};
  $.each(S, function (i, e) {
    if (e.anyo) (es[e.anyo] = es[e.anyo] || [0, 0])[0]++;
    if (e.ffin && e.ffin >= RSJ_CONFIG.fechaMinima && e.ffin <= RSJ.HOY_ISO) (es[e.ffin.substr(0, 4)] = es[e.ffin.substr(0, 4)] || [0, 0])[1]++;
  });
  var txtSinAnyo = RSJ.textoFiltros($.extend({}, filtros, { anyo: [] }));
  titulos = ["Año", "Iniciados", "Finalizados", "Diferencia"];
  h = libro.hoja("Entradas y salidas", { anchos: [10, 13, 13, 13], congelar: { filas: 10, columnas: 1 } });
  f = cabecera(h, RSJ.xlCabecera(h, titulos.length, "Entradas y salidas por año", txtSinAnyo), titulos);
  f = RSJ.xlFilas(h, f, Object.keys(es).sort().map(function (a) { return [a, es[a][0], es[a][1], es[a][0] - es[a][1]]; }));
  RSJ.xlNotas(h, f + 1);

  // Duración de los concluidos: por tramos y mediana por materia
  var D = F.filter(RSJ.concluido);
  titulos = ["Duración", "Expedientes concluidos"];
  h = libro.hoja("Duración", { anchos: [30, 16, 4, 52, 14, 18], congelar: { filas: 10, columnas: 0 } });
  f = cabecera(h, RSJ.xlCabecera(h, 6, "Duración de los expedientes concluidos", txtF), titulos);
  f = RSJ.xlFilas(h, f, $.map(RSJ_CONFIG.tramosDuracion, function (t) { return [[t.txt, D.filter(function (e) { return RSJ.tramoDuracion(e) === t.cod; }).length]]; }));
  var porMat = {};
  $.each(D, function (i, e) { var d = RSJ.duracion(e); if (d !== null) (porMat[e.jur + "|" + e.mat] = porMat[e.jur + "|" + e.mat] || []).push(d); });
  var fm = 9;
  $.each(["Materia (jurisdicción)", "Concluidos con fechas", "Duración habitual (días)"], function (c, t) { h.celda(fm, 3 + c, t, E.cab); });
  $.each($.map(porMat, function (l, k) { return { k: k, l: l }; }).sort(function (a, b) { return b.l.length - a.l.length; }), function (i, x) {
    var p = x.k.split("|"), cebra = i % 2 === 1;
    h.celda(fm + 1 + i, 3, RSJ.txtMat(p[0], p[1]) + " (" + RSJ.txtJur(p[0]) + ")", cebra ? E.etqCebra : E.etq);
    h.celda(fm + 1 + i, 4, x.l.length, cebra ? E.numCebra : E.num);
    h.celda(fm + 1 + i, 5, Math.round(RSJ.mediana(x.l)), cebra ? E.numCebra : E.num);
  });
  RSJ.xlNotas(h, Math.max(f, fm + 1 + Object.keys(porMat).length) + 1);

  RSJ.descargarLibro(libro, "Resumen" + (txtF.length ? " (filtrado)" : ""), $("#descargar"));
}

/* ---------------- Inicio ---------------- */
// Al cargar la página: se conectan los botones y selectores, se piden los datos y, cuando llegan, se pinta todo
$(function () {
  // Se abre sin filtros, salvo los estados que se eligieran antes (aquí o en el detalle): ver más abajo, al llegar los datos
  filtros = {};

  $("#evoTipo").on("click", "button", function () {
    $(this).addClass("activo").siblings().removeClass("activo");
    evoTipo = $(this).data("v");
    pintarEvolucion();
  });
  // Etiquetas de filtros activos y “Quitar todos”; botón “Ver detalle” de la cabecera (cargar_pagina está en /rsj/index.jsp)
  $("#activos")
    .on("click", ".chip", function () { delete filtros[$(this).data("k")]; pintarTodo(); })
    .on("click", "#limpiar", function () { filtros = {}; pintarTodo(); });
  $("#ver_detalle").on("click", function () { cargar_pagina(2); });   // el detalle se abre con los mismos estados
  $("#descargar").on("click", descargarExcel);
  // Si cambia el ancho de la ventana y no se ha desplazado la evolución, se recalculan los años que caben
  var anchoPrevio = $(window).width(), tAncho;
  $(window).on("resize", function () {
    clearTimeout(tAncho);
    tAncho = setTimeout(function () {
      if (RSJ.datos && !ventanaEvo && $(window).width() !== anchoPrevio) { anchoPrevio = $(window).width(); pintarEvolucion(); }
    }, 200);
  });

  RSJ.cabeceraFija();
  RSJ.revelar();

  // Datos sin textos (el resumen no necesita demandantes, demandados ni asuntos: la carga es mucho más rápida).
  // Si se viene del detalle, se reutilizan los que ya tiene el navegador (RSJ.memoria en comun.js).
  RSJ.cargar(false).done(function () {
    // Con el resumen ya pintado, se piden en segundo plano los datos del detalle: “Ver detalle” se abre al momento
    setTimeout(RSJ.precargar, RSJ_CONFIG.esperaPrecarga);
    var est = RSJ.estadosGuardados();
    if (est.length) filtros.est = est;
    crearSelectores();
    $("#n_situacion").text("\"En trámite\": todos los estados salvo " + $.map(RSJ_CONFIG.estadosConcluidos, function (c) { return "\"" + RSJ.txtEst(c) + "\""; }).join(", ") + ", que cuentan como concluidos.");
    $("#n_generado").text("Los datos se cargan cada noche desde el registro. Consultados el " + RSJ.datos.generado + ".");
    $("#n_duracion").text("\"Duración\": días desde la fecha de inicio hasta la de fin, solo de los expedientes concluidos que tienen las dos. No se tienen en cuenta " +
      "las fechas anteriores a " + RSJ_CONFIG.fechaMinima.substr(0, 4) + ", los fines posteriores a hoy ni los anteriores al inicio (hay años mal tecleados en el registro). " +
      "\"Duración habitual\" es la mediana: la mitad de los expedientes acabó antes y la otra mitad, después (unos pocos expedientes larguísimos no la alteran, como pasaría con la media). En \"Entradas y salidas\", los finalizados se cuentan por el año de su fecha de fin.");
    pintarTodo();
  });
});
