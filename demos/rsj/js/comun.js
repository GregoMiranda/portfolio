/* =====================================================================================
   Registro de Servicios Jurídicos (RSJ) - funciones comunes al resumen y al detalle.
   - RSJ.cargar(): pide los datos a datos.jsp y los deja en RSJ.exp (una lista de expedientes como objetos).
   - Nombres de jurisdicción, materia, estado y letrado a partir de sus códigos.
   - Filtros comunes (año, jurisdicción, materia, letrado, estado, situación).
   - Formato de números y fechas, y piezas del Excel (cabecera con logo, filas, notas).
   La configuración (textos, colores, estados concluidos...) está en js/config.js.
   ===================================================================================== */

var RSJ = {
  datos: null,      // JSON tal cual llega de datos.jsp
  exp: [],          // expedientes: { id, num, anyo, rec, let, jur, mat, est, cua, sub, fini, ffin, dte, ddo, asu, doc, dtes, ddos, ndoc }
  charts: {}        // gráficas ECharts ya creadas (para redimensionarlas)
};

/* ---------------- Carga de datos ---------------- */
// Los datos pedidos se recuerdan en window.RSJ_MEMORIA, que sobrevive al cambio entre resumen y detalle (las dos páginas se
// cargan dentro de /rsj/index.jsp y este fichero se vuelve a ejecutar cada vez): { t: momento, textos: true|false, p: petición }.
// Así, pasar del resumen al detalle (precargado con RSJ.precargar) o del detalle al resumen no vuelve a descargar nada.
// Caduca a los RSJ_CONFIG.minutosMemoria minutos.
RSJ.memoria = function (textos) {
  var m = window.RSJ_MEMORIA;
  if (!m || Date.now() - m.t > RSJ_CONFIG.minutosMemoria * 60000) return null;
  return m.textos || !textos ? m : null;   // los datos con textos sirven también para el resumen
};
RSJ.pedir = function (textos) {
  var url = RSJ_CONFIG.carpeta + "datos.jsp" + (textos ? "" : "?textos=no");
  var m = { t: Date.now(), textos: !!textos, p: $.getJSON(url) };
  // Si la petición falla, se olvida (la siguiente vez se vuelve a pedir)
  m.p.fail(function () { if (window.RSJ_MEMORIA === m) window.RSJ_MEMORIA = null; });
  window.RSJ_MEMORIA = m;
  return m;
};
// Pide en segundo plano los datos con textos (los del detalle) si no están ya. La llama el resumen cuando ha terminado de pintarse.
RSJ.precargar = function () { if (!RSJ.memoria(true)) RSJ.pedir(true); };

// textos = false: sin demandantes, demandados ni asunto (el resumen no los necesita y la carga es mucho más rápida)
RSJ.cargar = function (textos) {
  RSJ.cargando(true);
  var m = RSJ.memoria(textos) || RSJ.pedir(textos);
  return m.p
    .done(function (d) {
      RSJ.datos = d;
      // Cada expediente llega como lista (para que el JSON pese menos); aquí se convierte en objeto con nombres claros
      RSJ.exp = $.map(d.exp, function (r) {
        return { id: r[0], num: r[1], anyo: r[2], rec: r[3], let: r[4], jur: r[5], mat: r[6], est: r[7],
                 cua: r[8] === "" || r[8] === null ? null : r[8],   // cuantía: null si no está registrada
                 sub: r[9] || "",                                   // código de submateria (dentro de su jurisdicción y materia)
                 fini: r[10] || "", ffin: r[11] || "",               // fechas de inicio y de fin, "aaaa-mm-dd" ("" si no hay)
                 dte: r[12] || "", ddo: r[13] || "", asu: r[14] || "",
                 doc: r[15] ? RSJ_CONFIG.urlDocumentos + r[15] : "",    // dirección de sus documentos en ABC (sólo en el detalle)
                 // Demandantes y demandados uno a uno (sólo en el detalle): [{ n: nombre, p: true si es el principal }, ...]
                 dtes: RSJ.listaPartes(r[16]), ddos: RSJ.listaPartes(r[17]),
                 ndoc: r[18] || 0 };                                // documentos (actos) del expediente, sólo en el detalle
      });
    })
    .fail(function () { $(".aviso-error").show(); })
    .always(function () { RSJ.cargando(false); });
};

// Lista de partes tal como llega de datos.jsp ([[nombre, "X" | ""], ...] o nada en el resumen) -> [{ n, p }, ...]
RSJ.listaPartes = function (l) { return $.map(l || [], function (a) { return { n: a[0], p: a[1] === "X" }; }); };

// Muestra (si = true) u oculta la animación de “cargando” que tapa la página mientras llegan los datos
RSJ.cargando = function (si) {
  if (si) { $("#cuerpo").css({ "z-index": 999999, "height": "100%", "background-color": "rgba(255,255,255,0.6)" }); $(".preloader-animation").css("display", "inline-block"); }
  else    { $("#cuerpo").css({ "z-index": -1, "height": 0, "background-color": "rgba(0,0,0,0)" }); $(".preloader-animation").css("display", "none"); }
};

