/* =====================================================================================
   Selector múltiple: un botón que abre una lista de casillas (como el filtro de columna de js/tabla.js, con su mismo aspecto).
   - Sin ninguna casilla marcada = todos (no filtra).
   - Con buscador si hay más de 8 opciones, opciones agrupadas (p. ej. letrados activos / otros) y recuento opcional de cada opción.
   - Cada grupo tiene a la derecha “Marcar todos” (o “Desmarcar todos”, si ya están todas marcadas).
   - Cada cambio se aplica al momento (alCambiar).

   Uso:
     var s = new SelectorMultiple({
       el: "#f_let",                        // <div> donde se pinta
       nombre: ["letrado", "letrados"],     // para el resumen del botón: "2 letrados"
       todos: "Todos",                      // texto del botón sin nada marcado
       opciones: [ { v: "ABC", txt: "Ana Blanco Castro (ABC)", grupo: "Letrados activos" }, ... ],
       cuenta: function () { return { ABC: 359, ... }; },   // opcional: expedientes de cada opción con los demás filtros
       alCambiar: function (valores) { ... }                // valores: lista de códigos marcados ([] = todos)
     });
     s.valores(["ABC", "DEF"]);   // marcar desde fuera (p. ej. al pulsar una gráfica)
   ===================================================================================== */

function SelectorMultiple(op) {
  this.op = op;
  this.sel = [];              // códigos marcados
  this.$el = $(op.el).addClass("sel-multi");
  this.$el.html('<button type="button" class="sel-multi-btn" aria-haspopup="true"><span></span><i class="fa-solid fa-chevron-down"></i></button>' +
                '<div class="t-pop" role="dialog" hidden></div>');
  this._boton();
  this._eventos();
}

// Marca los valores indicados (sin avisar con alCambiar) y actualiza el botón
SelectorMultiple.prototype.valores = function (lista) {
  this.sel = (lista || []).slice();
  this._boton();
  if (!this.$el.children(".t-pop").prop("hidden")) this._lista();
};

// Texto del botón: "Todos", el nombre de la única opción marcada o "3 letrados"
SelectorMultiple.prototype._boton = function () {
  var self = this, n = this.sel.length, txt;
  if (!n) txt = this.op.todos;
  else if (n === 1) txt = (($.grep(this.op.opciones, function (o) { return o.v === self.sel[0]; })[0]) || { txt: this.sel[0] }).txt;
  else txt = this.grupoExacto() || n + " " + this.op.nombre[1];
  this.$el.toggleClass("activo", n > 0).find(".sel-multi-btn span").text(txt).attr("title", txt);
};

// Abre la lista bajo el botón
SelectorMultiple.prototype._abrir = function () {
  var $pop = this.$el.children(".t-pop");
  var h = '<div class="t-pop-cab"><b><i class="fa-solid fa-filter"></i> ' + RSJ.esc(this.op.titulo || "") + '</b>' +
          '<button type="button" class="t-pop-x" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button></div>' +
          (this.op.opciones.length > 8 ? '<div class="t-pop-busca"><i class="fa-solid fa-magnifying-glass"></i><input type="search" placeholder="Buscar..." aria-label="Buscar"></div>' : '') +
          '<div class="sel-multi-pista">Sin marcar ninguno = todos</div><div class="t-pop-lista"></div>' +
          '<div class="t-pop-pie"><button type="button" class="t-pop-limpiar"><i class="fa-solid fa-eraser"></i> Limpiar</button>' +
          '<button type="button" class="t-pop-ok">Aceptar</button></div>';
  $pop.html(h).prop("hidden", false);
  this._lista();
  $pop.find("input[type=search]").focus();
};

