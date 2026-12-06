/* Copia de /transparencia/resumen/web/js/tabla.js (añade: columnas con bajo: true, que no ocupan una columna sino una línea
   a todo el ancho bajo su fila, para textos largos (asunto, extracto) sin estrechar la tabla; encabezados que ordenan en tres pasos, ascendente, descendente y
   vuelta al orden inicial; estado() / ponerEstado() para volver a la tabla tal como se dejó; el texto de búsqueda de cada fila se guarda en r._texto;
   columnas con excel: false, que no salen en el Excel; en “Todos”, las filas se pintan por bloques al bajar;
   columnas con filtro: "texto", que se filtran escribiendo parte del texto en vez de con la lista de valores;
   filas filtradas y ordenadas guardadas mientras no cambie el estado, y texto de búsqueda preparado por tandas al llegar los datos;
   filtros desde / hasta de /tributos_griar/comun/tabla.js: filtro: "importes" | "numeros" | "fechas", con num(r) que devuelve el
   importe, el número o la fecha como aaaammdd (null si no tiene) y, para las fechas, op.calendario para elegirlas en un calendario).
   Tabla de datos: ordenar por columna, filtro por columna con sus valores (como el autofiltro de Excel),
   limpiar un filtro o todos, paginación (10 por página o todas), fila desplegable con detalle y exportación a Excel (js/excel.js).

   Uso:
     var t = new Tabla({
       el: "#catalogo", nombre: ["indicador", "indicadores"],
       id: function (r) { return r.i; },
       cols: [ { k, t, cls: "izq" | "der", val(r), txt(r), html(r), filtro: true | "anyo" | "texto" | "importes" | "numeros" | "fechas" | false, num: true | num(r), ancho: 20, excel: false, ordenable: false,
                  orden: ["Lunes", …] | "valor" }, ... ]   // o una función que las devuelva. orden: orden propio de la columna
                  // en su filtro y al ordenarla (lista de valores, o “valor” para números escritos como texto: horas 0 … 23)
       orden: { k: "t", asc: true },
       detalle: true, trasDetalle: function ($celda, r) {}, alAbrir: function (r | null) {},
       alClic: function (r) {}, clicable: function (r) { return true; },   // filas sin detalle que hacen algo al pulsarlas
       alFiltrar: function (tabla) {},
       calendario: function ($cajas, $hueco) {},   // pone un calendario en las cajas de los filtros de fechas (si no, se escriben dd/mm/aaaa)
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
                 '<input type="search" placeholder="' + Tabla.esc(op.buscar) + '…" aria-label="' + Tabla.esc(op.buscar) + '"' +
                 // ancho según el texto de ayuda, para que no se corte (sin pasar del ancho de la tabla)
                 ' style="width: calc(' + (op.buscar.length + 2) + 'ch + 44px)"></div>' : '') +
                '<div class="t-cont"></div><div class="t-pop" role="dialog" hidden></div>');
  this.base = [];
  this.filtros = {};          // k -> [valores elegidos]
  this.contiene = {};         // columnas con filtro: "texto": k -> { q: texto normalizado, v: texto escrito }
  this.rangos = {};           // columnas con filtro "importes", "numeros" o "fechas": k -> { min, max } (null = sin límite)
  this.texto = "";            // búsqueda por texto, ya normalizada
  this.orden = op.orden || null;
  this.ordenInicial = op.orden || null;   // al pulsar por tercera vez un encabezado se vuelve a este orden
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

// Texto normalizado de una fila para la búsqueda (todas sus columnas, sin tildes y en minúsculas). Se calcula una vez y se
// guarda en la fila (r._texto); _preparar() lo calcula para todas por tandas en cuanto llegan los datos.
Tabla.prototype._textoFila = function (r) {
  var self = this;
  return r._texto || (r._texto = Tabla.norm($.map(this.columnas(), function (c) { return self.txt(c, r); }).join(" ")));
};

Tabla.prototype.pasa = function (r, excepto) {
  if (this.texto) {
    var t = this._textoFila(r);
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
  // Filtros desde / hasta (importes y fechas). Las filas sin importe o sin fecha no entran.
  for (var kr in this.rangos) {
    if (kr === excepto) continue;
    var cr = this.col(kr), g = this.rangos[kr];
    if (!cr) continue;
    var x = cr.num(r);
    if (x === null || (g.min !== null && x < g.min) || (g.max !== null && x > g.max)) return false;
  }
  return true;
};

/* ---------- Filas filtradas y ordenadas, guardadas ----------
   Cambiar de página, abrir una ficha o pintar las cifras no vuelve a filtrar ni a ordenar todas las filas: el resultado se
   guarda junto con el estado que lo produjo (filas, búsqueda, filtros y orden) y se reutiliza mientras ese estado no cambie.
   Se compara el estado entero (no hace falta avisar de cada cambio: también vale si alguien toca t.filtros o t.texto a mano). */