/* ---------------- Nombres a partir de los códigos ---------------- */
// "PENDIENTE DE DOCUMENTACIÓN O EXPTE." -> "Pendiente de documentación o expte."  (las siglas de config.js se respetan)
RSJ.bonito = function (s) {
  if (!s) return "";
  var t = String(s).toLowerCase().replace(/(^|[\s\/(-])([a-záéíóúñü.]+)/g, function (todo, sep, pal) {
    return RSJ_CONFIG.siglas.indexOf(pal.toUpperCase()) >= 0 ? sep + pal.toUpperCase() : sep + pal;
  });
  return t.charAt(0).toUpperCase() + t.substr(1);
};

// Nombre legible de cada código (si un código no está en su tabla, se muestra el propio código)
RSJ.txtJur = function (cod) { var t = RSJ.datos.jur[cod]; return t ? RSJ.bonito(t) : (cod || "Sin jurisdicción"); };
RSJ.txtMat = function (jur, mat) { var t = RSJ.datos.mat[jur + "|" + mat]; return t ? RSJ.bonito(t) : (mat ? "Materia " + mat : "Sin materia"); };
// Submateria: la de D_RSJ_PTH_SUBMATERIAS con la misma jurisdicción, materia y submateria. Si no está con esa jurisdicción, la
// de la misma materia y submateria en otra (en diciembre de 2026 la tabla trae "CI" como jurisdicción de las submaterias de
// Personal, que en los expedientes son "CO"); si tampoco, el código. Vacío si el expediente no tiene submateria.
RSJ.txtSub = function (jur, mat, sub) {
  if (!sub) return "";
  var d = RSJ.datos.sub || {}, t = d[jur + "|" + mat + "|" + sub];
  if (!t) for (var k in d) if (k.split("|").slice(1).join("|") === mat + "|" + sub) { t = d[k]; break; }
  return t ? RSJ.bonito(t) : sub;
};
RSJ.txtEst = function (cod) { var t = RSJ.datos.est[cod]; return t ? RSJ.bonito(t) : "Estado " + cod; };
// Letrado: nombre si está en D_RSJ_PTH_LETRADOS; si no, sólo sus iniciales (letrados antiguos)
RSJ.txtLet = function (ini) { var l = RSJ.datos.let[ini]; return l && l[0] ? RSJ.nombrePropio(l[0]) + " (" + ini + ")" : ini || "Sin letrado"; };
// "JOSE LUIS DE LA FUENTE" -> "Jose Luis de la Fuente"
RSJ.nombrePropio = function (s) {
  return String(s).toLowerCase().replace(/(^|[\s-])([a-záéíóúñü])([a-záéíóúñü]*)/g, function (t, sep, ini, resto) {
    return sep + (["de", "del", "la", "las", "los", "y"].indexOf(ini + resto) >= 0 && sep ? ini : ini.toUpperCase()) + resto;
  });
};

// Recurso: en el registro, varios recursos van en el mismo texto separados por “;”, “:” o “,” (y a veces con uno de
// ellos sobrante al final). partesRecurso -> lista de textos; htmlRecurso -> uno por línea (lista sin viñetas) si son varios.
// - No se parte dentro de paréntesis: “449/95 (SE ACUMULAN:663/95,533/96)” es un solo recurso.
// - Un trozo sin ninguna cifra no es un recurso, sino una etiqueta del de al lado: “PSS: 22/2023”, “CASACION: Pieza 6038/98”
//   o “19/2016 TSJ, Apelacion pieza separada” quedan enteros.
RSJ.partesRecurso = function (s) {
  var txt = String(s || ""), trozos = [], seps = [], ini = 0, par = 0, i, c;
  for (i = 0; i < txt.length; i++) {
    c = txt.charAt(i);
    if (c === "(") par++;
    else if (c === ")") par = Math.max(0, par - 1);
    else if (par === 0 && (c === ";" || c === ":" || c === ",")) { trozos.push(txt.substring(ini, i)); seps.push(c); ini = i + 1; }
  }
  trozos.push(txt.substring(ini));
  var l = [], pendiente = "";
  for (i = 0; i < trozos.length; i++) {
    var t = $.trim(trozos[i]);
    if (t === "") continue;
    if (!/[0-9]/.test(t)) {   // etiqueta: con “:” detrás (o si es la primera) va con el siguiente; si no, con el de antes
      if (seps[i] === ":" || !l.length) pendiente += t + (seps[i] || "") + " "; else l[l.length - 1] += seps[i - 1] + " " + t;
      continue;
    }
    l.push(pendiente + t);
    pendiente = "";
  }
  if (pendiente) l.push($.trim(pendiente).replace(/[;:,]$/, ""));
  return l;
};
RSJ.htmlRecurso = function (s) {
  // Hay recursos con trozos largos sin espacios, p. ej. “(1007,1009,1011,1012)SUPLICACION”: se permite el salto de línea
  // tras cada coma y cada paréntesis de cierre para que, si no caben, no se corte ninguna palabra por la mitad
  function cortes(x) { return RSJ.esc(x).replace(/([,)])(?=\S)/g, "$1<wbr>"); }
  var l = RSJ.partesRecurso(s);
  return l.length > 1 ? '<ul class="lista-rec">' + $.map(l, function (x) { return '<li>' + cortes(x) + '</li>'; }).join("") + '</ul>'
                      : cortes(l.length ? l[0] : "");
};

