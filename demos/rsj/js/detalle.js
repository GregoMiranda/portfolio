/* =====================================================================================
   Registro de Servicios Jurídicos - Detalle de expedientes (detalle/index.jsp).
   Una sola petición a datos.jsp (con textos); la tabla (js/tabla.js) filtra, ordena, busca y exporta en el navegador.

   Cómo está organizado:
     estados          -> filtro de la cabecera: lista de códigos de estado ([] = todos)
     COLUMNAS         -> columnas de la tabla: para añadir, quitar o reordenar columnas sólo hay que tocar esta lista
     pintarFicha()    -> ficha que se despliega al pulsar un expediente
     pintarCifras()   -> las cuatro cifras de arriba (siempre de lo que se ve en la tabla)
     excelTabla()     -> Excel con todos los expedientes filtrados y los textos completos

   Hay dos niveles de filtro:
     1) El “Estado” de la cabecera decide qué expedientes entran en la tabla (función base()).
     2) Dentro de la tabla, la búsqueda y los filtros de columna (los gestiona js/tabla.js por su cuenta).
   Para añadir una columna, ver LEEME.md, apartado 4.
   ===================================================================================== */

var estados = [];              // estados elegidos en la cabecera (códigos, como texto); [] = todos
var selEstado = null;          // selector múltiple de estado de la cabecera (js/selector.js)
var tabla = null;              // la tabla principal (objeto Tabla de js/tabla.js), se crea al llegar los datos

/* ---------------- Columnas de la tabla ----------------
   k: identificador · t: título · val(e): valor para ordenar · txt(e): texto (filtros, búsqueda y Excel) · html(e): cómo se pinta
   filtro: false = sin botón de filtro · filtro: "texto" = se filtra escribiendo parte del texto (lupa) · excel: false = no sale en el Excel · cls: clases CSS de la celda
   filtro: "fechas" / "importes" = desde / hasta (con num(e): la fecha como aaaammdd o el importe; null si no tiene)
   ancho: ancho de la columna en el Excel · dec: Excel con dos decimales · xl(e): valor exacto para el Excel
   (tabla completa de opciones en LEEME.md, apartado 4.a) */

// Estado del expediente como etiqueta: naranja si está en trámite, verde si está concluido
function badgeEstado(e) { return '<span class="sit ' + (RSJ.concluido(e) ? "concluido" : "tramite") + '">' + RSJ.esc(RSJ.txtEst(e.est)) + '</span>'; }
// Texto de una celda, entero (nunca cortado). Los textos largos de verdad (el asunto) no van en una columna
// sino en la línea de abajo de la fila (bajo: true), para que la tabla no se convierta en un bloque de texto estrecho.
function recorte(s) { return '<div class="recorte">' + RSJ.esc(s) + '</div>'; }
// Celda de demandantes o demandados: el primero de la lista y una píldora “+N”; al pasar el ratón por ella, todos, uno por línea.
// Si el expediente no tiene lista (D_RSJ_PTH_DEMANDANTES/DEMANDADOS), el texto de siempre, entero.
function celdaPartes(lista, texto) {
  if (!lista.length) return recorte(texto);
  var todos = $.map(lista, function (x, i) { return (i + 1) + ". " + x.n; }).join("\n");
  return '<div class="partes-celda"><span class="recorte">' + RSJ.esc(lista[0].n) + '</span>' +
         (lista.length > 1 ? '<span class="partes-mas" tabindex="0" data-globo="' + RSJ.esc(todos) + '">+' + RSJ.fmt(lista.length - 1) + '</span>' : '') + '</div>';
}
// Demandantes o demandados en la hoja “Expedientes” del Excel: en una sola línea, separados por “; ”, para que el autofiltro de
// Excel trate bien la celda. Sin lista, el texto de siempre. (Para filtrar por persona está la hoja “Demandantes y demandados”.)
function xlPartes(lista, texto) {
  return lista.length ? $.map(lista, function (x) { return x.n; }).join("; ") : texto;
}
// Carpeta que abre los documentos del expediente en ABC, en otra pestaña
function enlaceDocumentos(e, conTexto) {
  if (!e.doc) return "";
  return '<a class="docs-abc' + (conTexto ? ' btn-ficha' : '') + '" href="' + RSJ.esc(e.doc) + '" target="_blank" rel="noopener" data-globo="Abrir sus documentos electrónicos en ABC (otra pestaña)">' +
         '<i class="fa-solid fa-folder-open"></i>' + (conTexto ? ' Documentos (ABC)' : '') + '</a>';
}
// Columna de fecha ("aaaa-mm-dd" en el campo k): se ve dd/mm/aaaa, se ordena por fecha y se filtra desde / hasta con calendario
function colFecha(k, t) {
  return { k: k, t: t, cls: "una-linea", filtro: "fechas", ancho: 12,
           val: function (e) { return e[k]; }, txt: function (e) { return RSJ.fecha(e[k]); }, num: function (e) { return RSJ.fechaNum(e[k]); } };
}

