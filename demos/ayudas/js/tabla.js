/* Copia de /rsj/js/tabla.js para el resumen de ayudas de agricultura. Añade: cabGrupos (fila de títulos sobre las columnas), pie (fila de total
   fija al pie), marcada (fila seleccionada), pdf y csv (botones de descarga), colgroup con clase col-<k> (anchos desde el CSS) y tit en las columnas (título largo al pasar el ratón).
   La de RSJ es a su vez una copia de /transparencia/resumen/web/js/tabla.js (añade: el texto de búsqueda de cada fila se guarda en r._texto;
   columnas con excel: false, que no salen en el Excel; en “Todos”, las filas se pintan por bloques al bajar;
   columnas con filtro: "texto", que se filtran escribiendo parte del texto en vez de con la lista de valores).
   Tabla de datos: ordenar por columna, filtro por columna con sus valores (como el autofiltro de Excel),
   limpiar un filtro o todos, paginación (10 por página o todas), fila desplegable con detalle y exportación a Excel (js/excel.js).

   Uso:
     var t = new Tabla({
       el: "#catalogo", nombre: ["indicador", "indicadores"],
       id: function (r) { return r.i; },
       cols: [ { k, t, cls: "izq" | "der", val(r), txt(r), html(r), filtro: true | "anyo" | "texto" | false, anchoFiltro: 460, num: true, ancho: 20, excel: false }, ... ]   // o una función que las devuelva
       orden: { k: "t", asc: true },
       detalle: true, trasDetalle: function ($celda, r) {}, alAbrir: function (r | null) {},
       alClic: function (r) {}, clicable: function (r) { return true; },   // filas sin detalle que hacen algo al pulsarlas
       alFiltrar: function (tabla) {},
       buscar: "Buscar documento",         // caja de búsqueda por texto en todas las columnas (sin tildes; deben aparecer todas las palabras)
       excel: function (tabla) {}            // genera el Excel con tabla.columnas() y tabla.filasExcel()
     });
     t.datos(filas);
*/

function Tabla(op) {
  // bloque: filas que se pintan de cada vez en “Todos” (pintar miles de filas de golpe bloquea el navegador varios segundos)
  this.op = $.extend({ porPagina: 10, bloque: 100, nombre: ["fila", "filas"], vacio: "No hay datos con estos filtros." }, op);
  this.$el = $(op.el).addClass("tabla-datos");
  // La caja de búsqueda queda fuera de lo que se repinta, para no perder el foco al escribir
  this.$el.html((op.buscar ? '<div class="t-busca buscador-caja"><i class="fa-solid fa-magnifying-glass"></i>' +
                 '<input type="search" placeholder="' + Tabla.esc(op.buscar) + '…" aria-label="' + Tabla.esc(op.buscar) + '"></div>' : '') +
                '<div class="t-cont"></div><div class="t-pop" role="dialog" hidden></div>');
  this.base = [];
  this.filtros = {};          // k -> [valores elegidos]
  this.contiene = {};         // columnas con filtro: "texto": k -> { q: texto normalizado, v: texto escrito }
  this.texto = "";            // búsqueda por texto, ya normalizada
  this.orden = op.orden || null;
  this.pagina = 0; this.mostradas = 0;
  this.todos = false;
  this.mostradas = 0;         // en “Todos”: cuántas filas hay pintadas (el resto se añade al bajar)
  this.abierto = null;        // id de la fila desplegada
  this._eventos();
}

Tabla.SIN_VALOR = "(Vacío)";
Tabla.norm = function (s) { return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); };
Tabla.esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
Tabla.n = function (n) { return Math.round(n || 0).toLocaleString("es-ES", { useGrouping: true }); };

Tabla.prototype.columnas = function () { return typeof this.op.cols === "function" ? this.op.cols() : this.op.cols; };
Tabla.prototype.col = function (k) { return $.grep(this.columnas(), function (c) { return c.k === k; })[0]; };
Tabla.prototype.txt = function (c, r) { return c.txt ? c.txt(r) : String(c.val(r) == null ? "" : c.val(r)); };