// Situación del expediente según RSJ_CONFIG.estadosConcluidos
RSJ.concluido = function (e) { return RSJ_CONFIG.estadosConcluidos.indexOf(e.est) >= 0; };
RSJ.txtSit = function (e) { return RSJ.concluido(e) ? "Concluido" : "En trámite"; };

// Lista de grupos para las gráficas apiladas y el Excel: cada jurisdicción con expedientes, primero las de config.js en su orden
RSJ.gruposJur = function () {
  var codigos = $.map(RSJ_CONFIG.jurisdicciones, function (j) { return j.cod; });
  $.each(RSJ.exp, function (i, e) { if (codigos.indexOf(e.jur) < 0) codigos.push(e.jur); });
  return $.map(codigos, function (cod) {
    var hay = RSJ.exp.some(function (e) { return e.jur === cod; });
    return hay ? { cod: cod, txt: RSJ.txtJur(cod), color: RSJ.colorJur(cod) } : null;
  });
};
// Color de una jurisdicción: el de config.js
RSJ.colorJur = function (cod) {
  var j = $.grep(RSJ_CONFIG.jurisdicciones, function (x) { return x.cod === cod; })[0];
  return j ? j.color : RSJ_CONFIG.colorSinAsignar;
};

/* ---------------- Filtros comunes ----------------
   Cada filtro es una LISTA de códigos (se puede elegir más de un valor):
   f = { anyo: ["2024", "2025"], jur: ["CO"], mat: ["CO|PE"], let: ["JLA", "MMA"], est: ["11", "15"], dur: ["1", "2"] }
   (dur: tramos de duración de RSJ_CONFIG.tramosDuracion; solo se elige pulsando su gráfica del resumen)
   Un filtro que falte o con la lista vacía no filtra. */
RSJ.FILTROS_LISTA = ["anyo", "jur", "mat", "let", "est", "dur"];

// Código de un expediente para cada filtro
RSJ.codigo = function (e, k) {
  if (k === "mat") return e.jur + "|" + e.mat;
  if (k === "est") return String(e.est);
  if (k === "dur") return RSJ.tramoDuracion(e);
  return e[k];
};

// ¿Cumple el expediente e los filtros f? excepto: un filtro que no se tiene en cuenta
RSJ.pasa = function (e, f, excepto) {
  for (var i = 0; i < RSJ.FILTROS_LISTA.length; i++) {
    var k = RSJ.FILTROS_LISTA[i];
    if (k !== excepto && f[k] && f[k].length && f[k].indexOf(RSJ.codigo(e, k)) < 0) return false;
  }
  return true;
};
// Expedientes que cumplen los filtros f. excepto: un filtro que se ignora (cada gráfica ignora el suyo, ver js/resumen.js)
RSJ.filtrar = function (f, excepto) { return RSJ.exp.filter(function (e) { return RSJ.pasa(e, f, excepto); }); };

// Pone o quita un valor de un filtro de lista (lo que hace pulsar un elemento de una gráfica)
RSJ.alternar = function (f, k, v) {
  var l = (f[k] || []).slice(), i = l.indexOf(v);
  if (i >= 0) l.splice(i, 1); else l.push(v);
  if (l.length) f[k] = l; else delete f[k];
};

// Nombre legible de cada filtro (chips y cabecera del Excel)
RSJ.NOMBRE_FILTRO = { anyo: "Año", jur: "Jurisdicción", mat: "Materia", let: "Letrado", est: "Estado", dur: "Duración" };
// Texto de UN valor: txtValor("jur", "CO") -> "Contencioso-administrativo"
RSJ.txtValor = function (k, v) {
  if (k === "jur") return RSJ.txtJur(v);
  if (k === "mat") { var p = v.split("|"); return RSJ.txtMat(p[0], p[1]) + " (" + RSJ.txtJur(p[0]) + ")"; }
  if (k === "let") return RSJ.txtLet(v);
  if (k === "est") return RSJ.txtEst(+v);
  if (k === "dur") { var t = $.grep(RSJ_CONFIG.tramosDuracion, function (x) { return x.cod === v; })[0]; return t ? t.txt : v; }
  return v;
};
// Texto de un filtro completo: un valor -> su nombre; varios -> los nombres separados por comas
RSJ.txtFiltro = function (k, v) {
  return $.isArray(v) ? $.map(v, function (x) { return RSJ.txtValor(k, x); }).join(", ") : RSJ.txtValor(k, v);
};
// ¿Tiene valor el filtro? (lista no vacía)
RSJ.hayFiltro = function (v) { return $.isArray(v) ? v.length > 0 : !!v; };
// Todos los filtros como textos (para la cabecera del Excel): ["Jurisdicción: Laboral", "Letrado: A, B"]
RSJ.textoFiltros = function (f) { return $.map(f, function (v, k) { return RSJ.hayFiltro(v) ? RSJ.NOMBRE_FILTRO[k] + ": " + RSJ.txtFiltro(k, v) : null; }); };