// Columnas en el orden en que se ven. Cada una: cómo se ordena (val), qué texto tiene (txt) y cómo se pinta (html)
var COLUMNAS = [
  // Documentos del expediente: una columna por origen, cada una con su icono.
  // Doc: documentos del registro, con su número; abre el detalle de documentos de este expediente. Ordena por ese número.
  // ABC: documentos electrónicos de CEX, en otra pestaña. Cuando llegue otro origen (RDF), otra columna igual que la de ABC.
  { k: "ndoc", t: "Doc", xlT: "Documentos del registro", cls: "c-doc", filtro: false, ancho: 6, val: function (e) { return e.ndoc; }, xl: function (e) { return e.ndoc; },
    html: function (e) {
      return e.ndoc ? '<button type="button" class="ver-actos" data-cobe="' + e.id + '" data-globo="Ver sus ' + RSJ.fmt(e.ndoc) + ' documentos del registro">' +
                      '<i class="fa-solid fa-file-lines"></i><b>' + RSJ.fmt(e.ndoc) + '</b></button>'
                    : '<span class="ver-actos sin-actos" data-globo="Sin documentos en el registro"><i class="fa-solid fa-file-lines"></i><b>0</b></span>';
    } },
  { k: "abc", t: "ABC", cls: "c-doc", filtro: false, ordenable: false, excel: false, ancho: 5, val: function (e) { return e.doc ? 1 : 0; },
    html: function (e) { return enlaceDocumentos(e, false); } },
  { k: "num", t: "Expediente", cls: "izq c-num", filtro: false, ancho: 15, val: function (e) { return e.id; }, txt: function (e) { return e.num; },
    html: function (e) { return RSJ.esc(e.num) + '<i class="fa-solid fa-chevron-down c-abre" aria-hidden="true"></i>'; } },
  { k: "anyo", t: "Año", ancho: 8, val: function (e) { return e.anyo; } },
  colFecha("fini", "F. inicio"),
  colFecha("ffin", "F. fin"),
  // Recurso: si son varios (separados por “;” en el registro), uno por línea (RSJ.htmlRecurso, en js/comun.js)
  { k: "rec", t: "Recurso", cls: "izq c-rec", filtro: "texto", ancho: 18, val: function (e) { return e.rec; }, html: function (e) { return RSJ.htmlRecurso(e.rec); } },
  { k: "jur", t: "Jurisdicción", cls: "izq", ancho: 22, val: function (e) { return RSJ.txtJur(e.jur); },
    html: function (e) { return '<span class="jur"><i style="background:' + RSJ.colorJur(e.jur) + '"></i>' + RSJ.esc(RSJ.txtJur(e.jur)) + '</span>'; } },
  { k: "mat", t: "Materia", cls: "izq c-corta", ancho: 26, val: function (e) { return RSJ.txtMat(e.jur, e.mat); }, html: function (e) { return recorte(RSJ.txtMat(e.jur, e.mat)); } },
  { k: "sub", t: "Submateria", cls: "izq c-corta", ancho: 26, val: function (e) { return RSJ.txtSub(e.jur, e.mat, e.sub); }, html: function (e) { return recorte(RSJ.txtSub(e.jur, e.mat, e.sub)); } },
  { k: "let", t: "Letrado", cls: "izq c-corta", ancho: 24, val: function (e) { return RSJ.txtLet(e.let); }, html: function (e) { return recorte(RSJ.txtLet(e.let)); } },
  { k: "dte", t: "Demandantes", cls: "izq c-texto", filtro: "texto", ancho: 34, val: function (e) { return e.dte; }, html: function (e) { return celdaPartes(e.dtes, e.dte); },
    xl: function (e) { return xlPartes(e.dtes, e.dte); } },
  { k: "ddo", t: "Demandados", cls: "izq c-texto", filtro: "texto", ancho: 34, val: function (e) { return e.ddo; }, html: function (e) { return celdaPartes(e.ddos, e.ddo); },
    xl: function (e) { return xlPartes(e.ddos, e.ddo); } },
  // Asunto: entero, en una línea a todo el ancho bajo la fila (bajo: true, ver js/tabla.js)
  { k: "asu", t: "Asunto", bajo: true, filtro: "texto", ancho: 60, val: function (e) { return e.asu; } },
  { k: "est", t: "Estado", ancho: 26, val: function (e) { return RSJ.txtEst(e.est); }, html: badgeEstado },
  { k: "cua", t: "Cuantía", cls: "der una-linea", filtro: "importes", ancho: 16, dec: true,
    val: function (e) { return e.cua === null ? -1 : e.cua; }, txt: function (e) { return RSJ.euros(e.cua); }, num: function (e) { return e.cua; },
    xl: function (e) { return e.cua === null ? "" : e.cua; } }
];