// Valor con el que filtra una columna (las de fecha filtran por año)
Tabla.prototype.vf = function (c, r) {
  if (c.filtro === "anyo") { var v = c.val(r); return v ? String(v).substr(0, 4) : "(Sin fecha)"; }
  var t = this.txt(c, r);
  return t === "" ? Tabla.SIN_VALOR : t;
};

Tabla.prototype.pasa = function (r, excepto) {
  if (this.texto) {
    // El texto normalizado de cada fila se calcula una vez y se guarda (r._texto): con miles de filas la búsqueda va fluida
    var self = this, t = r._texto || (r._texto = Tabla.norm($.map(this.columnas(), function (c) { return self.txt(c, r); }).join(" ")));
    if (!this.texto.split(/\s+/).every(function (p) { return t.indexOf(p) >= 0; })) return false;
  }
  for (var k in this.filtros) {
    if (k === excepto) continue;
    var c = this.col(k);
    if (c && this.filtros[k].indexOf(this.vf(c, r)) < 0) return false;
  }
  // Filtros “contiene” (columnas de texto): deben aparecer todas las palabras escritas, sin distinguir mayúsculas ni tildes.
  // El texto normalizado de la celda se guarda en la fila (r._n_columna) para no recalcularlo en cada pulsación.
  for (var kt in this.contiene) {
    if (kt === excepto) continue;
    var ct = this.col(kt), nt = "_n_" + kt;
    if (!ct) continue;
    var tt = r[nt] !== undefined ? r[nt] : (r[nt] = Tabla.norm(this.txt(ct, r)));
    if (!this.contiene[kt].q.split(/\s+/).every(function (p) { return tt.indexOf(p) >= 0; })) return false;
  }
  return true;
};

Tabla.prototype.filtradas = function (excepto) {
  var self = this;
  return this.base.filter(function (r) { return self.pasa(r, excepto); });
};

Tabla.prototype.ordenadas = function () {
  var f = this.filtradas(), o = this.orden, c = o && this.col(o.k);
  if (!c) return f;
  var s = o.asc ? 1 : -1;
  return f.slice().sort(function (a, b) {
    var x = c.val(a), y = c.val(b);
    if (typeof x === "string") { x = x.toLowerCase(); y = String(y).toLowerCase(); return x.localeCompare(y, "es") * s; }
    return ((x < y) ? -1 : (x > y) ? 1 : 0) * s;
  });
};

Tabla.prototype.datos = function (filas) {
  this.base = filas;
  // Los filtros de columna se conservan, pero se quitan valores que ya no existen
  this._render();
  this._avisar();
};

Tabla.prototype._avisar = function () { if (this.op.alFiltrar) this.op.alFiltrar(this); };

Tabla.prototype.abrir = function (id) {
  this.abierto = id;
  if (id !== null) {
    var orden = this.ordenadas(), self = this;
    var pos = -1; $.each(orden, function (i, r) { if (self.op.id(r) === id) { pos = i; return false; } });
    if (pos >= 0 && !this.todos) this.pagina = Math.floor(pos / this.op.porPagina);
    if (pos >= 0 && this.todos && pos >= this.mostradas) this.mostradas = pos + this.op.bloque;
  }
  this._render();
  if (this.op.alAbrir) this.op.alAbrir(id === null ? null : this._fila(id));
};

Tabla.prototype._fila = function (id) { var self = this; return $.grep(this.base, function (r) { return String(self.op.id(r)) === String(id); })[0] || null; };

Tabla.prototype.limpiar = function (k) {
  if (!k || k === "_texto") { this.texto = ""; this.$el.find(".t-busca input").val(""); }
  if (k) { delete this.filtros[k]; delete this.contiene[k]; } else { this.filtros = {}; this.contiene = {}; }
  this.pagina = 0; this.mostradas = 0;
  this._render();
  this._avisar();
};