// Pinta las casillas (agrupadas si las opciones traen grupo), con su recuento
SelectorMultiple.prototype._lista = function () {
  var self = this, $pop = this.$el.children(".t-pop"), cuenta = this.op.cuenta ? this.op.cuenta() : null, grupo = null, h = "";
  $.each(this.op.opciones, function (i, o) {
    if (o.grupo && o.grupo !== grupo) {
      grupo = o.grupo;
      var todas = self._delGrupo(grupo).every(function (v) { return self.sel.indexOf(v) >= 0; });
      h += '<div class="sel-multi-grupo"><span>' + RSJ.esc(grupo) + '</span>' +
           '<button type="button" data-g="' + RSJ.esc(grupo) + '">' + (todas ? 'Desmarcar todos' : 'Marcar todos') + '</button></div>';
    }
    h += '<label data-t="' + RSJ.esc(Tabla.norm(o.txt)) + '"><input type="checkbox" value="' + RSJ.esc(o.v) + '"' + (self.sel.indexOf(o.v) >= 0 ? ' checked' : '') + '>' +
         '<span>' + RSJ.esc(o.txt) + '</span>' + (cuenta ? '<em>' + RSJ.fmt(cuenta[o.v] || 0) + '</em>' : '') + '</label>';
  });
  var $l = $pop.find(".t-pop-lista"), arriba = $l.scrollTop();   // se conserva el desplazamiento de la lista al repintarla
  $l.html(h).scrollTop(arriba);
  $pop.find(".t-pop-limpiar").prop("disabled", !this.sel.length);
  var q = $pop.find("input[type=search]").val();
  if (q) $pop.find("input[type=search]").trigger("input");
};

// Códigos de las opciones de un grupo
SelectorMultiple.prototype._delGrupo = function (g) { return $.map(this.op.opciones, function (o) { return o.grupo === g ? o.v : null; }); };
// Nombre del grupo si lo marcado son exactamente todas sus opciones (el botón dice “En trámite” en vez de “23 estados”)
SelectorMultiple.prototype.grupoExacto = function () {
  var self = this, grupos = [];
  $.each(this.op.opciones, function (i, o) { if (o.grupo && grupos.indexOf(o.grupo) < 0) grupos.push(o.grupo); });
  return $.grep(grupos, function (g) {
    var del = self._delGrupo(g);
    return del.length === self.sel.length && del.every(function (v) { return self.sel.indexOf(v) >= 0; });
  })[0] || "";
};

SelectorMultiple.prototype._cerrar = function () { this.$el.children(".t-pop").prop("hidden", true).empty(); };

// Avisa del cambio (la página se repinta y, con ella, los recuentos de la lista)
SelectorMultiple.prototype._cambio = function () {
  this._boton();
  this.op.alCambiar(this.sel.slice());
  if (!this.$el.children(".t-pop").prop("hidden")) this._lista();
};

SelectorMultiple.prototype._eventos = function () {
  var self = this, $el = this.$el, $pop = $el.children(".t-pop");
  $el.on("click", ".sel-multi-btn", function (e) {
    e.stopPropagation();
    if ($pop.prop("hidden")) { $(document).trigger("click.selmulti"); self._abrir(); } else self._cerrar();
  });
  $pop.on("click", function (e) { e.stopPropagation(); });
  // Marcar o desmarcar una casilla
  $pop.on("change", ".t-pop-lista input", function () {
    var v = this.value, i = self.sel.indexOf(v);
    if (this.checked && i < 0) self.sel.push(v);
    if (!this.checked && i >= 0) self.sel.splice(i, 1);
    self._cambio();
  });
  // Buscador: oculta las opciones que no contienen el texto (sin distinguir mayúsculas ni tildes)
  $pop.on("input", "input[type=search]", function () {
    var q = Tabla.norm(this.value).trim();
    $pop.find(".t-pop-lista label").each(function () { $(this).toggle(String($(this).data("t")).indexOf(q) >= 0); });
    $pop.find(".sel-multi-grupo").toggle(!q);
  });
  // “Marcar todos” de un grupo: marca todas sus opciones; si ya estaban todas marcadas, las desmarca
  $pop.on("click", ".sel-multi-grupo button", function () {
    var del = self._delGrupo($(this).data("g"));
    var todas = del.every(function (v) { return self.sel.indexOf(v) >= 0; });
    self.sel = todas ? self.sel.filter(function (v) { return del.indexOf(v) < 0; })
                     : self.sel.concat(del.filter(function (v) { return self.sel.indexOf(v) < 0; }));
    self._cambio();
  });
  $pop.on("click", ".t-pop-limpiar", function () { self.sel = []; self._cambio(); });
  $pop.on("click", ".t-pop-ok, .t-pop-x", function () { self._cerrar(); });
  // Se cierra al pulsar fuera o con Escape
  $(document).on("click.selmulti", function () { if (!$pop.prop("hidden")) self._cerrar(); })
             .on("keydown.selmulti", function (e) { if (e.key === "Escape" && !$pop.prop("hidden")) self._cerrar(); });
};