/* ---------------- Ficha del expediente ---------------- */
// Una casilla del cuadro de datos de la ficha (ancho = true: ocupa las dos columnas)
function dato(titulo, valor, ancho) { return '<div class="dato' + (ancho ? ' ancho' : '') + '"><dt>' + titulo + '</dt><dd>' + valor + '</dd></div>'; }
// Un texto completo con su título (asunto, demandantes, demandados)
function texto(titulo, s) { return '<div class="subtit">' + titulo + '</div><div class="texto-largo">' + (s ? RSJ.esc(s) : "—") + '</div>'; }
// Lista de demandantes o demandados de la ficha: numerada, con el principal marcado. Si son más de PARTES_VISIBLES,
// se ven los primeros y un botón “Ver los N” despliega el resto. Sin lista, el texto de H_RSJ_PTH_EXPEDIENTES.
var PARTES_VISIBLES = 8;
function listaPartes(titulo, icono, lista, texto) {
  if (!lista.length) return '<div class="partes"><div class="subtit">' + titulo + '</div><div class="texto-largo">' + (texto ? RSJ.esc(texto) : "—") + '</div></div>';
  var h = '<div class="partes"><div class="subtit"><span><i class="fa-solid ' + icono + '"></i> ' + titulo + ' <em>' + RSJ.fmt(lista.length) + '</em></span></div><ol>';
  $.each(lista, function (i, x) {
    h += '<li' + (i >= PARTES_VISIBLES ? ' class="oculta"' : '') + '><b>' + (i + 1) + '</b><span>' + RSJ.esc(x.n) + '</span>' +
         (x.p ? '<i class="partes-pri">principal</i>' : '') + '</li>';
  });
  h += '</ol>';
  if (lista.length > PARTES_VISIBLES) h += '<button type="button" class="partes-ver"><i class="fa-solid fa-chevron-down"></i> Ver los ' + RSJ.fmt(lista.length) + '</button>';
  return h + '</div>';
}

