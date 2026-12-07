/* Copia de /rsj/js/excel.js con un añadido: imágenes en las hojas (h.imagen(fila, col, png, ancho, alto), para las gráficas), que a su vez es copia de /transparencia/resumen/web/js/excel.js (añade num: 2 = número con dos decimales).
   Generador mínimo de ficheros .xlsx sobre JSZip (ya disponible en /plugin_cm/datatables).
   El botón Excel de DataTables no permite imágenes; aquí se escribe el Office Open XML a mano:
   varias hojas, estilos, celdas combinadas, texto enriquecido, logo incrustado, paneles fijos e impresión.

   Uso:
     var libro = new LibroExcel({ titulo: "...", autor: "...", pie: "..." });
     var h = libro.hoja("Resumen", { anchos: [30, 15], congelar: { filas: 8, columnas: 1 } });
     h.celda(fila, col, valor, estilo);   // fila y col empiezan en 0; valor: número, texto o [{ t, b, i, color, sz }]
     h.combinar(f1, c1, f2, c2);  h.alto(fila, puntos);
     h.imagen(fila, col, pngArrayBuffer, anchoPx, altoPx);   // imagen flotante con su esquina superior izquierda en esa celda
     libro.descargar("nombre.xlsx", urlLogo);   // devuelve una promesa
*/

function LibroExcel(props) {
  this.props   = props || {};
  this.hojas   = [];
  this.estilos = [];          // claves JSON de cada xf, en orden
  this.fuentes = [];  this.rellenos = [];  this.bordes = [];
  this._estilo({});           // xf 0 = estilo por defecto
}

LibroExcel.NS     = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
LibroExcel.NS_R   = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
LibroExcel.EMU_PX = 9525;

LibroExcel.esc = function (s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
};