// Los ESTADOS elegidos en la cabecera son lo único que se comparte entre el resumen y el detalle: se guardan en la pestaña
// del navegador (sessionStorage) y cada página se abre con los últimos elegidos. El resto de filtros son de cada página.
// Se pierden al cerrar la pestaña.
RSJ.guardarEstados = function (lista) {
  try { sessionStorage.setItem("rsj_estados", JSON.stringify(lista || [])); } catch (e) { /* navegador sin sessionStorage: no se guarda */ }
};
// Lista de códigos de estado guardada (solo los que siguen existiendo en D_RSJ_PTH_ESTADOS); [] = todos
RSJ.estadosGuardados = function () {
  try {
    var l = JSON.parse(sessionStorage.getItem("rsj_estados") || "[]");
    return $.isArray(l) ? l.filter(function (c) { return RSJ.datos.est.hasOwnProperty(c); }) : [];
  } catch (e) { return []; }
};

// Selector múltiple de ESTADO de la cabecera (resumen y detalle): todos los estados de D_RSJ_PTH_ESTADOS, agrupados en
// “En trámite” y “Concluidos” (según estadosConcluidos de js/config.js). Pulsando el nombre de un grupo se marcan todos los suyos.
// Un estado nuevo en la tabla aparece solo, en el grupo “En trámite” mientras no se añada a estadosConcluidos.
// cuenta(): { código: expedientes } para el número de cada opción; alCambiar(lista): lo que hace la página al cambiar.
RSJ.selectorEstado = function (el, cuenta, alCambiar) {
  var concluido = function (c) { return RSJ_CONFIG.estadosConcluidos.indexOf(+c) >= 0; };
  return new SelectorMultiple({
    el: el, titulo: "Estado", nombre: ["estado", "estados"], todos: "Todos", cuenta: cuenta, alCambiar: alCambiar,
    opciones: Object.keys(RSJ.datos.est)
      .sort(function (a, b) { return (concluido(a) - concluido(b)) || RSJ.txtEst(+a).localeCompare(RSJ.txtEst(+b), "es"); })
      .map(function (c) { return { v: c, txt: RSJ.txtEst(+c), grupo: concluido(c) ? "Concluidos" : "En trámite" }; })
  });
};

/* ---------------- Formato ---------------- */
// Número entero con punto de miles: 23620 -> "23.620"
RSJ.fmt = function (n) { return Math.round(n || 0).toLocaleString("es-ES", { useGrouping: true }); };
// Importe con dos decimales: 702.91 -> "702,91 €" (vacío si no hay cuantía)
RSJ.euros = function (n) {
  if (n === null || n === undefined) return "";
  return n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: true }) + " €";
};
// Importes grandes abreviados para las cifras destacadas: 216.965.295 -> "217,0 M€"
RSJ.eurosCorto = function (n) {
  if (n >= 1e6) return (n / 1e6).toLocaleString("es-ES", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + " M€";
  if (n >= 1e3) return (n / 1e3).toLocaleString("es-ES", { maximumFractionDigits: 0 }) + " mil €";
  return RSJ.fmt(n) + " €";
};
// Fecha "aaaa-mm-dd" -> "dd/mm/aaaa" ("" si no hay)
RSJ.fecha = function (f) { return f ? f.substr(8, 2) + "/" + f.substr(5, 2) + "/" + f.substr(0, 4) : ""; };
// Fecha "aaaa-mm-dd" -> número aaaammdd (para los filtros desde / hasta de la tabla); null si no hay
RSJ.fechaNum = function (f) { return f ? +f.replace(/-/g, "") : null; };
// Duración en días entre la fecha de inicio y la de fin, solo si las dos son creíbles: ninguna anterior a
// RSJ_CONFIG.fechaMinima, el fin no posterior a hoy ni anterior al inicio. Si no, null (en el registro hay años mal tecleados: 0209, 3006...)
// Se calcula una vez por expediente y se guarda en e._dur.
RSJ.duracion = function (e) {
  if (e._dur !== undefined) return e._dur;
  if (!e.fini || !e.ffin || e.fini < RSJ_CONFIG.fechaMinima || e.ffin < e.fini || e.ffin > RSJ.HOY_ISO) return (e._dur = null);
  return e._dur = Math.round((Date.UTC(+e.ffin.substr(0, 4), +e.ffin.substr(5, 2) - 1, +e.ffin.substr(8, 2)) -
                     Date.UTC(+e.fini.substr(0, 4), +e.fini.substr(5, 2) - 1, +e.fini.substr(8, 2))) / 864e5);
};
RSJ.HOY_ISO = (function () { var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; }; return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); })();
// Tramo de duración (cod de RSJ_CONFIG.tramosDuracion) de un expediente; "" si no tiene una duración creíble
RSJ.tramoDuracion = function (e) {
  var d = RSJ.duracion(e);
  if (d === null) return "";
  var t = $.grep(RSJ_CONFIG.tramosDuracion, function (x) { return x.hasta === null || d <= x.hasta; })[0];
  return t ? t.cod : "";
};
// Mediana de una lista de números (null si está vacía)
RSJ.mediana = function (l) {
  if (!l.length) return null;
  var o = l.slice().sort(function (a, b) { return a - b; }), m = o.length >> 1;
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};
// Duración en texto: "45 días", "8 meses", "2,5 años"
RSJ.txtDuracion = function (d) {
  if (d === null || d === undefined) return "";
  if (d < 60) return RSJ.fmt(d) + (d === 1 ? " día" : " días");
  if (d < 730) return RSJ.fmt(d / 30.44) + " meses";
  return (d / 365.25).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " años";
};