/* ---------- Pintado ---------- */
Tabla.prototype._render = function () {
  var self = this, cols = this.columnas(), filas = this.ordenadas(), n = filas.length, total = this.base.length;
  var pp = this.todos ? Math.max(n, 1) : this.op.porPagina, paginas = Math.max(1, Math.ceil(n / pp));
  if (this.pagina >= paginas) this.pagina = paginas - 1;
  var desde = this.pagina * pp, ver = filas.slice(desde, desde + pp), nom = this.op.nombre;
  // “Todos”: solo se pintan las primeras filas; _masFilas() añade el resto por bloques al acercarse al final
  if (this.todos) {
    this.mostradas = Math.min(n, Math.max(this.mostradas, this.op.bloque));
    ver = filas.slice(0, this.mostradas);
    this._ordenadas = filas;
  }
  var hayFiltros = Object.keys(this.filtros).length > 0 || Object.keys(this.contiene).length > 0 || !!this.texto;

  // Barra superior en una sola línea: recuento a la izquierda, paginación en el centro, filas por página y Excel a la derecha.
  // Al cambiar de página la tabla sube a la vista y la paginación sigue a mano.
  var h = '<div class="t-barra"><div class="t-cuenta"><b>' + Tabla.n(n) + '</b> ' + (n === 1 ? nom[0] : nom[1]) +
          (n !== total ? ' <span>de ' + Tabla.n(total) + '</span>' : '') + '</div><div class="t-nav">';
  if (n) {
    h += '<span class="t-mostrando">Mostrando ' + Tabla.n(desde + 1) + '–' + Tabla.n(this.todos ? ver.length : Math.min(desde + pp, n)) + ' de ' + Tabla.n(n) + '</span>';
    if (paginas > 1) {
      var p = this.pagina, b = function (pg, txt, etq, dis, act) {
        return '<button type="button" data-p="' + pg + '"' + (dis ? ' disabled' : '') + (act ? ' class="activo" aria-current="page"' : '') + ' aria-label="' + etq + '">' + txt + '</button>';
      };
      h += '<nav class="t-pags" aria-label="Paginación">' + b(0, '<i class="fa-solid fa-angles-left"></i>', "Primera página", p === 0) +
           b(p - 1, '<i class="fa-solid fa-angle-left"></i>', "Página anterior", p === 0);
      var ult = -1;
      for (var k = 0; k < paginas; k++) {
        if (k === 0 || k === paginas - 1 || Math.abs(k - p) <= 1) {
          if (ult >= 0 && k - ult > 1) h += '<span class="t-salto">…</span>';
          h += b(k, k + 1, "Página " + (k + 1), false, k === p); ult = k;
        }
      }
      h += b(p + 1, '<i class="fa-solid fa-angle-right"></i>', "Página siguiente", p === paginas - 1) +
           b(paginas - 1, '<i class="fa-solid fa-angles-right"></i>', "Última página", p === paginas - 1) + '</nav>';
    }
  }
  h += '</div><div class="t-acc"><div class="pildoras t-pp" role="group" aria-label="Filas por página"><button type="button" data-v="pagina"' + (this.todos ? '' : ' class="activo"') + '>' + this.op.porPagina + '</button>' +
       '<button type="button" data-v="todos"' + (this.todos ? ' class="activo"' : '') + '>Todos</button></div>' +
       (this.op.excel ? '<button type="button" class="t-excel"><i class="fa-solid fa-file-excel"></i> Excel</button>' : '') +
       (this.op.pdf ? '<button type="button" class="t-excel t-pdf"><i class="fa-solid fa-file-pdf"></i> PDF</button>' : '') +
       (this.op.csv ? '<button type="button" class="t-excel t-csv"><i class="fa-solid fa-file-csv"></i> CSV</button>' : '') + '</div></div>';

  // Filtros de columna activos, en su propia línea bajo la barra
  if (hayFiltros) {
    h += '<div class="t-filtros">';
    if (this.texto) h += '<button type="button" class="t-chip" data-k="_texto" title="Quitar la búsqueda"><i class="fa-solid fa-magnifying-glass"></i>Texto: ' +
                         Tabla.esc(this.$el.find(".t-busca input").val().trim()) + ' <i class="fa-solid fa-xmark"></i></button>';
    $.each(this.filtros, function (k, vals) {
      var c = self.col(k); if (!c) return;
      h += '<button type="button" class="t-chip" data-k="' + k + '" title="Quitar este filtro"><i class="fa-solid fa-filter"></i>' + Tabla.esc(c.t) + ': ' +
           Tabla.esc(vals.length === 1 ? vals[0] : vals.length + " valores") + ' <i class="fa-solid fa-xmark"></i></button>';
    });
    $.each(this.contiene, function (k, f) {
      var c = self.col(k); if (!c) return;
      h += '<button type="button" class="t-chip" data-k="' + k + '" title="Quitar este filtro"><i class="fa-solid fa-magnifying-glass"></i>' + Tabla.esc(c.t) + ' contiene: “' +
           Tabla.esc(f.v) + '” <i class="fa-solid fa-xmark"></i></button>';
    });
    h += '<button type="button" class="t-borrar"><i class="fa-solid fa-filter-circle-xmark"></i> Borrar filtros</button></div>';
  }

  // Tabla
  h += '<div class="tabla-wrap"><table class="t-tabla"><colgroup>';
  $.each(cols, function (i, c) { h += '<col class="col-' + c.k + '">'; });
  h += '</colgroup><thead>';
  if (this.op.cabGrupos) {
    h += '<tr class="t-cab-grupos">';
    $.each(this.op.cabGrupos, function (i, g) { h += '<th colspan="' + g.n + '" class="' + (g.cls || "") + '">' + Tabla.esc(g.t) + '</th>'; });
    h += '</tr>';
  }
  h += '<tr class="t-cab">';
  $.each(cols, function (i, c) {
    var ord = self.orden && self.orden.k === c.k ? (self.orden.asc ? " asc" : " desc") : "";
    var fil = self.filtros[c.k] || self.contiene[c.k] ? " activo" : "";
    // Columnas de texto: lupa (se busca escribiendo); el resto: embudo (lista de valores)
    var ico = c.filtro === "texto" ? "fa-magnifying-glass" : "fa-filter", tit = c.filtro === "texto" ? "Buscar en " : "Filtrar ";
    h += '<th class="' + (c.cls || "") + ord + '"><span class="t-th"><button type="button" class="t-ord" data-k="' + c.k + '" title="' + Tabla.esc(c.tit ? c.tit + ". " : "") + 'Ordenar">' + Tabla.esc(c.t) + '</button>' +
         (c.filtro === false ? '' : '<button type="button" class="t-fil' + fil + '" data-k="' + c.k + '" aria-label="' + tit + Tabla.esc(c.t) + '" title="' + tit + Tabla.esc(c.t).toLowerCase() + '"><i class="fa-solid ' + ico + '"></i></button>') +
         '</span></th>';
  });
  h += '</tr></thead><tbody>';
  h += this._filasHtml(ver);
  if (!ver.length) h += '<tr><td colspan="' + cols.length + '" class="sin-datos">' + this.op.vacio + '</td></tr>';
  h += '</tbody>';
  // Fila de total: fija al pie y fuera de los filtros (el contenido lo decide op.pie)
  var pie = this.op.pie ? this.op.pie() : null;
  if (pie) {
    h += '<tfoot><tr' + (this.op.alPie ? ' class="t-clic-pie" tabindex="0"' : '') + (pie.cls ? ' data-marca="' + pie.cls + '"' : '') + '>';
    $.each(cols, function (j, c) { h += '<td class="' + (c.cls || "") + '">' + (c.htmlPie ? c.htmlPie(pie) : Tabla.esc(self.txt(c, pie))) + '</td>'; });
    h += '</tr></tfoot>';
  }
  h += '</table>';
  // Aviso al pie mientras quedan filas por pintar en “Todos”: cuando se acerca a la vista, se pinta el bloque siguiente
  if (this.todos && ver.length < n) h += '<div class="t-mas"><i class="fa-solid fa-spinner fa-spin"></i> <span></span></div>';
  h += '</div>';
  this.$el.toggleClass("t-todos", this.todos).children(".t-cont").html(h);
  this._vigilarFinal();

  var $d = this.$el.find(".t-detalle-cont");
  if ($d.length) {
    // El detalle ocupa el ancho visible de la tabla y no se mueve con su scroll horizontal (si la tabla es más ancha que la pantalla)
    $d.css("width", this.$el.find(".tabla-wrap")[0].clientWidth);
    if (this.op.trasDetalle) this.op.trasDetalle($d, this._fila(this.abierto));
  }
};