// Ficha que se despliega bajo la fila pulsada. js/tabla.js la llama con $c (el hueco donde pintarla) y e (el expediente).
// Para añadir un dato a la ficha: una línea dato("Título", valor) dentro de <dl class="datos-ficha">
function pintarFicha($c, e) {
  var varios = RSJ.partesRecurso(e.rec).length > 1, cuantia = e.cua === null ? "—" : RSJ.euros(e.cua);
  var situacion = dato("Situación", '<span class="sit ' + (RSJ.concluido(e) ? "concluido" : "tramite") + '">' + RSJ.txtSit(e) + '</span>');
  var h = '<div class="ficha">' +
    '<div class="ficha-cab"><i class="fa-solid fa-folder-open"></i><div><div class="ficha-tipo">Ficha del expediente</div><h2>' + RSJ.esc(e.num) + '</h2>' +
      '<div class="ficha-cat">' + RSJ.esc(RSJ.txtJur(e.jur) + " · " + RSJ.txtMat(e.jur, e.mat)) + '</div></div>' +
      '<div class="ficha-acc">' + (e.ndoc ? '<button type="button" class="btn-ficha ver-actos-ficha" data-cobe="' + e.id + '"><i class="fa-solid fa-file-lines"></i> Documentos del registro (' + RSJ.fmt(e.ndoc) + ')</button>' : '') +
      enlaceDocumentos(e, true) + '<button type="button" class="btn-cerrar" id="ficha_cerrar"><i class="fa-solid fa-xmark"></i> Cerrar ficha</button></div></div>' +
    '<dl class="datos-ficha">' +
      // Un recurso: en su casilla, al lado del año. Varios: en lista a todo el ancho, tras la cuantía (que entonces ocupa la fila
      // entera, para que no quede ningún hueco en el cuadro)
      (varios ? dato("Año", RSJ.esc(e.anyo || "—")) + situacion + dato("Cuantía reclamada", cuantia, true) + dato("Recursos", RSJ.htmlRecurso(e.rec), true)
              : dato("Año", RSJ.esc(e.anyo || "—")) + dato("Recurso", e.rec ? RSJ.htmlRecurso(e.rec) : "—") + situacion + dato("Cuantía reclamada", cuantia)) +
      dato("Estado", RSJ.esc(RSJ.txtEst(e.est)), true) +
      dato("Jurisdicción", '<span class="jur"><i style="background:' + RSJ.colorJur(e.jur) + '"></i>' + RSJ.esc(RSJ.txtJur(e.jur)) + '</span>', true) +
      dato("Materia", RSJ.esc(RSJ.txtMat(e.jur, e.mat)), true) +
      (e.sub ? dato("Submateria", RSJ.esc(RSJ.txtSub(e.jur, e.mat, e.sub)), true) : "") +
      dato("Fecha de inicio", RSJ.esc(RSJ.fecha(e.fini) || "—")) +
      dato("Fecha de fin", RSJ.esc(RSJ.fecha(e.ffin) || "—")) +
      (RSJ.duracion(e) !== null ? dato("Duración", RSJ.txtDuracion(RSJ.duracion(e)), true) : "") +
      dato("Letrado", RSJ.esc(RSJ.txtLet(e.let)), true) +
    '</dl>' +
    '<div class="ficha-der">' + texto("Asunto", e.asu) +
      '<div class="partes-dos">' + listaPartes("Demandantes", "fa-user-pen", e.dtes, e.dte) + listaPartes("Demandados", "fa-user-shield", e.ddos, e.ddo) + '</div></div>';

  // Otros expedientes con los mismos demandantes (litigantes que vuelven a demandar)
  var otros = e.dte ? RSJ.exp.filter(function (x) { return x.dte === e.dte && x.id !== e.id; }) : [];
  if (otros.length) h += '<div class="ficha-relacionados"><div class="subtit">Otros expedientes de los mismos demandantes (' + RSJ.fmt(otros.length) + ')</div><div id="f_otros"></div></div>';
  $c.html(h + '</div>');

  // Tabla pequeña de “otros expedientes” con algunas columnas de la principal (las mismas definiciones, sin filtros)
  if (otros.length) {
    new Tabla({
      el: "#f_otros", nombre: ["expediente", "expedientes"], porPagina: 5,
      id: function (x) { return x.id; }, orden: { k: "num", asc: false },
      cols: $.grep(COLUMNAS, function (c) { return ["ndoc", "abc", "num", "anyo", "jur", "mat", "let", "asu", "est"].indexOf(c.k) >= 0; })
              .map(function (c) { return $.extend({}, c, { filtro: false, html: c.k === "num" ? function (x) { return RSJ.esc(x.num); } : c.html }); }),
      // Pulsar uno lo busca en la tabla principal y abre su ficha
      alClic: function (x) { abrirExpediente(x); }
    }).datos(otros);
  }
}

// Abre la ficha de un expediente en la tabla principal, en la página donde le toque. Si algún filtro lo oculta, se quitan los
// filtros (sin escribirlo en la búsqueda: la tabla queda completa). Desde “otros expedientes” de una ficha y desde
// “Ver el expediente” de un documento.
function abrirExpediente(e) {
  if (estados.length && estados.indexOf(String(e.est)) < 0) { cambiarEstados([]); }
  if (!tabla.pasa(e)) {
    tabla.filtros = {}; tabla.contiene = {}; tabla.rangos = {}; tabla.texto = "";
    tabla.$el.find(".t-busca input").val("");
  }
  tabla.abrir(e.id);
  tabla._avisar();
  tabla._alFila();
}