Tabla.prototype._estado = function (conOrden) {
  return JSON.stringify([this.texto, this.filtros, this.contiene, this.rangos, conOrden ? this.orden : null]);
};
Tabla.prototype._guardada = function (nombre, conOrden, calcular) {
  var g = this[nombre], e = this._estado(conOrden);
  if (g && g.base === this.base && g.estado === e) return g.filas;
  var filas = calcular.call(this);
  this[nombre] = { base: this.base, estado: e, filas: filas };
  return filas;
};

// Filas que pasan la búsqueda y los filtros (excepto: una columna cuyo filtro no se aplica, para la lista de su desplegable)
Tabla.prototype.filtradas = function (excepto) {
  var self = this, calcular = function () { return this.base.filter(function (r) { return self.pasa(r, excepto); }); };
  return excepto ? calcular.call(this) : this._guardada("_gFiltradas", false, calcular);
};

// Comparación de textos en español (el Collator es igual que localeCompare(..., "es") pero se crea una sola vez)
Tabla.comparar = window.Intl ? new Intl.Collator("es").compare : function (a, b) { return a.localeCompare(b, "es"); };

// Comparador del orden propio de una columna (col.orden), o null si no tiene: con lista, por su posición (lo que no está en
// ella, detrás y por orden alfabético); con “valor”, por número cuando lo son (horas “9” antes que “10”) y si no por texto.
Tabla.comparadorPropio = function (orden) {
  if ($.isArray(orden) && orden.length) {
    var pos = {}; $.each(orden, function (i, v) { pos[String(v)] = i; });
    return function (a, b) {
      var x = pos[String(a)], y = pos[String(b)];
      if (x !== undefined && y !== undefined) return x - y;
      if (x !== undefined) return -1;
      if (y !== undefined) return 1;
      return Tabla.comparar(String(a), String(b));
    };
  }
  if (orden === "valor") return function (a, b) {
    var x = parseFloat(String(a).replace(",", ".")), y = parseFloat(String(b).replace(",", "."));
    if (!isNaN(x) && !isNaN(y) && x !== y) return x - y;
    return Tabla.comparar(String(a), String(b));
  };
  return null;
};

Tabla.prototype.ordenadas = function () {
  return this._guardada("_gOrdenadas", true, function () {
    var f = this.filtradas(), o = this.orden, c = o && this.col(o.k);
    if (!c) return f;
    var s = o.asc ? 1 : -1;
    var propio = Tabla.comparadorPropio(c.orden);
    if (propio) {
      var cp = f.map(function (r, i) { return { r: r, i: i, v: c.val(r) }; });
      cp.sort(function (a, b) {
        if (a.v == null || b.v == null) return (a.v == null) - (b.v == null) || a.i - b.i;   // sin valor, al final
        return propio(a.v, b.v) * s || a.i - b.i;
      });
      return cp.map(function (x) { return x.r; });
    }
    // El valor de cada fila se calcula una sola vez (no en cada comparación): con decenas de miles de filas es varias veces más rápido
    var claves = f.map(function (r, i) { var v = c.val(r); return { r: r, i: i, v: typeof v === "string" ? v.toLowerCase() : v }; });
    claves.sort(function (a, b) {
      var x = a.v, y = b.v, d;
      if (typeof x === "string") d = Tabla.comparar(x, typeof y === "string" ? y : String(y).toLowerCase());
      else d = (x < y) ? -1 : (x > y) ? 1 : 0;
      return d * s || a.i - b.i;   // a igualdad, se mantiene el orden de llegada
    });
    return claves.map(function (x) { return x.r; });
  });
};

Tabla.prototype.datos = function (filas) {
  this.base = filas;
  // Los filtros de columna se conservan, pero se quitan valores que ya no existen
  this._render();
  this._avisar();
  this._preparar();
};