// HTML de una lista de filas (y de la ficha desplegada, si una de ellas está abierta)
Tabla.prototype._filasHtml = function (filas) {
  var self = this, cols = this.columnas(), h = "";
  // Sólo las filas que hacen algo al pulsarlas llevan la clase t-clic (cursor de mano y foco con el teclado)
  var clic = function (r) { return self.op.detalle || (self.op.alClic && (!self.op.clicable || self.op.clicable(r))); };
  $.each(filas, function (i, r) {
    var id = self.op.id(r), abierta = self.op.detalle && id === self.abierto, marcada = self.op.marcada && self.op.marcada(r);
    h += '<tr data-id="' + id + '"' + (clic(r) ? ' tabindex="0"' : '') + (self.op.detalle ? ' aria-expanded="' + abierta + '"' : '') +
         ' class="' + (clic(r) ? 't-clic' : '') + (abierta ? ' abierta' : '') + (marcada ? ' marcada' : '') + '"' + (self.op.marcada ? ' aria-pressed="' + !!marcada + '"' : '') + '>';
    $.each(cols, function (j, c) { h += '<td class="' + (c.cls || "") + '">' + (c.html ? c.html(r) : Tabla.esc(self.txt(c, r))) + '</td>'; });
    h += '</tr>';
    if (abierta) h += '<tr class="t-detalle"><td colspan="' + cols.length + '"><div class="t-detalle-cont"></div></td></tr>';
  });
  return h;
};