// Documentos del registro de un expediente. Antes se guarda cómo está la tabla, para que “Volver” la deje igual
function verDocumentos(cobe) { RSJ.irConVuelta(4, "cobe=" + cobe, { tabla: tabla.estado() }); }

/* ---------------- Cifras ---------------- */
// Las cuatro cifras de arriba. js/tabla.js llama a esta función cada vez que cambia un filtro o la búsqueda (alFiltrar)
function pintarCifras(t) {
  var F = t.filtradas(), tramite = 0, cuantia = 0;
  $.each(F, function (i, e) { if (!RSJ.concluido(e)) tramite++; if (e.cua !== null) cuantia += e.cua; });
  RSJ.contar("#c_total", F.length);
  RSJ.contar("#c_tramite", tramite);
  RSJ.contar("#c_concluidos", F.length - tramite);
  RSJ.contar("#c_cuantia", cuantia, RSJ.eurosCorto);
}

/* ---------------- Excel ---------------- */
// Hoja “Expedientes” con todos los expedientes filtrados (no solo la página que se ve), en el orden de la tabla, y hoja
// “Demandantes y demandados” con una fila por parte de esos mismos expedientes.
// Las columnas con excel: false (la carpeta de documentos) no salen; las piezas comunes están en js/comun.js
function excelTabla(t) {
  if (typeof JSZip === "undefined") return;
  var cols = t.columnasExcel(), libro = RSJ.nuevoLibro(), E = RSJ.XL_EST;
  var filtros = (estados.length ? ["Estado: " + (selEstado.grupoExacto() || RSJ.txtFiltro("est", estados))] : []).concat(t.textoFiltros());
  var h = libro.hoja("Expedientes", { anchos: cols.map(function (c) { return c.ancho || 16; }), horizontal: true, congelar: { filas: 10, columnas: 1 } });
  var f = RSJ.xlCabecera(h, cols.length, "Detalle de expedientes", filtros);
  $.each(cols, function (c, col) { h.celda(f, c, col.xlT || col.t, E.cab); });   // xlT: título en el Excel, si es otro
  h.alto(f, 30);
  var decimales = []; $.each(cols, function (c, col) { if (col.dec) decimales.push(c); });
  f = RSJ.xlFilas(h, f + 1, t.filasExcel(), decimales);
  RSJ.xlNotas(h, f + 1);

  // Segunda hoja: una fila por demandante o demandado de los mismos expedientes, para poder filtrar en Excel por persona
  var tit = ["Expediente", "Año", "Parte", "Nº", "Nombre", "Principal"], partes = [];
  $.each(t.ordenadas(), function (i, e) {
    $.each([["Demandante", e.dtes], ["Demandado", e.ddos]], function (j, p) {
      $.each(p[1], function (k, x) { partes.push([e.num, e.anyo, p[0], k + 1, x.n, x.p ? "Sí" : ""]); });
    });
  });
  h = libro.hoja("Demandantes y demandados", { anchos: [15, 8, 13, 6, 60, 10], congelar: { filas: 10, columnas: 1 } });
  f = RSJ.xlCabecera(h, tit.length, "Demandantes y demandados de los expedientes", filtros);
  $.each(tit, function (c, x) { h.celda(f, c, x, E.cab); });
  h.alto(f, 30);
  RSJ.xlFilas(h, f + 1, partes);
  // La columna “Parte” con su color, para distinguir de un vistazo demandantes y demandados
  $.each(partes, function (i, x) { h.celda(f + 1 + i, 2, x[2], x[2] === "Demandante" ? E.demandante : E.demandado); });
  RSJ.xlNotas(h, f + 2 + partes.length);

  RSJ.descargarLibro(libro, "Expedientes" + (filtros.length ? " (filtrado)" : ""), t.$el.find(".t-excel"));
}