// Escapa un texto antes de meterlo en HTML (evita que un < o un & del texto rompa la página)
RSJ.esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
// Fecha de hoy como dd-mm-aaaa (para los nombres de los archivos descargados)
RSJ.hoy = function () { var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; }; return z(d.getDate()) + "-" + z(d.getMonth() + 1) + "-" + d.getFullYear(); };

// Cifra que sube desde 0 hasta su valor (cifras destacadas de la cabecera)
RSJ.contar = function (el, hasta, formato) {
  formato = formato || RSJ.fmt;
  var $el = $(el), desde = +$el.data("valor") || 0, t0 = null, dur = 700;
  $el.data("valor", hasta);
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { $el.text(formato(hasta)); return; }
  function paso(t) {
    if (!t0) t0 = t;
    var k = Math.min(1, (t - t0) / dur), v = desde + (hasta - desde) * (1 - Math.pow(1 - k, 3));
    $el.text(formato(v));
    if (k < 1) requestAnimationFrame(paso);
  }
  requestAnimationFrame(paso);
};

// Gráfica ECharts: se crea una vez y se reutiliza
RSJ.chart = function (id) { if (!RSJ.charts[id]) RSJ.charts[id] = echarts.init(document.getElementById(id)); return RSJ.charts[id]; };