/* ---------- “Todos”: pintado por bloques al bajar ---------- */
// Vigila el aviso del pie: cuando está a menos de 1.000 px de verse, pinta el bloque siguiente.
// Tabla.raiz() es el elemento con la barra de desplazamiento (en el RSJ, #ajaxContent; por defecto, la ventana).
Tabla.raiz = function () { return null; };
Tabla.prototype._vigilarFinal = function () {
  var self = this, mas = this.$el.find(".t-cont .t-mas")[0];
  if (this._vigia) { this._vigia.disconnect(); this._vigia = null; }
  if (!mas) return;
  $(mas).children("span").text("Mostrando " + Tabla.n(this.mostradas) + " de " + Tabla.n(this._ordenadas.length) + " · al bajar se cargan más");
  if (!("IntersectionObserver" in window)) { this._masFilas(this._ordenadas.length); return; }   // navegadores antiguos: todas de una vez
  this._vigia = new IntersectionObserver(function (ents) {
    if (ents[0].isIntersecting) self._masFilas();
  }, { root: Tabla.raiz(), rootMargin: "0px 0px 1000px 0px" });
  this._vigia.observe(mas);
};

// Añade al final de la tabla el bloque siguiente (o hasta “hasta” filas), sin repintar lo que ya hay
Tabla.prototype._masFilas = function (hasta) {
  var filas = this._ordenadas, desde = this.mostradas;
  hasta = Math.min(filas.length, hasta || desde + this.op.bloque);
  if (hasta <= desde) return;
  this.$el.find(".t-cont tbody")[0].insertAdjacentHTML("beforeend", this._filasHtml(filas.slice(desde, hasta)));
  this.mostradas = hasta;
  this.$el.find(".t-cont .t-mostrando").text("Mostrando 1–" + Tabla.n(hasta) + " de " + Tabla.n(filas.length));
  if (hasta >= filas.length) { this.$el.find(".t-cont .t-mas").remove(); if (this._vigia) this._vigia.disconnect(); return; }
  this._vigilarFinal();   // si el aviso sigue cerca de la vista, se vuelve a disparar y se pinta otro bloque
};

