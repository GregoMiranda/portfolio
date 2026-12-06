/* =====================================================================================
   Demostración del resumen de ayudas de agricultura con DATOS FICTICIOS.
   Sustituye al servidor: inventa una tabla de pagos (como H_GIA_AYUDAS_PAGOS) con semilla fija y responde a
   datos.jsp y evolucion.jsp aplicando los mismos filtros y agregados que sus consultas SQL, pero en el navegador.
   Ninguna ayuda, beneficiario ni importe es real. El resto de la página es el código real del cuadro.
   ===================================================================================== */
(function () {
  "use strict";

  var semilla = 7301;
  function azar() {
    semilla |= 0; semilla = (semilla + 0x6D2B79F5) | 0;
    var t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function uno(l) { return l[Math.floor(azar() * l.length)]; }

  // ---------------- Catálogo de ayudas (inventado): [código, nombre, grupo, tipo, peso, importe medio] ----------------
  var GRUPOS = ["Agroambiente y clima", "Agricultura ecológica", "Inversiones en explotaciones", "Jóvenes agricultores",
                "Zonas con limitaciones naturales", "Industria agroalimentaria"];
  var AYUDAS = [
    ["7101", "Gestión sostenible del viñedo en ladera", 0, "Superficie", 9, 2400],
    ["7102", "Mantenimiento de razas autóctonas", 0, "Ganadería", 4, 1900],
    ["7103", "Conservación de setos y ribazos", 0, "Superficie", 5, 900],
    ["7104", "Apicultura para la biodiversidad", 0, "Ganadería", 3, 1300],
    ["7201", "Conversión a agricultura ecológica", 1, "Superficie", 6, 3200],
    ["7202", "Mantenimiento de agricultura ecológica", 1, "Superficie", 8, 2800],
    ["7301", "Modernización de explotaciones agrarias", 2, "Inversión", 7, 21000],
    ["7302", "Eficiencia en el uso del agua de riego", 2, "Inversión", 4, 16000],
    ["7303", "Maquinaria de precisión", 2, "Inversión", 3, 12500],
    ["7401", "Primera instalación de jóvenes", 3, "Inversión", 4, 38000],
    ["7402", "Relevo generacional en explotaciones", 3, "Inversión", 2, 26000],
    ["7501", "Indemnización compensatoria en montaña", 4, "Superficie", 9, 1700],
    ["7502", "Zonas con limitaciones específicas", 4, "Superficie", 4, 1200],
    ["7601", "Transformación y comercialización", 5, "Inversión", 2, 95000],
    ["7602", "Cooperación e innovación agroalimentaria", 5, "Inversión", 1, 60000]
  ];
  var PLANES = { "2014-2020": [2015, 2022], "2023-2027": [2023, 2026] };
  var TIPO_PAGO = [["1", "1 - Anticipo"], ["2", "2 - Pago intermedio"], ["3", "3 - Pago final"], ["4", "4 - Reintegro"]];

  // ---------------- Pagos ----------------
  var PAGOS = [], hoy = new Date();
  var pesoTotal = AYUDAS.reduce(function (s, a) { return s + a[4]; }, 0);
  var beneficiarios = [];
  for (var b = 0; b < 2600; b++) beneficiarios.push("B" + (1000000 + Math.floor(azar() * 9000000)));
  var nExp = 0;
  $.each(PLANES, function (plan, r) {
    for (var anyo = r[0]; anyo <= r[1]; anyo++) {
      var nSol = 900 + Math.floor(azar() * 300);
      for (var i = 0; i < nSol; i++) {
        // Ayuda elegida por peso
        var x = azar() * pesoTotal, a = AYUDAS[0];
        for (var k = 0; k < AYUDAS.length; k++) { x -= AYUDAS[k][4]; if (x <= 0) { a = AYUDAS[k]; break; } }
        var ben = beneficiarios[Math.floor(Math.pow(azar(), 1.4) * beneficiarios.length)], exped = "EXP" + (++nExp);
        var importe = a[5] * (0.35 + azar() * 1.5) * (1 + (anyo - 2015) * 0.025);
        var nPagos = a[3] === "Inversión" ? 1 + Math.floor(azar() * 3) : 1 + (azar() < .3 ? 1 : 0);
        for (var p = 0; p < nPagos; p++) {
          var parte = importe / nPagos, ejPago = Math.min(anyo + p + (azar() < .4 ? 1 : 0), hoy.getFullYear());
          var fec = new Date(ejPago, Math.floor(azar() * 12), 1 + Math.floor(azar() * 28));
          var pendiente = fec > hoy || (ejPago === hoy.getFullYear() && azar() < .25);
          var tp = nPagos === 1 ? "3" : p === 0 ? "1" : p === nPagos - 1 ? "3" : "2";
          if (azar() < .02) { tp = "4"; parte = -parte * .3; }
          var ue = parte * (a[3] === "Inversión" ? .53 : .75), mapa = parte * .09, car = parte - ue - mapa, adi = azar() < .08 ? parte * .1 : 0;
          PAGOS.push({ plan: plan, tipo: a[3], area: a[0], cifnif: ben, expediente: exped, ejer_sol_ayu: anyo, ejer_sol_pag: ejPago,
                       ejer_pago: ejPago, ejer_fega: fec.getMonth() >= 9 ? ejPago + 1 : ejPago, idpago: exped + "-" + p,
                       id_tipo_pago: tp, fec: pendiente ? null : fec,
                       ue: ue, mapa: mapa, car: car, adi: adi, cof: ue + mapa + car, tot: ue + mapa + car + adi });
        }
      }
    }
  });

  // ---------------- Catálogos de los selectores (lo que en el cuadro real trae index.jsp de Oracle) ----------------
  function distintos(k) {
    var v = {}; $.each(PAGOS, function (i, r) { v[r[k]] = 1; });
    return Object.keys(v).sort(function (a, b) { return b - a; });
  }
  window.AY_CATALOGOS = {
    plan: Object.keys(PLANES), anio_sol: distintos("ejer_sol_ayu"), anio_pago: distintos("ejer_pago"), anio_fega: distintos("ejer_fega"),
    anio_sol_pago: distintos("ejer_sol_pag"), tipo: ["Ganadería", "Inversión", "Superficie"], tipo_pago: TIPO_PAGO, grupos: GRUPOS
  };
  var AREA = {};
  $.each(AYUDAS, function (i, a) { AREA[a[0]] = { cod: a[0], ay: a[1], g: GRUPOS[a[2]] }; });

  // ---------------- Filtros (los de comun.jspf) ----------------
  function fechaDe(s) { var m = /^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s || ""); return m ? new Date(+m[3], +m[2] - 1, +m[1] + 1) : null; }
  function filtro(p, nombres) {
    var c = [];
    $.each(nombres, function (i, n) {
      var v = p[n];
      if (v === undefined || v === null || v === "" || v === "todos") return;
      if (n === "plan") c.push(function (r) { return r.plan === v; });
      else if (n === "tipo") c.push(function (r) { return r.tipo === v; });
      else if (n === "tipo_pago") c.push(function (r) { return r.id_tipo_pago === v; });
      else if (n === "ayuda") c.push(function (r) { return r.area === v; });
      else if (n === "anio_sol") c.push(function (r) { return r.ejer_sol_ayu === +v; });
      else if (n === "anio_pago") c.push(function (r) { return r.ejer_pago === +v; });
      else if (n === "anio_fega") c.push(function (r) { return r.ejer_fega === +v; });
      else if (n === "anio_sol_pago") c.push(function (r) { return r.ejer_sol_pag === +v; });
      else if (n === "fecha_hasta") { var d = fechaDe(v); if (d) c.push(function (r) { return r.fec && r.fec < d; }); }
      else if (n === "estado") c.push(v === "2" ? function (r) { return !!r.fec; } : function (r) { return !r.fec; });
      else if (n === "areas") { var l = String(v).split(","); c.push(function (r) { return l.indexOf(r.area) >= 0; }); }
    });
    return PAGOS.filter(function (r) { for (var i = 0; i < c.length; i++) if (!c[i](r)) return false; return true; });
  }
  function agregados(filas, expTotal) {
    var ben = {}, exp = {}, s = { ue: 0, mapa: 0, car: 0, adi: 0, cof: 0, tot: 0, sol: filas.length };
    $.each(filas, function (i, r) {
      ben[r.cifnif] = 1; exp[expTotal ? r.area + "-" + r.expediente + "-" + r.ejer_sol_ayu : r.expediente] = 1;
      s.ue += r.ue; s.mapa += r.mapa; s.car += r.car; s.adi += r.adi; s.cof += r.cof; s.tot += r.tot;
    });
    s.ben = Object.keys(ben).length; s.exp = Object.keys(exp).length;
    return s;
  }
  var COL_ANIO = { "1": "ejer_sol_ayu", "2": "ejer_pago", "3": "ejer_sol_pag", "4": "ejer_fega" };

  function datos(p) {
    var todos = ["plan", "tipo", "anio_sol", "estado", "anio_pago", "anio_fega", "anio_sol_pago", "fecha_hasta", "tipo_pago"];
    if (p.solo_total === "si") return { total: agregados(filtro(p, todos.concat(["areas"])), true) };
    var f = filtro(p, todos), porArea = {};
    $.each(f, function (i, r) { (porArea[r.area] = porArea[r.area] || []).push(r); });
    var filas = $.map(Object.keys(porArea).sort(), function (a) {
      return [$.extend({ g: AREA[a].g, cod: a, ay: AREA[a].ay, a: a }, agregados(porArea[a], false))];
    });
    return { filas: filas, total: agregados(f, true) };
  }

  function evolucion(p) {
    var col = COL_ANIO[p.anio_evolucion] || "ejer_sol_ayu";
    if (p.vista === "grupo") {
      var f = filtro(p, ["plan", "tipo", "estado", "fecha_hasta", "tipo_pago", "areas"]), anios = {}, celdas = {};
      $.each(filtro(p, ["plan"]), function (i, r) { anios[r[col]] = 1; });
      $.each(f, function (i, r) {
        var g = AREA[r.area].g, k = g + "|" + r[col], c = celdas[k] || (celdas[k] = { tot: 0, exp: {}, ben: {} });
        c.tot += r.tot; c.exp[r.area + "-" + r.expediente + "-" + r.ejer_sol_ayu] = 1; c.ben[r.cifnif] = 1;
      });
      var la = Object.keys(anios).sort();
      return { anios: la, series: $.map(GRUPOS, function (g) {
        return [{ name: g, data: $.map(la, function (a) {
          var c = celdas[g + "|" + a];
          return c ? (p.indicador === "2" ? Object.keys(c.exp).length : p.indicador === "3" ? Object.keys(c.ben).length : c.tot) : 0;
        }) }];
      }) };
    }
    var todas = p.ayuda === "todos", g2 = filtro(p, ["plan", "tipo", "estado", "fecha_hasta", "tipo_pago", todas ? "areas" : "ayuda"]), porAnio = {};
    $.each(g2, function (i, r) {
      var c = porAnio[r[col]] || (porAnio[r[col]] = { tot: 0, exp: {}, ben: {} });
      c.tot += r.tot; c.exp[r.area + "-" + r.expediente + "-" + r.ejer_sol_ayu] = 1; c.ben[r.cifnif] = 1;
    });
    var an = Object.keys(porAnio).sort();
    return { anios: an, expedientes: $.map(an, function (a) { return Object.keys(porAnio[a].exp).length; }),
             solicitantes: $.map(an, function (a) { return Object.keys(porAnio[a].ben).length; }),
             importe: $.map(an, function (a) { return porAnio[a].tot; }) };
  }

  // ---------------- Servidor simulado ----------------
  function parametros(op) {
    var p = {}, d = typeof op.data === "string" ? op.data : $.param(op.data || {});
    $.each(d.split("&"), function (i, par) {
      if (!par) return;
      var kv = par.split("=");
      p[decodeURIComponent(kv[0].replace(/\+/g, " "))] = decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
    });
    return p;
  }
  $.ajaxTransport("+*", function (op) {
    var url = op.url || "";
    if (!/(datos|evolucion)\.jsp/.test(url)) return;
    var temporizador;
    return {
      send: function (cab, completar) {
        temporizador = setTimeout(function () {
          var p = parametros(op), r = /evolucion\.jsp/.test(url) ? evolucion(p) : datos(p);
          completar(200, "success", { text: JSON.stringify(r) });
        }, 180 + Math.random() * 220);
      },
      abort: function () { clearTimeout(temporizador); }
    };
  });
})();