// Botón para descargar la gráfica como PNG con fondo transparente (arriba a la derecha de cada gráfica).
// nombre: lo que muestra la gráfica; filtrado: true si hay filtros (se indica en el nombre del archivo);
// reiniciar: true para añadir también el botón que devuelve la gráfica a su vista inicial
// ojo (opcional): { ver: true|false, alPulsar: function } añade el botón que muestra u oculta los valores sobre la gráfica
// (mismo icono que el resto de cuadros de mando, /plugin_cm/image/eye.png y eye-slash.png)
RSJ.toolbox = function (nombre, filtrado, reiniciar, ojo) {
  var botones = {};
  if (ojo) botones.myValores = { show: true, title: ojo.ver ? "Ocultar los valores" : "Ver los valores", onclick: ojo.alPulsar,
                                 icon: "image://../plugin_cm/image/" + (ojo.ver ? "eye-slash.png" : "eye.png") };
  if (reiniciar) botones.restore = { show: true, title: "Reiniciar la gráfica" };
  botones.saveAsImage = { show: true, title: "Descargar PNG", type: "png", pixelRatio: 2, backgroundColor: "rgba(0,0,0,0)",
                          name: (RSJ_CONFIG.titulo + " - " + nombre + (filtrado ? " (filtrado)" : "") + " - " + RSJ.hoy()).replace(/[\\/:*?"<>|]/g, "") };
  return { show: true, right: 0, top: 0, itemSize: 14, itemGap: 12, iconStyle: { borderColor: "#3e803c" },
           emphasis: { iconStyle: { borderColor: "#800080" } }, feature: botones };
};

// Gráfica de barras horizontales que filtra al pulsar (resúmenes de expedientes y de documentos). op:
//   id: <div> de la gráfica (su bloque da el título del PNG) · items: [{ k: código, txt: nombre, n: número, color }]
//   sel: códigos elegidos (el resto se atenúa) · serie: qué se cuenta ("expedientes", "documentos"…) · filtrado: hay filtros
//   alPulsar(item): lo que hace pulsar una barra · vacio: texto sin datos
//   anchoEtiqueta (opcional): ancho en px de los nombres (240); los más largos se parten en varias líneas ·
//   texto(item) (opcional): HTML del recuadro al pasar el ratón · etiqueta(n) (opcional): cifra al final de la barra
RSJ.barras = function (op) {
  var id = op.id, items = op.items, sel = op.sel || [];
  // Los nombres no se recortan: los largos se parten en varias líneas dentro de un ancho fijo (anchoEtiqueta px).
  // Cada barra tiene 26 px de alto y algo más si su nombre ocupa más de una línea (unos 6 px por letra, 14 px por línea)
  var ancho = op.anchoEtiqueta || 240, porLinea = Math.floor(ancho / 6.2);
  var alto = items.reduce(function (s, x) { return s + Math.max(26, Math.ceil(String(x.txt).length / porLinea) * 14 + 10); }, 0);
  $("#" + id).css("height", Math.max(160, alto + 36));
  RSJ.chart(id).resize();
  var titulo = $.trim($("#" + id).closest("section").find(".bloque-titulo")[0].childNodes[0].nodeValue);
  RSJ.chart(id).setOption({
    animationDuration: 600,
    toolbox: RSJ.toolbox(titulo, op.filtrado),
    grid: { left: 24, right: 56, top: 26, bottom: 6, containLabel: true },
    tooltip: {
      trigger: "item", confine: true, textStyle: { fontSize: 11 },
      formatter: function (p) {
        var x = items[p.dataIndex];
        return p.marker + RSJ.esc(p.name) + (op.texto ? '<div style="margin-top:3px">' + op.texto(x) + '</div>' : ": <b>" + RSJ.fmt(p.value) + "</b> " + op.serie) +
               '<div style="color:#888;font-size:10px;margin-top:3px">Pulse para ' + (sel.indexOf(x.k) >= 0 ? "quitarlo del filtro" : sel.length ? "añadirlo al filtro" : "filtrar") + '</div>';
      }
    },
    xAxis: { type: "value", show: false },
    yAxis: { type: "category", inverse: true, data: items.map(function (x) { return x.txt; }),
             axisTick: { show: false }, axisLine: { show: false },
             axisLabel: { fontSize: 11, color: "#3d4a30", width: ancho, overflow: "break", lineHeight: 14 } },
    series: [{
      type: "bar", barMaxWidth: 22, barCategoryGap: "28%",
      data: items.map(function (x) {
        return { value: x.n, itemStyle: { color: x.color, borderRadius: [0, 4, 4, 0], opacity: sel.length && sel.indexOf(x.k) < 0 ? 0.3 : 1 } };
      }),
      label: { show: true, position: "right", fontSize: 11, color: "#495534", fontWeight: "bold", formatter: function (p) { return (op.etiqueta || RSJ.fmt)(p.value); } }
    }]
  }, true);
  if (!items.length) RSJ.chart(id).setOption({ title: { text: op.vacio || "Sin datos con estos filtros", left: "center", top: "middle", textStyle: { fontSize: 12, color: "#6b6b6b", fontWeight: "normal", fontStyle: "italic" } } });
  RSJ.chart(id).off("click").on("click", function (p) { op.alPulsar(items[p.dataIndex]); });
};

// Las páginas se cargan dentro de #ajaxContent (index.jsp), que es quien tiene la barra de desplazamiento:
// las tablas (js/tabla.js) suben a la vista desplazando ese contenedor, descontando la cabecera fija.
// En “Todos”, la tabla pinta más filas al acercarse al final de #ajaxContent (no de la ventana)
Tabla.raiz = function () { return document.getElementById("ajaxContent"); };
Tabla.irA = function (y, soloSiSube) {
  var $c = $("#ajaxContent");
  if (!$c.length) { $("html, body").animate({ scrollTop: y }, 300); return; }
  var destino = Math.max(0, $c.scrollTop() + y - $c.offset().top - ($("#fijo").outerHeight() || 0) - 8);
  if (soloSiSube && $c.scrollTop() <= destino) return;
  $c.animate({ scrollTop: destino }, 300);
};

/* ---------------- Excel (js/excel.js; mismo estilo que el cuadro de Transparencia) ---------------- */
RSJ.XL = { verde: "3E803C", gris: "6B6B6B", cebra: "F7F9F2" };
RSJ.XL_EST = {
  titulo:   { b: true, sz: 15, color: RSJ.XL.verde },
  periodo:  { sz: 10, color: RSJ.XL.gris },
  linea:    { borde: "linea" },
  seccion:  { b: true, sz: 12, color: RSJ.XL.verde },
  cab:      { b: true, color: "FFFFFF", fondo: RSJ.XL.verde, borde: "fino", h: "center", ajustar: true },
  etq:      { borde: "fino", ajustar: true },
  num:      { borde: "fino", num: true, h: "right" },
  dec:      { borde: "fino", num: 2, h: "right" },
  etqCebra: { borde: "fino", fondo: RSJ.XL.cebra, ajustar: true },
  numCebra: { borde: "fino", num: true, h: "right", fondo: RSJ.XL.cebra },
  decCebra: { borde: "fino", num: 2, h: "right", fondo: RSJ.XL.cebra },
  // Celda “Parte” de la hoja “Demandantes y demandados” del detalle: verde los demandantes, morado los demandados
  demandante: { borde: "fino", b: true, color: "2E6B2C", fondo: "E3F0E2", h: "center" },
  demandado:  { borde: "fino", b: true, color: "800080", fondo: "F6ECF6", h: "center" },
  nota:     { i: true, sz: 9, color: RSJ.XL.gris },
  notaTit:  { b: true, sz: 9, color: RSJ.XL.gris }
};

// Libro de Excel vacío con título, autor y pie de página
RSJ.nuevoLibro = function () {
  return new LibroExcel({ titulo: RSJ_CONFIG.titulo, autor: RSJ_CONFIG.organismo, pie: RSJ_CONFIG.unidad + " · " + RSJ_CONFIG.servicio + " · " + RSJ_CONFIG.organismo });
};

// Cabecera de cada hoja: logo, título, fuente y filtros aplicados. Devuelve la fila donde empiezan los datos.
RSJ.xlCabecera = function (h, ncols, titulo, filtros) {
  var E = RSJ.XL_EST;
  h.alto(0, 18).alto(1, 18).alto(2, 18);
  h.rango(3, 0, ncols - 1, E.linea).alto(3, 6);
  h.celda(5, 0, titulo, E.titulo).alto(5, 22);
  var sep = { t: "  ›  ", sz: 9, color: "8FB08E" };
  h.celda(6, 0, [
    { t: "Fuente: ", sz: 9, color: RSJ.XL.gris },
    { t: RSJ_CONFIG.unidad, b: true, sz: 9, color: RSJ.XL.verde }, sep,
    { t: RSJ_CONFIG.servicio, b: true, sz: 9, color: RSJ.XL.verde }, sep,
    { t: RSJ_CONFIG.titulo, sz: 9, color: "556B2F" }, sep,
    { t: RSJ_CONFIG.organismo, i: true, sz: 9, color: "6B6B6B" }
  ], {});
  h.celda(7, 0, filtros.length ? "Filtros: " + filtros.join(" · ") : "Sin filtros: todos los expedientes", E.periodo);
  return 9;
};

// Filas de datos con bandas alternas. decimales: índices de columna que llevan dos decimales (importes)
RSJ.xlFilas = function (h, f, filas, decimales) {
  var E = RSJ.XL_EST;
  decimales = decimales || [];
  $.each(filas, function (i, fila) {
    var cebra = i % 2 === 1;
    $.each(fila, function (c, v) {
      var est = typeof v !== "number" ? (cebra ? E.etqCebra : E.etq)
              : decimales.indexOf(c) >= 0 ? (cebra ? E.decCebra : E.dec) : (cebra ? E.numCebra : E.num);
      h.celda(f + i, c, v, est);
    });
  });
  return f + filas.length;
};

// Nota metodológica al final de cada hoja. Devuelve la fila siguiente.
RSJ.xlNotas = function (h, f) {
  var E = RSJ.XL_EST;
  h.celda(f++, 0, "Nota metodológica", E.notaTit);
  $.each([
    "En trámite y concluidos: “Concluido” incluye los estados " + $.map(RSJ_CONFIG.estadosConcluidos, function (c) { return "“" + RSJ.txtEst(c) + "”"; }).join(", ") + "; el resto de estados cuentan como “En trámite”.",
    "Año: año del expediente en el registro. Cuantía: importe reclamado, sólo en los expedientes que lo tienen registrado.",
    "Descargado el " + RSJ.hoy().replace(/-/g, "/") + ". Los datos se cargan cada noche desde el registro; consultados el " + RSJ.datos.generado + "."
  ], function (i, t) { h.celda(f++, 0, "· " + t, E.nota); });
  return f;
};

// Genera el .xlsx y lo descarga. $b: el botón pulsado (muestra un icono girando mientras se genera)
RSJ.descargarLibro = function (libro, nombre, $b) {
  var ico = $b.find("i").first().attr("class");
  $b.prop("disabled", true).find("i").first().attr("class", "fa-solid fa-spinner fa-spin");
  libro.descargar((RSJ_CONFIG.titulo + " - " + nombre + " - " + RSJ.hoy()).replace(/[\\/:*?"<>|]/g, "") + ".xlsx", RSJ_CONFIG.logo)
    .catch(function (err) { if (window.console) console.error(err); $(".aviso-error").text("No ha sido posible generar el Excel.").show(); })
    .then(function () { $b.prop("disabled", false).find("i").first().attr("class", ico); });
};

/* ---------------- Detalles de la página ---------------- */
// Aparición progresiva de los bloques al desplazarse
RSJ.revelar = function () {
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (ents) {
      $.each(ents, function (i, en) { if (en.isIntersecting) { $(en.target).addClass("visible"); io.unobserve(en.target); } });
    }, { root: document.getElementById("ajaxContent"), threshold: 0.05 });
    $(".revelar").each(function () { io.observe(this); });
  } else { $(".revelar").addClass("visible"); }
};

// Sombra bajo la cabecera fija cuando el contenido se ha desplazado
// Con dos umbrales distintos: al pegarse, la cabecera encoge y el contenido sube; con un único umbral eso la despegaba otra
// vez y se quedaba parpadeando. Se pega pasados 90 px y solo se despega al volver arriba del todo.
RSJ.cabeceraFija = function () {
  $("#ajaxContent").on("scroll", function () {
    var $f = $("#fijo"), y = this.scrollTop;
    if (!$f.hasClass("pegado") && y > 90) $f.addClass("pegado");
    else if ($f.hasClass("pegado") && y < 5) $f.removeClass("pegado");
  });
};

/* ---------------- Ir a otra página y volver tal como se dejó ----------------
   RSJ.irConVuelta(4, "cobe=123", extra): antes de cambiar de página guarda en la pestaña (sessionStorage) dónde estaba esta
   (desplazamiento y lo que pase la página en extra: filtros, estado de la tabla...) y avisa a la otra de quién la llama (;de=N).
   La otra página ofrece “Volver” con RSJ.volver(N), y esta, al cargarse, recoge lo guardado con RSJ.recuperar(). */
RSJ.PAGINA = +((/[?&]codigo=(\d+)/.exec(location.search) || [0, 1])[1]);
RSJ.NOMBRE_PAGINA = { 1: "Resumen de expedientes", 2: "Detalle de expedientes", 3: "Resumen de documentos", 4: "Detalle de documentos" };
RSJ.VOLVER_A = { 1: "Volver al resumen de expedientes", 2: "Volver al detalle de expedientes", 3: "Volver al resumen de documentos", 4: "Volver a los documentos por fechas" };
RSJ.irConVuelta = function (codigo, consulta, extra) {
  try { sessionStorage.setItem("rsj_estado_" + RSJ.PAGINA, JSON.stringify({ y: $("#ajaxContent").scrollTop(), extra: extra || null })); } catch (e) { /* sin sessionStorage */ }
  cargar_pagina(codigo, (consulta ? consulta + ";" : "") + "de=" + RSJ.PAGINA);   // en /rsj/index.jsp
};
RSJ.volver = function (codigo) {
  try { sessionStorage.setItem("rsj_volviendo", String(codigo)); } catch (e) { /* sin sessionStorage */ }
  cargar_pagina(codigo);
};
// Lo guardado al salir de esta página, solo si se vuelve con “Volver” (null si se entra desde el menú). Se usa una vez.
RSJ.recuperar = function () {
  try {
    if (sessionStorage.getItem("rsj_volviendo") !== String(RSJ.PAGINA)) return null;
    sessionStorage.removeItem("rsj_volviendo");
    var e = JSON.parse(sessionStorage.getItem("rsj_estado_" + RSJ.PAGINA) || "null");
    sessionStorage.removeItem("rsj_estado_" + RSJ.PAGINA);
    return e;
  } catch (ex) { return null; }
};
// Vuelve al desplazamiento guardado cuando la página ya está pintada
// (otra vez al poco: la cabecera fija encoge al pegarse y las cifras animadas pueden mover la altura de la página)
RSJ.recuperarScroll = function (e) {
  if (!e) return;
  var ir = function () { $("#ajaxContent").scrollTop(e.y || 0); };
  setTimeout(ir, 60); setTimeout(ir, 450);
};

/* ---------------- Recuadro con el texto completo ----------------
   Sustituye al recuadro nativo del navegador (title) en los elementos con data-globo="texto": botones de la tabla y
   píldoras “+3” de demandantes y demandados (cada línea del texto, una línea del recuadro). Es solo una ayuda: todo lo que
   enseña está también en la tabla o en la ficha. */
RSJ.globo = function () {
  if (RSJ._globo) return;
  var $g = RSJ._globo = $('<div class="globo" role="tooltip" hidden></div>').appendTo("body");
  var ocultar = function () { $g.prop("hidden", true); };
  $(document)
    .on("mouseenter focusin", "[data-globo]", function () {
      var el = this, t = el.getAttribute("data-globo");
      $g.text(t).prop("hidden", false);
      var r = el.getBoundingClientRect(), w = $g.outerWidth(), h = $g.outerHeight();
      var x = Math.max(8, Math.min(r.left, window.innerWidth - w - 8));
      var y = r.bottom + 6 + h > window.innerHeight ? r.top - h - 6 : r.bottom + 6;
      $g.css({ left: x, top: Math.max(8, y) });
    })
    .on("mouseleave focusout", "[data-globo]", ocultar);
  $("#ajaxContent").on("scroll", ocultar);
};
$(RSJ.globo);

// Al cambiar el tamaño de la ventana, las gráficas se ajustan a su nuevo ancho
$(window).on("resize", function () {
  clearTimeout(RSJ._t);
  RSJ._t = setTimeout(function () { $.each(RSJ.charts, function (k, c) { c.resize(); }); }, 120);
});
