/* Descargas de la tabla: Excel (js/excel.js), PDF (pdfmake de /plugin_cm, se carga la primera vez que se pide) y CSV.
   Las tres descargan todas las filas que pasan los filtros, en el orden de la tabla, no solo la página que se ve. */

var XL = {
  titulo: { b: true, sz: 15, color: "3E803C" }, periodo: { sz: 10, color: "6B6B6B" }, linea: { borde: "linea" },
  cab: { b: true, color: "FFFFFF", fondo: "3E803C", borde: "fino", h: "center", ajustar: true },
  etq: { borde: "fino", ajustar: true }, num: { borde: "fino", num: true, h: "right" }, dec: { borde: "fino", num: 2, h: "right" },
  etqC: { borde: "fino", ajustar: true, fondo: "F7F9F2" }, numC: { borde: "fino", num: true, h: "right", fondo: "F7F9F2" }, decC: { borde: "fino", num: 2, h: "right", fondo: "F7F9F2" },
  totEtq: { b: true, borde: "fino", fondo: "F3F4F0", color: "2F3A33" }, totDec: { b: true, borde: "fino", fondo: "F3F4F0", color: "2F3A33", num: 2, h: "right" }, totNum: { b: true, borde: "fino", fondo: "F3F4F0", color: "2F3A33", num: true, h: "right" },
  nota: { i: true, sz: 9, color: "6B6B6B" }
};
var NOTA_TOTALES = "Beneficiarios y expedientes se cuentan sin repetir: el total no es la suma de las filas, porque un beneficiario puede recibir varias ayudas.";

// Filtros aplicados, como textos: los de la cabecera y los de la tabla
function textoFiltrosCabecera() {
  return $.map(AY_CONFIG.filtros, function (f) { return AY.f[f.k] !== "todos" ? f.t + ": " + AY.selectores[f.k].texto() : null; });
}
function textoFiltrosTodos(t) { return textoFiltrosCabecera().concat(t.textoFiltros()); }

// Descarga un fichero creado en el navegador
function descargarBlob(blob, nombre) {
  var a = document.createElement("a"), url = URL.createObjectURL(blob);
  a.href = url; a.download = nombre;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
}
// Botón ocupado mientras se genera la descarga
function ocupado($b, si) {
  var $i = $b.find("i");
  if (si) { $b.data("ico", $i.attr("class")); $b.prop("disabled", true); $i.attr("class", "fa-solid fa-spinner fa-spin"); }
  else { $b.prop("disabled", false); $i.attr("class", $b.data("ico")); }
}
function errorDescarga(tipo, e) {
  if (window.console) console.error(e);
  $("#aviso_error").text("El " + tipo + " no se ha podido generar. Vuelva a intentarlo.").prop("hidden", false);
}

/* ---------------- Excel ---------------- */
function nuevoLibro() { return new LibroExcel({ titulo: AY_CONFIG.titulo, autor: AY_CONFIG.organismo, pie: AY_CONFIG.titulo + ", " + AY_CONFIG.organismo }); }

// Logo (filas 0 a 2), título, fuente y filtros. Devuelve la fila donde empiezan los datos.
function cabeceraXl(h, n, titulo, filtros) {
  h.alto(0, 18).alto(1, 18).alto(2, 18);
  h.rango(3, 0, n - 1, XL.linea).alto(3, 6);
  h.celda(5, 0, titulo, XL.titulo).alto(5, 22);
  h.celda(6, 0, [{ t: "Fuente: ", sz: 9, color: "6B6B6B" }, { t: AY_CONFIG.organismo, b: true, sz: 9, color: "3E803C" }, { t: "  ›  ", sz: 9, color: "8FB08E" }, { t: AY_CONFIG.titulo, sz: 9, color: "6B6B6B" },
                 { t: "   Descargado el " + AY.hoy().replace(/-/g, "/"), sz: 9, color: "6B6B6B" }], {});
  h.celda(7, 0, filtros.length ? "Filtros: " + filtros.join("; ") : "Sin filtros", XL.periodo);
  return 9;
}