LibroExcel.columna = function (c) {
  var s = "";
  for (c = c + 1; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s;
  return s;
};

LibroExcel.prototype.hoja = function (nombre, opciones) {
  var h = new HojaExcel(this, nombre.replace(/[\[\]:*?\/\\]/g, "").substr(0, 31), opciones || {});
  this.hojas.push(h);
  return h;
};

/* Estilo de celda: { b, i, sz, color, fondo, borde: "fino" | "linea" | "total", h, v, num (true: 1.234 / 2: 1.234,56), ajustar } -> índice de cellXfs */
LibroExcel.prototype._estilo = function (e) {
  var clave = JSON.stringify(e || {});
  var i = this.estilos.indexOf(clave);
  if (i >= 0) return i;
  this.estilos.push(clave);
  return this.estilos.length - 1;
};

LibroExcel.prototype._indice = function (lista, valor) {
  var clave = JSON.stringify(valor), i = lista.indexOf(clave);
  if (i >= 0) return i;
  lista.push(clave);
  return lista.length - 1;
};

LibroExcel.prototype._xmlFuente = function (f) {
  return "<font>" + (f.b ? "<b/>" : "") + (f.i ? "<i/>" : "") + '<sz val="' + f.sz + '"/><color rgb="FF' + f.color + '"/><name val="Calibri"/><family val="2"/></font>';
};

LibroExcel.prototype._xmlEstilos = function () {
  var self = this, xfs = [];
  // Fuente 0, rellenos 0-1 y borde 0 son los obligatorios por defecto
  this._indice(this.fuentes, { sz: 10, color: "262626" });
  this._indice(this.rellenos, "none");  this._indice(this.rellenos, "gray125");
  this._indice(this.bordes, "ninguno");

  $.each(this.estilos, function (k, clave) {
    var e = JSON.parse(clave);
    var fuente  = self._indice(self.fuentes, { sz: e.sz || 10, color: e.color || "262626", b: !!e.b, i: !!e.i });
    var relleno = e.fondo ? self._indice(self.rellenos, e.fondo) : 0;
    var borde   = e.borde ? self._indice(self.bordes, e.borde) : 0;
    var al = '<alignment vertical="' + (e.v || "center") + '"' + (e.h ? ' horizontal="' + e.h + '"' : "") + (e.ajustar ? ' wrapText="1"' : "") + "/>";
    xfs.push('<xf numFmtId="' + (e.num === 2 ? 4 : e.num ? 3 : 0) + '" fontId="' + fuente + '" fillId="' + relleno + '" borderId="' + borde + '" xfId="0"' +
             (e.num ? ' applyNumberFormat="1"' : "") + ' applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">' + al + "</xf>");
  });

  var fuentes = $.map(this.fuentes, function (c) { return self._xmlFuente(JSON.parse(c)); }).join("");
  var rellenos = $.map(this.rellenos, function (c) {
    var r = JSON.parse(c);
    if (r === "none" || r === "gray125") return '<fill><patternFill patternType="' + r + '"/></fill>';
    return '<fill><patternFill patternType="solid"><fgColor rgb="FF' + r + '"/><bgColor indexed="64"/></patternFill></fill>';
  }).join("");
  var lado = function (n, estilo, color) { return estilo ? "<" + n + ' style="' + estilo + '"><color rgb="FF' + color + '"/></' + n + ">" : "<" + n + "/>"; };
  var bordes = $.map(this.bordes, function (c) {
    var b = JSON.parse(c);
    if (b === "fino")  return "<border>" + lado("left", "thin", "D0D5C8") + lado("right", "thin", "D0D5C8") + lado("top", "thin", "D0D5C8") + lado("bottom", "thin", "D0D5C8") + "<diagonal/></border>";
    if (b === "linea") return "<border>" + lado("left") + lado("right") + lado("top") + lado("bottom", "medium", "3E803C") + "<diagonal/></border>";
    if (b === "total") return "<border>" + lado("left", "thin", "D0D5C8") + lado("right", "thin", "D0D5C8") + lado("top", "medium", "3E803C") + lado("bottom", "thin", "D0D5C8") + "<diagonal/></border>";
    return "<border><left/><right/><top/><bottom/><diagonal/></border>";
  }).join("");

  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="' + LibroExcel.NS + '">' +
    '<fonts count="' + this.fuentes.length + '">' + fuentes + "</fonts>" +
    '<fills count="' + this.rellenos.length + '">' + rellenos + "</fills>" +
    '<borders count="' + this.bordes.length + '">' + bordes + "</borders>" +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="' + xfs.length + '">' + xfs.join("") + "</cellXfs>" +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    "</styleSheet>";
};

LibroExcel.prototype.descargar = function (nombreFichero, urlLogo) {
  var self = this;
  return cargarBinario(urlLogo).then(function (png) {
    var zip = new JSZip(), n = self.hojas.length, logo = null;
    if (png) {
      // Ancho y alto del PNG (cabecera IHDR) para conservar la proporción
      var dv = new DataView(png), ancho = dv.getUint32(16), alto = dv.getUint32(20);
      logo = { alto: 46, ancho: Math.round(46 * ancho / alto) };
      zip.file("xl/media/logo.png", png);
    }

    var tipos = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Default Extension="png" ContentType="image/png"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>';
    var hojasXml = "", relsLibro = "";

    var nImg = 0;
    $.each(self.hojas, function (k, h) {
      var id = k + 1, dibujo = logo || h.imagenes.length;
      tipos += '<Override PartName="/xl/worksheets/sheet' + id + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
      hojasXml += '<sheet name="' + LibroExcel.esc(h.nombre) + '" sheetId="' + id + '" r:id="rId' + id + '"/>';
      relsLibro += '<Relationship Id="rId' + id + '" Type="' + LibroExcel.NS_R + '/worksheet" Target="worksheets/sheet' + id + '.xml"/>';
      zip.file("xl/worksheets/sheet" + id + ".xml", h._xml(k === 0, dibujo));
      if (dibujo) {
        // Dibujo de la hoja: rId1 = logo (si lo hay); rId2, rId3... = imágenes de la hoja
        var rels = logo ? '<Relationship Id="rId1" Type="' + LibroExcel.NS_R + '/image" Target="../media/logo.png"/>' : "";
        $.each(h.imagenes, function (i, im) {
          nImg++;
          im.rid = "rId" + (i + 2);
          zip.file("xl/media/imagen" + nImg + ".png", im.png);
          rels += '<Relationship Id="' + im.rid + '" Type="' + LibroExcel.NS_R + '/image" Target="../media/imagen' + nImg + '.png"/>';
        });
        tipos += '<Override PartName="/xl/drawings/drawing' + id + '.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>';
        zip.file("xl/worksheets/_rels/sheet" + id + ".xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="' + LibroExcel.NS_R + '/drawing" Target="../drawings/drawing' + id + '.xml"/></Relationships>');
        zip.file("xl/drawings/drawing" + id + ".xml", self._xmlDibujo(logo, h.imagenes));
        zip.file("xl/drawings/_rels/drawing" + id + ".xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
          '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels + '</Relationships>');
      }
    });
    tipos += "</Types>";
    relsLibro += '<Relationship Id="rId' + (n + 1) + '" Type="' + LibroExcel.NS_R + '/styles" Target="styles.xml"/>';

    zip.file("[Content_Types].xml", tipos);
    zip.file("_rels/.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="' + LibroExcel.NS_R + '/officeDocument" Target="xl/workbook.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="' + LibroExcel.NS_R + '/extended-properties" Target="docProps/app.xml"/></Relationships>');
    zip.file("xl/workbook.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="' + LibroExcel.NS + '" xmlns:r="' + LibroExcel.NS_R + '"><bookViews><workbookView/></bookViews>' +
      "<sheets>" + hojasXml + "</sheets></workbook>");
    zip.file("xl/_rels/workbook.xml.rels", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + relsLibro + "</Relationships>");
    zip.file("xl/styles.xml", self._xmlEstilos());
    zip.file("docProps/core.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
      'xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      "<dc:title>" + LibroExcel.esc(self.props.titulo || "") + "</dc:title><dc:creator>" + LibroExcel.esc(self.props.autor || "") + "</dc:creator>" +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + new Date().toISOString().replace(/\.\d+Z$/, "Z") + "</dcterms:created></cp:coreProperties>");
    zip.file("docProps/app.xml", '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application>' +
      "<Company>" + LibroExcel.esc(self.props.autor || "") + "</Company></Properties>");

    return zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }).then(function (blob) {
    if (window.navigator && window.navigator.msSaveOrOpenBlob) { window.navigator.msSaveOrOpenBlob(blob, nombreFichero); return; }
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nombreFichero;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  });
};

LibroExcel.prototype._xmlDibujo = function (logo, imagenes) {
  var E = LibroExcel.EMU_PX, x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="' + LibroExcel.NS_R + '">';
  $.each(imagenes || [], function (i, im) {
    var cx = Math.round(im.ancho * E), cy = Math.round(im.alto * E);
    x += "<xdr:oneCellAnchor><xdr:from><xdr:col>" + im.col + "</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>" + im.fila + "</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>" +
         '<xdr:ext cx="' + cx + '" cy="' + cy + '"/>' +
         '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + (i + 3) + '" name="Gráfica ' + (i + 1) + '" descr="' + LibroExcel.esc(im.descr || "Gráfica") + '"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
         '<xdr:blipFill><a:blip r:embed="' + im.rid + '"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>' +
         '<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>' +
         "<xdr:clientData/></xdr:oneCellAnchor>";
  });
  if (!logo) return x + "</xdr:wsDr>";
  var cx = logo.ancho * LibroExcel.EMU_PX, cy = logo.alto * LibroExcel.EMU_PX;
  return x +
    "<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>" + (4 * LibroExcel.EMU_PX) + "</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>" + (6 * LibroExcel.EMU_PX) + "</xdr:rowOff></xdr:from>" +
    '<xdr:ext cx="' + cx + '" cy="' + cy + '"/>' +
    '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo Gobierno de La Rioja" descr="Gobierno de La Rioja"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
    '<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>' +
    '<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>' +
    "<xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>";
};

/* ---------------- Hoja ---------------- */
function HojaExcel(libro, nombre, opciones) {
  this.libro = libro;
  this.nombre = nombre;
  this.op = opciones;
  this.filas = {};       // fila -> { col -> { v, s } }
  this.altos = {};
  this.combinadas = [];
  this.imagenes = [];    // { fila, col, png (ArrayBuffer), ancho, alto (px), descr }
}

/* Imagen PNG flotante (p. ej. una gráfica) con su esquina superior izquierda en la celda (fila, col); ancho y alto en píxeles */
HojaExcel.prototype.imagen = function (f, c, png, ancho, alto, descr) {
  this.imagenes.push({ fila: f, col: c, png: png, ancho: ancho, alto: alto, descr: descr });
  return this;
};

HojaExcel.prototype.celda = function (f, c, valor, estilo) {
  (this.filas[f] || (this.filas[f] = {}))[c] = { v: valor, s: this.libro._estilo(estilo) };
  return this;
};

/* Rellena un rango con el mismo estilo (para bordes o fondos en celdas vacías) */
HojaExcel.prototype.rango = function (f, c1, c2, estilo) {
  for (var c = c1; c <= c2; c++) if (!(this.filas[f] && this.filas[f][c])) this.celda(f, c, null, estilo);
  return this;
};

HojaExcel.prototype.combinar = function (f1, c1, f2, c2) {
  this.combinadas.push(LibroExcel.columna(c1) + (f1 + 1) + ":" + LibroExcel.columna(c2) + (f2 + 1));
  return this;
};

HojaExcel.prototype.alto = function (f, puntos) { this.altos[f] = puntos; return this; };

HojaExcel.prototype._xmlValor = function (ref, celda) {
  var v = celda.v, s = ' s="' + celda.s + '"';
  if (v === null || v === undefined || v === "") return '<c r="' + ref + '"' + s + "/>";
  if (typeof v === "number") return '<c r="' + ref + '"' + s + "><v>" + v + "</v></c>";
  if ($.isArray(v)) {   // texto enriquecido: [{ t, b, i, color, sz }]
    var runs = $.map(v, function (r) {
      return "<r><rPr>" + (r.b ? "<b/>" : "") + (r.i ? "<i/>" : "") + '<sz val="' + (r.sz || 10) + '"/><color rgb="FF' + (r.color || "262626") + '"/><rFont val="Calibri"/><family val="2"/></rPr>' +
             '<t xml:space="preserve">' + LibroExcel.esc(r.t) + "</t></r>";
    }).join("");
    return '<c r="' + ref + '"' + s + ' t="inlineStr"><is>' + runs + "</is></c>";
  }
  return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + LibroExcel.esc(v) + "</t></is></c>";
};

HojaExcel.prototype._xml = function (activa, logo) {
  var self = this, op = this.op, filas = [], x = "";
  $.each(this.filas, function (f) { filas.push(+f); });
  $.each(this.altos, function (f) { if (filas.indexOf(+f) < 0) filas.push(+f); });
  filas.sort(function (a, b) { return a - b; });

  x += '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  x += '<worksheet xmlns="' + LibroExcel.NS + '" xmlns:r="' + LibroExcel.NS_R + '">';
  x += '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>';
  x += '<sheetViews><sheetView showGridLines="0" workbookViewId="0"' + (activa ? ' tabSelected="1"' : "") + ">";
  if (op.congelar) {
    var cf = op.congelar.filas || 0, cc = op.congelar.columnas || 0;
    x += "<pane" + (cc ? ' xSplit="' + cc + '"' : "") + (cf ? ' ySplit="' + cf + '"' : "") + ' topLeftCell="' + LibroExcel.columna(cc) + (cf + 1) + '"' +
         ' activePane="' + (cc && cf ? "bottomRight" : cf ? "bottomLeft" : "topRight") + '" state="frozen"/>';
  }
  x += "</sheetView></sheetViews>";
  x += '<sheetFormatPr defaultRowHeight="15"/>';
  if (op.anchos) {
    x += "<cols>" + $.map(op.anchos, function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join("") + "</cols>";
  }
  x += "<sheetData>";
  $.each(filas, function (i, f) {
    var celdas = self.filas[f] || {}, cols = [];
    $.each(celdas, function (c) { cols.push(+c); });
    cols.sort(function (a, b) { return a - b; });
    x += '<row r="' + (f + 1) + '"' + (self.altos[f] ? ' ht="' + self.altos[f] + '" customHeight="1"' : "") + ">";
    $.each(cols, function (j, c) { x += self._xmlValor(LibroExcel.columna(c) + (f + 1), celdas[c]); });
    x += "</row>";
  });
  x += "</sheetData>";
  if (this.combinadas.length) x += '<mergeCells count="' + this.combinadas.length + '">' + $.map(this.combinadas, function (r) { return '<mergeCell ref="' + r + '"/>'; }).join("") + "</mergeCells>";
  x += '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.7" header="0.3" footer="0.3"/>';
  x += '<pageSetup paperSize="9" orientation="' + (op.horizontal ? "landscape" : "portrait") + '" fitToWidth="1" fitToHeight="0"/>';
  if (this.libro.props.pie) {
    x += "<headerFooter><oddFooter>" + LibroExcel.esc("&L&8&K7F7F7F" + this.libro.props.pie + "&R&8&K7F7F7FPágina &P de &N") + "</oddFooter></headerFooter>";
  }
  if (logo) x += '<drawing r:id="rId1"/>';
  x += "</worksheet>";
  return x;
};

/* Descarga un fichero binario como ArrayBuffer (null si falla: el Excel se genera igualmente sin logo) */
function cargarBinario(url) {
  return new Promise(function (ok) {
    if (!url) { ok(null); return; }
    var xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.responseType = "arraybuffer";
    xhr.onload = function () { ok(xhr.status === 200 ? xhr.response : null); };
    xhr.onerror = function () { ok(null); };
    xhr.send();
  });
}