/* ---------- Filtro de columna (desplegable con los valores de la columna) ---------- */
Tabla.prototype._abrirFiltro = function ($btn) {
  var self = this, k = $btn.data("k"), c = this.col(k), $pop = this.$el.children(".t-pop");
  $pop.css("width", c.anchoFiltro ? c.anchoFiltro + "px" : "");   // anchoFiltro: desplegable más ancho para valores largos
  if (c.filtro === "texto") { this._abrirFiltroTexto($btn, c); return; }
  var cuenta = {};
  $.each(this.filtradas(k), function (i, r) { var v = self.vf(c, r); cuenta[v] = (cuenta[v] || 0) + 1; });
  // Los valores elegidos que ya no aparecen se siguen mostrando (a cero) para poder desmarcarlos
  $.each(this.filtros[k] || [], function (i, v) { if (!(v in cuenta)) cuenta[v] = 0; });
  var vals = Object.keys(cuenta).sort(function (a, b) {
    if (a === Tabla.SIN_VALOR || a === "(Sin fecha)") return 1;
    if (b === Tabla.SIN_VALOR || b === "(Sin fecha)") return -1;
    if (c.filtro === "anyo") return b.localeCompare(a);
    if (c.num) return parseFloat(a.replace(/\./g, "").replace(",", ".")) - parseFloat(b.replace(/\./g, "").replace(",", "."));
    return a.localeCompare(b, "es");
  });
  var sel = this.filtros[k];
  var h = '<div class="t-pop-cab"><b><i class="fa-solid fa-filter"></i> ' + Tabla.esc(c.t) + '</b><button type="button" class="t-pop-x" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>' +
          (vals.length > 8 ? '<div class="t-pop-busca"><i class="fa-solid fa-magnifying-glass"></i><input type="search" placeholder="Buscar valor..." aria-label="Buscar valor"></div>' : '') +
          '<label class="t-pop-todos"><input type="checkbox"' + (!sel ? ' checked' : '') + '> (Seleccionar todo)</label><div class="t-pop-lista">';
  $.each(vals, function (i, v) {
    h += '<label data-v="' + Tabla.esc(v) + '"><input type="checkbox" value="' + Tabla.esc(v) + '"' + (!sel || sel.indexOf(v) >= 0 ? ' checked' : '') + '><span>' +
         Tabla.esc(v) + '</span><em>' + Tabla.n(cuenta[v]) + '</em></label>';
  });
  h += '</div><div class="t-pop-pie"><button type="button" class="t-pop-limpiar"' + (sel ? '' : ' disabled') + '><i class="fa-solid fa-eraser"></i> Limpiar filtro</button>' +
       '<button type="button" class="t-pop-ok">Aceptar</button></div>';
  $pop.html(h).data("k", k).prop("hidden", false);

  // Posición: bajo el botón, sin salirse por la derecha
  var oe = this.$el.offset(), ob = $btn.offset(), w = $pop.outerWidth();
  var left = Math.max(0, Math.min(ob.left - oe.left - w + $btn.outerWidth() + 8, this.$el.width() - w));
  $pop.css({ top: ob.top - oe.top + $btn.outerHeight() + 6, left: left });
  $pop.find("input[type=search]").focus();
};

// Columnas de texto (demandantes, asunto...): una caja donde se escribe parte del texto; la tabla se filtra al escribir
Tabla.prototype._abrirFiltroTexto = function ($btn, c) {
  var $pop = this.$el.children(".t-pop"), f = this.contiene[c.k];
  $pop.html('<div class="t-pop-cab"><b><i class="fa-solid fa-magnifying-glass"></i> Buscar en ' + Tabla.esc(c.t).toLowerCase() + '</b>' +
            '<button type="button" class="t-pop-x" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>' +
            '<div class="t-pop-busca"><i class="fa-solid fa-magnifying-glass"></i><input type="text" class="t-pop-texto" placeholder="Escriba parte del texto..." ' +
            'aria-label="Texto a buscar" value="' + Tabla.esc(f ? f.v : "") + '"></div>' +
            '<div class="t-pop-ayuda">Se muestran los que contienen todas las palabras escritas, sin distinguir mayúsculas ni tildes.</div>' +
            '<div class="t-pop-cuenta"></div>' +
            '<div class="t-pop-pie"><button type="button" class="t-pop-limpiar"' + (f ? '' : ' disabled') + '><i class="fa-solid fa-eraser"></i> Limpiar filtro</button>' +
            '<button type="button" class="t-pop-ok">Aceptar</button></div>').data("k", c.k).prop("hidden", false);
  this._cuentaTexto();
  var oe = this.$el.offset(), ob = $btn.offset(), w = $pop.outerWidth();
  $pop.css({ top: ob.top - oe.top + $btn.outerHeight() + 6, left: Math.max(0, Math.min(ob.left - oe.left - w + $btn.outerWidth() + 8, this.$el.width() - w)) });
  var $i = $pop.find(".t-pop-texto").focus(); $i[0].setSelectionRange($i.val().length, $i.val().length);
};