function excelTabla(t) {
  if (typeof JSZip === "undefined") return;
  var cols = t.columnasExcel(), libro = nuevoLibro(), $b = t.$el.find(".t-excel").not(".t-pdf, .t-csv");
  var h = libro.hoja("Ayudas", { anchos: cols.map(function (c) { return c.ancho || 16; }), horizontal: true, congelar: { filas: 11, columnas: 2 } });
  var f = cabeceraXl(h, cols.length, "Resumen de ayudas de agricultura", textoFiltrosTodos(t));
  // Dos filas de títulos: el grupo (“Número de”, “Importe en euros”) y la columna
  var c0 = 0;
  $.each(t.op.cabGrupos, function (i, g) {
    for (var c = c0; c < c0 + g.n; c++) h.celda(f, c, c === c0 ? g.t : "", XL.cab);
    if (g.n > 1) h.combinar(f, c0, f, c0 + g.n - 1);
    c0 += g.n;
  });
  $.each(cols, function (c, col) { h.celda(f + 1, c, col.largo || col.t, XL.cab); });
  h.alto(f + 1, 44);
  f += 2;
  // Los importes con sus decimales; los recuentos, enteros. Filas alternas en otro tono
  var filas = t.ordenadas();
  $.each(filas, function (i, r) {
    var cebra = i % 2 === 1;
    $.each(cols, function (c, col) {
      if (col.num) h.celda(f + i, c, +r[col.k], c <= 4 ? (cebra ? XL.numC : XL.num) : (cebra ? XL.decC : XL.dec));
      else h.celda(f + i, c, col.k === "ay" ? r.cod + " - " + r.ay : r.g, cebra ? XL.etqC : XL.etq);
    });
  });
  f += filas.length;
  var tot = AY.total;
  h.celda(f, 0, hayFiltrosTabla() ? "Total selección" : "Total", XL.totEtq);
  h.celda(f, 1, filas.length + " ayudas", XL.totEtq);
  $.each(cols, function (c, col) { if (col.num) h.celda(f, c, +tot[col.k], c <= 4 ? XL.totNum : XL.totDec); });
  h.celda(f + 2, 0, NOTA_TOTALES, XL.nota);
  descargarLibro(libro, "Resumen" + (hayFiltrosTabla() ? " (filtrado)" : ""), $b);
}

function descargarLibro(libro, nombre, $b) {
  ocupado($b, true);
  libro.descargar(AY.nombreFichero(nombre) + ".xlsx", AY_CONFIG.logo)
    .catch(function (e) { errorDescarga("Excel", e); })
    .then(function () { ocupado($b, false); });
}

// Excel de lo que muestra una gráfica
function excelDatos(g, $b) {
  if (typeof JSZip === "undefined") return;
  var d = tablaGrafica(g), libro = nuevoLibro();
  var h = libro.hoja("Evolución", { anchos: d.cab.map(function (x, i) { return i ? 22 : 12; }), congelar: { filas: 10, columnas: 1 } });
  var f = cabeceraXl(h, d.cab.length, d.titulo, ["Años según: " + $("#sel_anio .activo").text()].concat(textoFiltrosCabecera()));
  $.each(d.cab, function (c, x) { h.celda(f, c, x, XL.cab); });
  h.alto(f, 30);
  $.each(d.filas, function (i, fila) {
    $.each(fila, function (c, v) {
      if (c === 0) h.celda(f + 1 + i, c, v, XL.etq);
      else h.celda(f + 1 + i, c, +v, (g === "ayuda" && c === 1) || (g === "grupo" && indicadorActual().euros) ? XL.dec : XL.num);
    });
  });
  descargarLibro(libro, "Evolución", $b);
}

/* ---------------- PDF ---------------- */
// pdfmake pesa bastante: solo se pide cuando alguien descarga un PDF
function cargarPdfMake() {
  if (window.pdfMake && window.pdfMake.vfs) return $.Deferred().resolve().promise();
  var ruta = AY_CONTEXTO + "/plugin_cm/datatables/js/plugins/";
  return $.ajax({ url: ruta + "pdfmake.min.js", dataType: "script", cache: true }).then(function () {
    return $.ajax({ url: ruta + "vfs_fonts.js", dataType: "script", cache: true });
  });
}
// Logo como imagen incrustada; si no se puede leer, el PDF sale sin logo
function logoDataUrl() {
  var r = $.Deferred(), img = new Image();
  img.onload = function () {
    var c = document.createElement("canvas");
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext("2d").drawImage(img, 0, 0);
    r.resolve(c.toDataURL("image/png"));
  };
  img.onerror = function () { r.resolve(null); };
  img.src = AY_CONFIG.logo;
  return r.promise();
}

