/* Selector de un solo valor: un botón que muestra el texto completo de lo elegido y abre una lista (con buscador si hay más de 8 opciones).
   Usa el aspecto del filtro de columna de js/tabla.js (.t-pop).

     var s = new Selector({ el: "#f", titulo: "Plan", todos: "Todos", opciones: [["cod", "texto"], ...], valor: "cod", alCambiar: function (v) {} });
     s.valor();  s.valor("cod");     todos: opción extra con valor "todos" (sin todos, hay que elegir una de la lista) */

function Selector(op) {
  this.op = op;
  this.ops = (op.todos ? [["todos", op.todos]] : []).concat(op.opciones);
  this.val = op.valor !== undefined ? op.valor : this.ops[0][0];
  this.$el = $(op.el).addClass("ay-sel");
  this.$el.html('<button type="button" class="ay-sel-btn" aria-haspopup="listbox" aria-expanded="false"' + (op.titulo ? ' aria-label="' + Tabla.esc(op.titulo) + '"' : '') + '><span></span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>' +
                '<div class="t-pop" hidden></div>');
  this._boton();
  this._eventos();
}

Selector.prototype.valor = function (v) {
  if (v === undefined) return this.val;
  this.val = v;
  this._boton();
};

Selector.prototype.texto = function () {
  var self = this, o = $.grep(this.ops, function (x) { return x[0] === self.val; })[0];
  return o ? o[1] : this.val;
};

Selector.prototype._boton = function () {
  this.$el.find(".ay-sel-btn span").text(this.texto());
  this.$el.toggleClass("activo", !!this.op.todos && this.val !== "todos");
};

Selector.prototype._abrir = function () {
  var self = this, $pop = this.$el.children(".t-pop"), $btn = this.$el.children(".ay-sel-btn");
  var h = (this.ops.length > 8 ? '<div class="t-pop-busca"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" placeholder="Buscar..." aria-label="Buscar"></div>' : '') +
          '<div class="ay-sel-lista" role="listbox">';
  $.each(this.ops, function (i, o) {
    var es = o[0] === self.val;
    h += '<button type="button" role="option" aria-selected="' + es + '" class="' + (es ? 'activo' : '') + '" data-v="' + Tabla.esc(o[0]) + '" data-t="' + Tabla.esc(Tabla.norm(o[1])) + '">' + Tabla.esc(o[1]) + '</button>';
  });
  $pop.html(h + '</div>').prop("hidden", false).css({ left: 0, right: "auto" });
  $btn.attr("aria-expanded", "true");
  // Sin salirse por la derecha de la ventana
  var r = $pop[0].getBoundingClientRect();
  if (r.right > window.innerWidth - 8) $pop.css({ left: "auto", right: 0 });
  var $act = $pop.find(".ay-sel-lista .activo");
  if ($pop.find("input").length) $pop.find("input").focus(); else $act.focus();
  if ($act.length) $act[0].scrollIntoView({ block: "nearest" });
};

Selector.prototype._cerrar = function () {
  this.$el.children(".t-pop").prop("hidden", true).empty();
  this.$el.children(".ay-sel-btn").attr("aria-expanded", "false");
};

/* Selector de fecha con el calendario del navegador y la misma interfaz que Selector (valor, texto).
   El valor es "dd/mm/aaaa" o "todos" (sin fecha). La “×” quita la fecha; ayuda: texto del popup al pasar el ratón.

     var s = new SelectorFecha({ el: "#f", titulo: "Pagos hasta", ayuda: "...", alCambiar: function (v) {} }); */
function SelectorFecha(op) {
  var self = this;
  this.op = op;
  this.val = "todos";
  this.$el = $(op.el).addClass("ay-sel ay-fecha");
  this.$el.html('<input type="date" class="ay-fecha-in"' + (op.titulo ? ' aria-label="' + Tabla.esc(op.titulo) + '"' : '') + '>' +
                '<span class="ay-fecha-todos" aria-hidden="true">Todos</span>' +
                '<i class="fa-regular fa-calendar ay-fecha-ico" aria-hidden="true"></i>' +
                '<button type="button" class="ay-fecha-borrar" aria-label="Quitar la fecha"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>' +
                (op.ayuda ? '<span class="ay-fecha-pop" role="tooltip">' + Tabla.esc(op.ayuda) + '</span>' : ''));
  this.$in = this.$el.children("input");
  if (typeof this.$in[0].showPicker === "function") this.$el.addClass("con-picker");   // si no, se usa el icono propio del navegador

  this.$in.on("click", function () { try { this.showPicker(); } catch (e) {} });
  this.$in.on("change", function () {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(this.value), v = m ? m[3] + "/" + m[2] + "/" + m[1] : "todos";
    if (v === self.val) return;
    self.val = v;
    self._boton();
    self.op.alCambiar(v);
  });
  this.$el.children(".ay-fecha-borrar").on("click", function () {
    self.$in.val("").trigger("change");
  });
  this._boton();
}

SelectorFecha.prototype.valor = function (v) {
  if (v === undefined) return this.val;
  var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v);
  this.val = m ? v : "todos";
  this.$in.val(m ? m[3] + "-" + m[2] + "-" + m[1] : "");
  this._boton();
};

SelectorFecha.prototype.texto = function () { return this.val === "todos" ? "Todos" : this.val; };

SelectorFecha.prototype._boton = function () {
  this.$el.toggleClass("activo", this.val !== "todos");
};

Selector.prototype._eventos = function () {
  var self = this, $pop = this.$el.children(".t-pop"), $btn = this.$el.children(".ay-sel-btn");
  $btn.on("click", function (e) {
    e.stopPropagation();
    if ($pop.prop("hidden")) { $(document).trigger("click.aysel"); self._abrir(); } else self._cerrar();
  });
  $pop.on("click", function (e) { e.stopPropagation(); });
  $pop.on("click", ".ay-sel-lista button", function () {
    var v = String($(this).data("v"));
    self._cerrar();
    $btn.focus();
    if (v !== self.val) { self.val = v; self._boton(); self.op.alCambiar(v); }
  });
  $pop.on("input", "input", function () {
    var q = Tabla.norm(this.value).trim();
    $pop.find(".ay-sel-lista button").each(function () { $(this).toggle(String($(this).data("t")).indexOf(q) >= 0); });
  });
  $pop.on("keydown", function (e) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    var $b = $pop.find(".ay-sel-lista button:visible"), i = $b.index(document.activeElement);
    $b.eq(Math.max(0, Math.min($b.length - 1, i + (e.key === "ArrowDown" ? 1 : -1)))).focus();
  });
  $(document).on("click.aysel", function () { if (!$pop.prop("hidden")) self._cerrar(); })
             .on("keydown.aysel", function (e) { if (e.key === "Escape" && !$pop.prop("hidden")) { self._cerrar(); $btn.focus(); } });
};