// Aplica lo escrito en la caja de una columna de texto
Tabla.prototype._aplicarTexto = function (v) {
  var $pop = this.$el.children(".t-pop"), k = $pop.data("k"), q = Tabla.norm(v).trim();
  if (q) this.contiene[k] = { q: q, v: v.trim() }; else delete this.contiene[k];
  $pop.find(".t-pop-limpiar").prop("disabled", !q);
  this.pagina = 0; this.mostradas = 0;
  this._render();
  this._avisar();
  this._cuentaTexto();
};

// Recuento bajo la caja: cuántas filas quedan con lo escrito
Tabla.prototype._cuentaTexto = function () {
  var $pop = this.$el.children(".t-pop"), n = this.filtradas().length, nom = this.op.nombre;
  $pop.find(".t-pop-cuenta").html('<b>' + Tabla.n(n) + '</b> ' + (n === 1 ? nom[0] : nom[1]));
};

Tabla.prototype._aplicarFiltro = function () {
  var $pop = this.$el.children(".t-pop"), k = $pop.data("k");
  var $todas = $pop.find(".t-pop-lista input"), $marcadas = $todas.filter(":checked");
  $pop.find(".t-pop-todos input").prop({ checked: $marcadas.length === $todas.length, indeterminate: $marcadas.length > 0 && $marcadas.length < $todas.length });
  if ($marcadas.length === $todas.length) delete this.filtros[k];
  else this.filtros[k] = $marcadas.map(function () { return this.value; }).get();
  $pop.find(".t-pop-limpiar").prop("disabled", !this.filtros[k]);
  this.pagina = 0; this.mostradas = 0;
  this._render();
  this._avisar();
};

Tabla.prototype._cerrarFiltro = function () { this.$el.children(".t-pop").prop("hidden", true).empty(); };