function pdfTabla(t) {
  var $b = t.$el.find(".t-pdf");
  ocupado($b, true);
  $.when(cargarPdfMake(), logoDataUrl()).done(function (a, logo) {
    try {
      var nombre = AY.nombreFichero("Resumen" + (hayFiltrosTabla() ? " (filtrado)" : "")) + ".pdf";
      window.pdfMake.createPdf(definicionPdf(t, logo)).download(nombre);
    } catch (e) { errorDescarga("PDF", e); }
    ocupado($b, false);
  }).fail(function (x, e, err) { errorDescarga("PDF", err || e); ocupado($b, false); });
}

// Colores de la franja de financiación en el PDF, los mismos que en pantalla
var PDF_FUENTES = { ue: "#5b8db8", mapa: "#d9a21b", car: "#a0699f", adi: "#8a8f86" };

function definicionPdf(t, logo) {
  var verde = "#3e803c", lima = "#73ba1e", gris = "#6b6b6b", cols = t.columnasExcel(), filas = t.ordenadas(), tot = AY.total, filtros = textoFiltrosTodos(t);
  var ancho = 842 - 56;   // A4 apaisado menos márgenes

  // Tres cifras y el importe grande
  var cifra = function (etq, val, grande) {
    return { stack: [{ text: val, fontSize: grande ? 22 : 15, bold: true, color: verde }, { text: etq, fontSize: 8, color: gris }] };
  };

  // Franja de financiación, proporcional, con su leyenda debajo
  var suma = 0, x = 0, rects = [], leyenda = [];
  $.each(AY_CONFIG.fuentes, function (i, f) { suma += Math.max(0, tot[f.k]); });
  $.each(AY_CONFIG.fuentes, function (i, f) {
    var v = tot[f.k], p = suma > 0 ? Math.max(0, v) / suma : 0, w = p * ancho;
    if (w > 0) { rects.push({ type: "rect", x: x, y: 0, w: Math.max(w - 1, .5), h: 9, color: PDF_FUENTES[f.k] }); x += w; }
    leyenda.push({ width: "auto", columns: [
      { width: 8, canvas: [{ type: "rect", x: 0, y: 2, w: 7, h: 7, color: PDF_FUENTES[f.k] }] },
      { width: "auto", text: [{ text: " " + f.largo + " ", color: gris }, { text: AY.corto(v), bold: true, color: verde }, { text: "  " + (p * 100).toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " %", color: gris }], fontSize: 8 }
    ], columnGap: 3 });
  });

  // Tabla. Dos filas de títulos, que se repiten en cada página
  var cabGrupo = [];
  $.each(t.op.cabGrupos, function (i, g) {
    cabGrupo.push({ text: g.t, colSpan: g.n, style: "cab", alignment: "center" });
    for (var k = 1; k < g.n; k++) cabGrupo.push({});
  });
  var cuerpo = [cabGrupo, $.map(cols, function (c, i) { return { text: c.t, style: "cab", alignment: c.num ? "right" : "left" }; })];
  $.each(filas, function (i, r) {
    cuerpo.push($.map(cols, function (c) {
      if (c.k === "g") return { columns: [{ width: 6, canvas: [{ type: "rect", x: 0, y: 1, w: 3, h: 8, r: 1, color: AY.colorGrupo(r.g) }] }, { width: "*", text: r.g, fontSize: 7 }], columnGap: 1 };
      if (c.k === "ay") return { text: [{ text: r.cod + " ", bold: true, color: verde }, r.ay] };
      return { text: AY.n(r[c.k]), alignment: "right", bold: c.k === "tot" };
    }));
  });
  cuerpo.push($.map(cols, function (c) {
    if (c.k === "g") return { text: hayFiltrosTabla() ? "Total selección" : "Total", style: "total" };
    if (c.k === "ay") return { text: filas.length + " ayudas", style: "total" };
    return { text: AY.n(tot[c.k]), style: "total", alignment: "right" };
  }));
  var ultima = cuerpo.length - 1;

  return {
    pageSize: "A4", pageOrientation: "landscape", pageMargins: [28, 24, 28, 34],
    info: { title: "Resumen de ayudas de agricultura", author: AY_CONFIG.organismo },
    defaultStyle: { fontSize: 7.5, color: "#3d4a30" },
    styles: {
      cab: { bold: true, color: "#ffffff", fontSize: 7.5 },
      total: { bold: true, color: "#2f3a33", fontSize: 7.5 }
    },
    footer: function (p, n) {
      return { columns: [{ text: AY_CONFIG.titulo + ", " + AY_CONFIG.organismo + ". Descargado el " + AY.hoy().replace(/-/g, "/"), color: gris, fontSize: 7 },
                         { text: "Página " + p + " de " + n, alignment: "right", color: gris, fontSize: 7 }], margin: [28, 10, 28, 0] };
    },
    content: [
      { columns: [
        logo ? { image: logo, fit: [110, 40], width: 120 } : { text: AY_CONFIG.organismo, width: 120, bold: true, color: verde },
        { stack: [{ text: "Resumen de ayudas de agricultura", fontSize: 16, bold: true, color: verde },
                  { text: filtros.length ? "Filtros: " + filtros.join("; ") : "Sin filtros", fontSize: 8, color: gris, margin: [0, 2, 0, 0] }], margin: [0, 2, 0, 0] }
      ] },
      { canvas: [{ type: "line", x1: 0, y1: 0, x2: ancho, y2: 0, lineWidth: 1.2, lineColor: verde }], margin: [0, 6, 0, 8] },
      { columns: [
        { width: "auto", stack: [cifra("Importe total", AY.corto(tot.tot), true)] },
        { width: "auto", stack: [cifra("Beneficiarios", AY.n(tot.ben))], margin: [0, 6, 0, 0] },
        { width: "auto", stack: [cifra("Expedientes", AY.n(tot.exp))], margin: [0, 6, 0, 0] },
        { width: "auto", stack: [cifra("Solicitudes de pago", AY.n(tot.sol))], margin: [0, 6, 0, 0] }
      ], columnGap: 30, margin: [0, 0, 0, 7] },
      { canvas: rects, margin: [0, 0, 0, 3] },
      { columns: leyenda, columnGap: 16, margin: [0, 0, 0, 9] },
      { table: { headerRows: 2, dontBreakRows: true, widths: [82, "*", 34, 36, 42, 54, 48, 48, 46, 56, 58], body: cuerpo },
        layout: {
          fillColor: function (f) { return f < 2 ? verde : f === ultima ? "#f3f4f0" : (f % 2 === 1 ? "#f7f9f2" : null); },
          hLineWidth: function (i, n) { return i === 0 || i === 2 || i === ultima || i === n.table.body.length ? .8 : .25; },
          hLineColor: function (i) { return i <= 2 || i >= ultima ? verde : "#e4e8dc"; },
          vLineWidth: function () { return 0; },
          paddingLeft: function () { return 3; }, paddingRight: function () { return 3; },
          paddingTop: function () { return 2.5; }, paddingBottom: function () { return 2.5; }
        } },
      { text: NOTA_TOTALES, italics: true, fontSize: 7, color: gris, margin: [0, 6, 0, 0] }
    ]
  };
}

/* ---------------- CSV ---------------- */
// Para abrir en Excel en español o cargar en otra herramienta: separador “;”, coma decimal y marca UTF-8 para las tildes.
// Solo lleva los títulos y las filas, sin total ni cabecera de filtros, para que los datos se puedan sumar y filtrar sin sorpresas.
function csvTabla(t) {
  var cols = t.columnasExcel();
  var campo = function (s) { s = String(s); return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  var numero = function (v, dec) { return (dec ? (+v).toFixed(2) : String(Math.round(+v))).replace(".", ","); };
  var lineas = [$.map(cols, function (c) { return campo(c.largo || c.t); }).join(";")];
  $.each(t.ordenadas(), function (i, r) {
    lineas.push($.map(cols, function (c, k) {
      if (c.num) return numero(r[c.k], k > 4);
      return campo(c.k === "ay" ? r.cod + " - " + r.ay : r.g);
    }).join(";"));
  });
  descargarBlob(new Blob(["﻿" + lineas.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" }),
                AY.nombreFichero("Resumen" + (hayFiltrosTabla() ? " (filtrado)" : "")) + ".csv");
}