/* ---------------- Estado (filtro de la cabecera) ---------------- */
// Expedientes que entran en la tabla según los estados elegidos
function base() { return estados.length ? RSJ.exp.filter(function (e) { return estados.indexOf(String(e.est)) >= 0; }) : RSJ.exp; }
// Cambia los estados: se guardan para el resumen, se marca el selector y se rehace la tabla
// (se conservan la búsqueda y los filtros de columna)
function cambiarEstados(lista) {
  estados = lista;
  RSJ.guardarEstados(estados);   // el resumen se abrirá con estos estados
  selEstado.valores(estados);
  tabla.abierto = null;
  tabla.datos(base());
}

/* ---------------- Inicio ---------------- */
// Al cargar la página: se conectan los botones, se piden los datos (con textos) y se crea la tabla
$(function () {
  $("#ver_resumen").on("click", function () { cargar_pagina(1); });      // cargar_pagina está en /rsj/index.jsp
  // “Ver los N” de una lista de demandantes o demandados: muestra el resto
  $("#expedientes").on("click", ".partes-ver", function () { $(this).prev("ol").find("li.oculta").removeClass("oculta"); $(this).remove(); });
  // Icono de documentos de una fila (o botón de la ficha): abre el detalle de documentos de ese expediente, sin desplegar la fila
  $("#expedientes").on("click", ".ver-actos, .ver-actos-ficha", function (ev) { ev.stopPropagation(); verDocumentos($(this).data("cobe")); });
  $("#expedientes").on("click", "#ficha_cerrar", function () {
    tabla.abrir(null);
    Tabla.irA($("#bloque_expedientes").offset().top, true);
  });

  RSJ.cabeceraFija();

  RSJ.cargar(true).done(function () {
    // Opciones de la tabla: ver la cabecera de js/tabla.js
    tabla = new Tabla({
      el: "#expedientes", nombre: ["expediente", "expedientes"], vacio: "No hay expedientes con estos filtros.",
      id: function (e) { return e.id; }, cols: COLUMNAS, orden: { k: "num", asc: false },
      buscar: "Buscar número, demandante, demandado o asunto",
      detalle: true, trasDetalle: pintarFicha,
      alFiltrar: pintarCifras,
      // Calendario de los filtros de fecha (bootstrap-datepicker, como en NOE). Si no ha cargado, las fechas se escriben a mano
      calendario: $.fn.datepicker ? function ($cajas, $hueco) {
        $cajas.datepicker({ language: "es", autoclose: true, todayBtn: "linked", todayHighlight: true, format: "dd/mm/yyyy", forceParse: false, orientation: "bottom left", container: $hueco });
      } : null,
      excel: excelTabla
    });
    // Selector de estado (lista de casillas, como los del resumen). Se abre con los estados elegidos en el resumen
    // (o aquí antes); si no hay ninguno, todos. El número de cada estado es el de todos los expedientes.
    var porEstado = {};
    $.each(RSJ.exp, function (i, e) { porEstado[e.est] = (porEstado[e.est] || 0) + 1; });
    selEstado = RSJ.selectorEstado("#f_est", function () { return porEstado; }, cambiarEstados);
    estados = RSJ.estadosGuardados();
    selEstado.valores(estados);
    $("#n_situacion").text("\"En trámite\": todos los estados salvo " + $.map(RSJ_CONFIG.estadosConcluidos, function (c) { return "\"" + RSJ.txtEst(c) + "\""; }).join(", ") + ", que cuentan como concluidos.");
    $("#n_generado").text("Los datos se cargan cada noche desde el registro. Consultados el " + RSJ.datos.generado + ".");
    tabla.datos(base());
    // Se vuelve de los documentos de un expediente (“Volver”): la tabla como se dejó (búsqueda, filtros, orden, página y ficha)
    var vuelta = RSJ.recuperar();
    if (vuelta && vuelta.extra) { tabla.ponerEstado(vuelta.extra.tabla); RSJ.recuperarScroll(vuelta); }
    // “Ver el expediente” desde un documento: se abre su ficha
    var abrir = null;
    try { abrir = sessionStorage.getItem("rsj_abrir_exp"); sessionStorage.removeItem("rsj_abrir_exp"); } catch (ex) { /* sin sessionStorage */ }
    var e = abrir && $.grep(RSJ.exp, function (x) { return String(x.id) === abrir; })[0];
    if (e) abrirExpediente(e);
  });
});