// Con la tabla ya pintada, calcula por tandas (sin bloquear la página) el texto de búsqueda de cada fila y el de sus columnas
// de texto: así la primera búsqueda va tan rápida como las siguientes. Si llegan otros datos, se empieza con los nuevos.
Tabla.prototype._preparar = function () {
  if (!this.op.buscar) return;
  var self = this, filas = this.base, i = 0, TANDA = 2000;
  var deTexto = $.grep(this.columnas(), function (c) { return c.filtro === "texto"; });
  function tanda() {
    if (self.base !== filas) return;
    for (var fin = Math.min(i + TANDA, filas.length); i < fin; i++) {
      var r = filas[i];
      self._textoFila(r);
      $.each(deTexto, function (j, c) { if (r["_n_" + c.k] === undefined) r["_n_" + c.k] = Tabla.norm(self.txt(c, r)); });
    }
    if (i < filas.length) self._preparando = setTimeout(tanda, 0);
  }
  clearTimeout(this._preparando);
  this._preparando = setTimeout(tanda, 50);   // primero que el navegador enseñe la tabla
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

// Estado de la tabla (búsqueda, filtros, orden, página y fila abierta), para guardarlo al salir de la página y recuperarlo al volver
Tabla.prototype.estado = function () {
  return { buscar: this.$el.find(".t-busca input").val() || "", texto: this.texto, filtros: this.filtros, contiene: this.contiene, rangos: this.rangos,
           orden: this.orden, pagina: this.pagina, todos: this.todos, abierto: this.abierto,
           izq: this.$el.find(".tabla-wrap").scrollLeft() || 0 };
};
Tabla.prototype.ponerEstado = function (e) {
  if (!e) return;
  this.$el.find(".t-busca input").val(e.buscar || "");
  this.texto = e.texto || ""; this.filtros = e.filtros || {}; this.contiene = e.contiene || {}; this.rangos = e.rangos || {};
  this.orden = e.orden || this.ordenInicial; this.pagina = e.pagina || 0; this.todos = !!e.todos; this.mostradas = 0;
  this.abierto = e.abierto === undefined ? null : e.abierto;
  this._render();
  this.$el.find(".tabla-wrap").scrollLeft(e.izq || 0);
  this._avisar();
};

Tabla.prototype._fila = function (id) { var self = this; return $.grep(this.base, function (r) { return self.op.id(r) === id; })[0] || null; };

Tabla.prototype.limpiar = function (k) {
  if (!k || k === "_texto") { this.texto = ""; this.$el.find(".t-busca input").val(""); }
  if (k) { delete this.filtros[k]; delete this.contiene[k]; delete this.rangos[k]; } else { this.filtros = {}; this.contiene = {}; this.rangos = {}; }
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
  var hayFiltros = Object.keys(this.filtros).length > 0 || Object.keys(this.contiene).length > 0 || Object.keys(this.rangos).length > 0 || !!this.texto;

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
       (this.op.excel ? '<button type="button" class="t-excel"><i class="fa-solid fa-file-excel"></i> Excel</button>' : '') + '</div></div>';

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
    $.each(this.rangos, function (k, g) {
      var c = self.col(k); if (!c) return;
      h += '<button type="button" class="t-chip" data-k="' + k + '" title="Quitar este filtro"><i class="fa-solid fa-filter"></i>' + Tabla.esc(c.t) + ': ' +
           Tabla.esc(Tabla.textoRango(g, c)) + ' <i class="fa-solid fa-xmark"></i></button>';
    });
    h += '<button type="button" class="t-borrar"><i class="fa-solid fa-filter-circle-xmark"></i> Borrar filtros</button></div>';
  }

  // Tabla (las columnas “bajo” no tienen encabezado: van en una línea bajo su fila)
  var vis = $.grep(cols, function (c) { return !c.bajo; });
  h += '<div class="tabla-wrap"><table class="t-tabla"><thead><tr>';
  $.each(vis, function (i, c) {
    var ord = self.orden && self.orden.k === c.k ? (self.orden.asc ? " asc" : " desc") : "";
    var fil = self.filtros[c.k] || self.contiene[c.k] || self.rangos[c.k] ? " activo" : "";
    // Columnas de texto: lupa (se busca escribiendo); el resto: embudo (lista de valores)
    var ico = c.filtro === "texto" ? "fa-magnifying-glass" : "fa-filter", tit = c.filtro === "texto" ? "Buscar en " : "Filtrar ";
    h += '<th class="' + (c.cls || "") + ord + '"><span class="t-th">' +
         (c.ordenable === false ? '<button type="button" class="t-ord" disabled>' + Tabla.esc(c.t) + '</button>'
                                : '<button type="button" class="t-ord" data-k="' + c.k + '" title="Ordenar">' + Tabla.esc(c.t) + '</button>') +
         (c.filtro === false ? '' : '<button type="button" class="t-fil' + fil + '" data-k="' + c.k + '" aria-label="' + tit + Tabla.esc(c.t) + '" title="' + tit + Tabla.esc(c.t).toLowerCase() + '"><i class="fa-solid ' + ico + '"></i></button>') +
         '</span></th>';
  });
  h += '</tr></thead><tbody>';
  h += this._filasHtml(ver);
  if (!ver.length) h += '<tr><td colspan="' + vis.length + '" class="sin-datos">' + this.op.vacio + '</td></tr>';
  h += '</tbody></table>';
  // Aviso al pie mientras quedan filas por pintar en “Todos”: cuando se acerca a la vista, se pinta el bloque siguiente
  if (this.todos && ver.length < n) h += '<div class="t-mas"><i class="fa-solid fa-spinner fa-spin"></i> <span></span></div>';
  h += '</div>';
  var izq = this.$el.find(".tabla-wrap").scrollLeft() || 0;   // al ordenar o filtrar se conserva el desplazamiento horizontal
  this.$el.children(".t-cont").html(h);
  if (izq) this.$el.find(".tabla-wrap").scrollLeft(izq);
  this._vigilarFinal();
  this._seguirFiltro();

  var $d = this.$el.find(".t-detalle-cont");
  if ($d.length) {
    // El detalle ocupa el ancho visible de la tabla y no se mueve con su scroll horizontal (si la tabla es más ancha que la pantalla)
    $d.css("width", this.$el.find(".tabla-wrap")[0].clientWidth);
    if (this.op.trasDetalle) this.op.trasDetalle($d, this._fila(this.abierto));
  }
};