/* ---------- Eventos (delegados: sobreviven a cada repintado) ---------- */
Tabla.prototype._eventos = function () {
  var self = this, $el = this.$el;

  // Una tabla puede contener otra (la de documentos va dentro de la ficha desplegada del catálogo): cada tabla atiende sólo
  // los clics de sus propios elementos, no los que le llegan desde la tabla anidada.
  function en(evento, selector, fn) {
    $el.on(evento, selector, function (e) {
      if ($(this).closest(".tabla-datos")[0] !== $el[0]) return;
      return fn.call(this, e);
    });
  }

  en("click", ".t-ord", function () {
    var k = $(this).data("k");
    self.orden = { k: k, asc: self.orden && self.orden.k === k ? !self.orden.asc : true };
    self.mostradas = 0;
    self._render();
  });
  en("click", ".t-fil", function (e) {
    e.stopPropagation();
    var $pop = $el.children(".t-pop");
    if (!$pop.prop("hidden") && $pop.data("k") === $(this).data("k")) self._cerrarFiltro(); else self._abrirFiltro($(this));
  });
  en("click", ".t-chip", function () { self.limpiar($(this).data("k")); });
  en("click", ".t-borrar", function () { self._cerrarFiltro(); self.limpiar(); });
  en("click", ".t-pp button", function () { self.todos = $(this).data("v") === "todos"; self.pagina = 0; self.mostradas = 0; self._render(); });
  en("click", ".t-pags button", function () { self.pagina = +$(this).data("p"); self._render(); self._alInicio(); });
  en("click", ".t-excel:not(.t-pdf):not(.t-csv)", function () { self.op.excel(self); });
  en("click", ".t-pdf", function () { self.op.pdf(self); });
  en("click", ".t-csv", function () { self.op.csv(self); });
  var espera;
  en("input", ".t-busca input", function () {
    var v = this.value;
    clearTimeout(espera);
    espera = setTimeout(function () { self.texto = Tabla.norm(v).trim(); self.pagina = 0; self.mostradas = 0; self._render(); self._avisar(); }, 150);
  });

  // Fila desplegable
  en("click", "tbody tr.t-clic", function (e) {
    if ($(e.target).closest("a, button").length) return;
    var id = $(this).data("id");
    if (!self.op.detalle) { self.op.alClic(self._fila(id)); return; }
    self.abrir(self.abierto === id ? null : id);
    if (self.abierto !== null) self._alFila();
  });
  en("keydown", "tbody tr.t-clic", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $(this).trigger("click"); } });

  // Fila de total
  en("click", "tfoot tr.t-clic-pie", function () { self.op.alPie(); });
  en("keydown", "tfoot tr.t-clic-pie", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); self.op.alPie(); } });

  // Desplegable de filtro
  var $pop = $el.children(".t-pop");
  $pop.on("click", function (e) { e.stopPropagation(); });
  $pop.on("change", ".t-pop-lista input", function () { self._aplicarFiltro(); });
  $pop.on("change", ".t-pop-todos input", function () {
    var visibles = $pop.find(".t-pop-lista label:visible input");
    visibles.prop("checked", this.checked);
    self._aplicarFiltro();
  });
  $pop.on("input", "input[type=search]", function () {
    var q = this.value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    $pop.find(".t-pop-lista label").each(function () {
      $(this).toggle(String($(this).data("v")).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().indexOf(q) >= 0);
    });
  });
  var esperaTexto;
  $pop.on("input", ".t-pop-texto", function () {
    var v = this.value;
    clearTimeout(esperaTexto);
    esperaTexto = setTimeout(function () { self._aplicarTexto(v); }, 250);
  });
  $pop.on("keydown", ".t-pop-texto", function (e) { if (e.key === "Enter") { clearTimeout(esperaTexto); self._aplicarTexto(this.value); self._cerrarFiltro(); } });
  $pop.on("click", ".t-pop-limpiar", function () { self._cerrarFiltro(); self.limpiar($pop.data("k")); });
  $pop.on("click", ".t-pop-ok, .t-pop-x", function () { self._cerrarFiltro(); });
  // Cerrar al pulsar fuera o con Escape. Las tablas que se recrean (la de documentos de cada ficha) sueltan su manejador
  // en cuanto su elemento sale de la página.
  var ns = ".tabla" + (Tabla.cuenta = (Tabla.cuenta || 0) + 1);
  $(document).on("click" + ns + " keydown" + ns, function (e) {
    if (!$.contains(document.documentElement, $el[0])) { $(document).off(ns); return; }
    if ($pop.prop("hidden")) return;
    if (e.type === "click" || e.key === "Escape") self._cerrarFiltro();
  });
};

// Desplazamiento de la página. La página puede sustituirlo (p. ej. para descontar una cabecera fija o
// para mover la página que contiene el iframe): Tabla.irA = function (y, siSube) { ... }
Tabla.irA = function (y, soloSiSube) {
  if (soloSiSube && $(window).scrollTop() <= y) return;
  $("html, body").animate({ scrollTop: y }, 300);
};
Tabla.prototype._alInicio = function () { Tabla.irA(this.$el.offset().top, true); };
Tabla.prototype._alFila = function () {
  var $f = this.$el.find("tr.abierta");
  if ($f.length) Tabla.irA($f.offset().top, false);
};

/* ---------- Exportación: filas filtradas y ordenadas (todas, no sólo la página) ---------- */
// Columnas que salen en el Excel: todas menos las marcadas con excel: false (p. ej. un enlace)
Tabla.prototype.columnasExcel = function () { return $.grep(this.columnas(), function (c) { return c.excel !== false; }); };

Tabla.prototype.filasExcel = function () {
  var self = this, cols = this.columnasExcel();
  return this.ordenadas().map(function (r) {
    return cols.map(function (c) { return c.xl ? c.xl(r) : c.num ? +c.val(r) : self.txt(c, r); });
  });
};

// Descripción de los filtros de columna, para la cabecera del Excel
Tabla.prototype.textoFiltros = function () {
  var self = this;
  return (this.texto ? ["Texto: " + this.$el.find(".t-busca input").val().trim()] : [])
    .concat($.map(this.filtros, function (vals, k) { var c = self.col(k); return c ? c.t + ": " + vals.join(", ") : null; }))
    .concat($.map(this.contiene, function (f, k) { var c = self.col(k); return c ? c.t + " contiene: " + f.v : null; }));
};