// HTML de una lista de filas (y de la ficha desplegada, si una de ellas está abierta)
Tabla.prototype._filasHtml = function (filas, desde) {
  var self = this, todas = this.columnas(), h = "";
  var cols = $.grep(todas, function (c) { return !c.bajo; }), bajo = $.grep(todas, function (c) { return c.bajo; });
  // Sólo las filas que hacen algo al pulsarlas llevan la clase t-clic (cursor de mano y foco con el teclado)
  var clic = function (r) { return self.op.detalle || (self.op.alClic && (!self.op.clicable || self.op.clicable(r))); };
  $.each(filas, function (i, r) {
    var id = self.op.id(r), abierta = self.op.detalle && id === self.abierto;
    // Línea de abajo: las columnas “bajo” que tengan texto, con su título delante
    var sub = $.map(bajo, function (c) { var t = self.txt(c, r); return t ? '<span class="t-bajo-dato"><b>' + Tabla.esc(c.t) + '</b> ' + (c.html ? c.html(r) : Tabla.esc(t)) + '</span>' : null; }).join("");
    // Bandas alternas por expediente (no por <tr>): la fila y su línea de abajo llevan la misma
    var cls = (clic(r) ? 't-clic' : '') + (abierta ? ' abierta' : '') + (((desde || 0) + i) % 2 ? ' t-par' : '');
    h += '<tr data-id="' + id + '"' + (clic(r) ? ' tabindex="0"' : '') + (self.op.detalle ? ' aria-expanded="' + abierta + '"' : '') +
         ' class="' + cls + (sub ? ' con-bajo' : '') + '">';
    $.each(cols, function (j, c) { h += '<td class="' + (c.cls || "") + '">' + (c.html ? c.html(r) : Tabla.esc(self.txt(c, r))) + '</td>'; });
    h += '</tr>';
    if (sub) h += '<tr data-id="' + id + '" class="t-bajo ' + cls + '"><td colspan="' + cols.length + '"><div class="t-bajo-cont">' + sub + '</div></td></tr>';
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
  this.$el.find(".t-cont tbody")[0].insertAdjacentHTML("beforeend", this._filasHtml(filas.slice(desde, hasta), desde));
  this.mostradas = hasta;
  this.$el.find(".t-cont .t-mostrando").text("Mostrando 1–" + Tabla.n(hasta) + " de " + Tabla.n(filas.length));
  if (hasta >= filas.length) { this.$el.find(".t-cont .t-mas").remove(); if (this._vigia) this._vigia.disconnect(); return; }
  this._vigilarFinal();   // si el aviso sigue cerca de la vista, se vuelve a disparar y se pinta otro bloque
};

/* ---------- Filtro de columna (desplegable con los valores de la columna) ---------- */
Tabla.prototype._abrirFiltro = function ($btn) {
  var self = this, k = $btn.data("k"), c = this.col(k), $pop = this.$el.children(".t-pop");
  if (c.filtro === "texto") { this._abrirFiltroTexto($btn, c); return; }
  if (Tabla.RANGOS[c.filtro]) { this._abrirFiltroRango($btn, c); return; }
  var cuenta = {};
  $.each(this.filtradas(k), function (i, r) { var v = self.vf(c, r); cuenta[v] = (cuenta[v] || 0) + 1; });
  // Los valores elegidos que ya no aparecen se siguen mostrando (a cero) para poder desmarcarlos
  $.each(this.filtros[k] || [], function (i, v) { if (!(v in cuenta)) cuenta[v] = 0; });
  var propio = Tabla.comparadorPropio(c.orden);
  var vals = Object.keys(cuenta).sort(function (a, b) {
    if (a === Tabla.SIN_VALOR || a === "(Sin fecha)") return 1;
    if (b === Tabla.SIN_VALOR || b === "(Sin fecha)") return -1;
    if (propio) return propio(a, b);
    if (c.filtro === "anyo") return b.localeCompare(a);
    if (c.num && typeof c.num !== "function") return parseFloat(a.replace(/\./g, "").replace(",", ".")) - parseFloat(b.replace(/\./g, "").replace(",", "."));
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

  this._situarFiltro($btn);
  $pop.find("input[type=search]").focus();
};

// Coloca el desplegable de un filtro al lado de su columna (a la derecha o, si no cabe, a la izquierda), para que la columna
// se siga viendo mientras se filtra; si no cabe a ningún lado, bajo el botón. Antes, la columna se desplaza a la vista.
Tabla.prototype._situarFiltro = function ($btn) {
  var $pop = this.$el.children(".t-pop"), k = $pop.data("k");
  this._verColumna(k);
  var $th = $btn.closest("th"), oe = this.$el.offset(), w = $pop.outerWidth(), ancho = this.$el.width();
  var izq = $th.offset().left - oe.left, der = izq + $th.outerWidth(), top = $btn.offset().top - oe.top + $btn.outerHeight() + 6;
  var left = der + 6 + w <= ancho ? der + 6 : izq - 6 - w >= 0 ? izq - 6 - w
           : Math.max(0, Math.min($btn.offset().left - oe.left - w + $btn.outerWidth() + 8, ancho - w));
  $pop.css({ top: top, left: left });
};
// Desplaza la tabla en horizontal lo justo para que la columna k se vea entera (tablas más anchas que la pantalla)
Tabla.prototype._verColumna = function (k) {
  var $w = this.$el.find(".tabla-wrap"), $th = this.$el.find('.t-tabla > thead th:has([data-k="' + k + '"])');
  if (!$w.length || !$th.length) return;
  var w = $w[0], izq = $th[0].offsetLeft, der = izq + $th[0].offsetWidth;
  if (der > w.scrollLeft + w.clientWidth) w.scrollLeft = der - w.clientWidth + 4;
  if (izq < w.scrollLeft) w.scrollLeft = Math.max(0, izq - 4);
};
// Al repintar (cada vez que se escribe en un filtro), el desplegable abierto sigue a su columna
Tabla.prototype._seguirFiltro = function () {
  var $pop = this.$el.children(".t-pop"), $btn = this.$el.find('.t-fil[data-k="' + $pop.data("k") + '"]');
  if (!$pop.prop("hidden") && $btn.length) this._situarFiltro($btn);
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
  this._situarFiltro($btn);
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

// Columnas de importe y de fecha: desde / hasta. La tabla se filtra al escribir (importes: 1234,56 y 1.234,56; fechas: dd/mm/aaaa)
Tabla.prototype._abrirFiltroRango = function ($btn, c) {
  var $pop = this.$el.children(".t-pop"), g = this.rangos[c.k] || { min: null, max: null };
  var tipo = Tabla.RANGOS[c.filtro];
  var caja = function (cual, etq, v) {
    return '<span class="t-pop-num"><b>' + etq + '</b><input type="text" autocomplete="off" class="t-pop-rango" data-cual="' + cual + '" placeholder="' + tipo.ejemplo +
           '" aria-label="' + etq + '" value="' + (v === null ? "" : tipo.txt(v)) + '"></span>';
  };
  $pop.html('<div class="t-pop-cab"><b><i class="fa-solid fa-filter"></i> ' + Tabla.esc(c.t) + '</b><button type="button" class="t-pop-x" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>' +
            '<div class="t-pop-rangos">' + caja("min", "Desde", g.min) + caja("max", "Hasta", g.max) + '</div>' +
            '<div class="t-pop-ayuda">' + tipo.ayuda + '</div><div class="t-pop-cuenta"></div>' +
            '<div class="t-pop-pie"><button type="button" class="t-pop-limpiar"' + (this.rangos[c.k] ? '' : ' disabled') + '><i class="fa-solid fa-eraser"></i> Limpiar filtro</button>' +
            '<button type="button" class="t-pop-ok">Aceptar</button></div>').data("k", c.k).prop("hidden", false);
  this._cuentaTexto();
  this._situarFiltro($btn);
  var $cajas = $pop.find(".t-pop-rango");
  if (c.filtro === "fechas" && this.op.calendario) {
    // El calendario se abre al lado del desplegable (no tapa los botones), a la izquierda si a la derecha no cabe.
    // Sin foco inicial: lo abriría ya.
    var $cal = $('<div class="t-pop-cal"></div>').appendTo($pop);
    $cal.toggleClass("a-izq", $pop[0].getBoundingClientRect().right + 250 > $(window).width());
    this.op.calendario($cajas, $cal);
  } else $cajas.first().focus().select();
};

// "1.234,56" o "1234,56" -> 1234.56; vacío -> null; lo que no es un número -> undefined.
// Un punto seguido de tres cifras separa miles; si no, es un decimal escrito con punto (12.5).
Tabla.numero = function (s) {
  s = String(s).replace(/[\s€]/g, "");
  if (s === "") return null;
  if (s.indexOf(",") >= 0 || /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : undefined;
};
Tabla.importe = function (v) {
  var p = (Math.round(Number(v) * 100) / 100).toFixed(2).split(".");
  return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + p[1];
};
// "25/11/2026" -> 20261125; vacío -> null; a medio escribir o fecha que no existe -> undefined
Tabla.fecha = function (s) {
  s = $.trim(s);
  if (s === "") return null;
  var m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(s);
  if (!m) return undefined;
  var d = new Date(+m[3], m[2] - 1, +m[1]);
  return d.getMonth() === m[2] - 1 && d.getDate() === +m[1] ? m[3] * 10000 + m[2] * 100 + +m[1] : undefined;
};
Tabla.textoFecha = function (n) { n = String(n); return n.substr(6, 2) + "/" + n.substr(4, 2) + "/" + n.substr(0, 4); };
// Filtros desde / hasta: cómo se lee lo escrito y cómo se enseña
Tabla.RANGOS = {
  importes: { leer: Tabla.numero, txt: Tabla.importe, ejemplo: "0,00", ayuda: "Importes en euros. Se puede rellenar solo uno de los dos." },
  numeros: { leer: Tabla.numero, txt: function (v) { return String(v).replace(".", ","); }, ejemplo: "0", ayuda: "Se puede rellenar solo uno de los dos." },
  fechas: { leer: Tabla.fecha, txt: Tabla.textoFecha, ejemplo: "dd/mm/aaaa", ayuda: "Se puede rellenar solo uno: “Desde” llega hasta la última fecha y “Hasta” empieza en la primera." }
};
Tabla.textoRango = function (g, c) {
  var txt = Tabla.RANGOS[c.filtro].txt;
  return g.min !== null && g.max !== null ? "de " + txt(g.min) + " a " + txt(g.max) : g.min !== null ? "desde " + txt(g.min) : "hasta " + txt(g.max);
};

// Aplica lo escrito en las cajas desde / hasta (mientras haya algo que no es un importe o una fecha, se marca y no se filtra)
Tabla.prototype._aplicarRango = function () {
  var $pop = this.$el.children(".t-pop"), k = $pop.data("k"), g = {}, bien = true, leer = Tabla.RANGOS[this.col(k).filtro].leer;
  $pop.find(".t-pop-rango").each(function () {
    var v = leer(this.value);
    $(this).toggleClass("mal", v === undefined);
    if (v === undefined) bien = false;
    g[$(this).data("cual")] = v;
  });
  if (!bien) return;
  if (g.min === null && g.max === null) delete this.rangos[k]; else this.rangos[k] = g;
  $pop.find(".t-pop-limpiar").prop("disabled", !this.rangos[k]);
  this.pagina = 0; this.mostradas = 0;
  this._render();
  this._avisar();
  this._cuentaTexto();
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
    // Cada pulsación: ascendente -> descendente -> orden inicial de la tabla (si el inicial es justo ese, vuelve a ascendente)
    var o = self.orden, ini = self.ordenInicial, sig;
    if (!o || o.k !== k) sig = { k: k, asc: true };
    else if (o.asc) sig = { k: k, asc: false };
    else sig = ini && !(ini.k === k && !ini.asc) ? $.extend({}, ini) : (ini ? { k: k, asc: true } : null);
    self.orden = sig;
    self.mostradas = 0;
    self._render();
    self._verColumna(k);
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
  en("click", ".t-excel", function () { self.op.excel(self); });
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
    esperaTexto = setTimeout(function () { esperaTexto = null; self._aplicarTexto(v); }, 250);
  });
  $pop.on("input change", ".t-pop-rango", function () {
    clearTimeout(esperaTexto);
    esperaTexto = setTimeout(function () { esperaTexto = null; self._aplicarRango(); }, 250);
  });
  $pop.on("keydown", ".t-pop-texto, .t-pop-rango", function (e) { if (e.key === "Enter") cerrar(); });
  $pop.on("click", ".t-pop-limpiar", function () { clearTimeout(esperaTexto); esperaTexto = null; self._cerrarFiltro(); self.limpiar($pop.data("k")); });
  $pop.on("click", ".t-pop-ok, .t-pop-x", function () { cerrar(); });
  // Cierra el desplegable; si lo último que se ha escrito aún no se había aplicado, se aplica antes
  function cerrar() {
    if (esperaTexto) {
      clearTimeout(esperaTexto); esperaTexto = null;
      var $t = $pop.find(".t-pop-texto");
      if ($t.length) self._aplicarTexto($t.val()); else if ($pop.find(".t-pop-rango").length) self._aplicarRango();
    }
    self._cerrarFiltro();
  }
  // Cerrar al pulsar fuera o con Escape. Las tablas que se recrean (la de documentos de cada ficha) sueltan su manejador
  // en cuanto su elemento sale de la página.
  var ns = ".tabla" + (Tabla.cuenta = (Tabla.cuenta || 0) + 1);
  $(document).on("click" + ns + " keydown" + ns, function (e) {
    if (!$.contains(document.documentElement, $el[0])) { $(document).off(ns); return; }
    if ($pop.prop("hidden")) return;
    if (e.type === "click" || e.key === "Escape") cerrar();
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
    return cols.map(function (c) { return c.xl ? c.xl(r) : c.num && typeof c.num !== "function" ? +c.val(r) : self.txt(c, r); });
  });
};

// Descripción de los filtros de columna, para la cabecera del Excel
Tabla.prototype.textoFiltros = function () {
  var self = this;
  return (this.texto ? ["Texto: " + this.$el.find(".t-busca input").val().trim()] : [])
    .concat($.map(this.filtros, function (vals, k) { var c = self.col(k); return c ? c.t + ": " + vals.join(", ") : null; }))
    .concat($.map(this.contiene, function (f, k) { var c = self.col(k); return c ? c.t + " contiene: " + f.v : null; }))
    .concat($.map(this.rangos, function (g, k) { var c = self.col(k); return c ? c.t + ": " + Tabla.textoRango(g, c) : null; }));
};
