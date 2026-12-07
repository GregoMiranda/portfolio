/* =====================================================================================
   Demostración del panel de centros (Evaluación de diagnóstico) con DATOS FICTICIOS.
   Sustituye al servidor: inventa en el navegador unos 2.500 estudiantes de 2.º ESO en centros imaginarios
   (semilla fija: siempre salen los mismos) y responde a datos.jsp con los mismos AGREGADOS que daría el servidor:
   el cálculo de este fichero es el de educacion_evaluacion/centros/datos.jsp pasado a JavaScript.
   Ningún centro, localidad, grupo ni resultado es real; solo las escalas imitan las de la evaluación
   (media 500 y desviación 100, ISEC con media 0, niveles N1 a N5).
   El resto de la página (gráficas, tablas, Excel e informe PDF) es el código real del panel, sin cambios.
   ===================================================================================== */
(function () {
  "use strict";

  // ---------------- Azar con semilla (mulberry32) ----------------
  var semilla = 20261207;
  function azar() {
    semilla |= 0; semilla = (semilla + 0x6D2B79F5) | 0;
    var t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function normal() { var u = 1 - azar(), v = azar(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
  function pesado(l) {   // [[valor, peso], ...]
    var s = 0, i, r;
    for (i = 0; i < l.length; i++) s += l[i][1];
    r = azar() * s;
    for (i = 0; i < l.length; i++) { r -= l[i][1]; if (r <= 0) return l[i][0]; }
    return l[l.length - 1][0];
  }
  // Respuesta ordenada a partir de una variable continua y sus cortes
  function escalon(x, cortes, valores) { for (var i = 0; i < cortes.length; i++) if (x < cortes[i]) return valores[i]; return valores[valores.length - 1]; }
  function acotar(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function r1(x) { return Math.round(x * 10) / 10; }

  // ---------------- Centros imaginarios: [nombre, localidad, zona, titularidad, bilingüe, estudiantes] ----------------
  var LOCALIDADES = {
    "Villaejemplo": "Rioja Media", "Valdemuestra": "Rioja Alta", "Torremodelo": "Rioja Baja", "Navaplano": "Rioja Media",
    "Castroficticio": "Rioja Alta", "Ribera Simulada": "Rioja Baja", "Fuentesimulada": "Rioja Media", "San Prueba de la Sierra": "Rioja Media",
    "Peñaejemplo": "Rioja Baja", "Arroyo Supuesto": "Rioja Alta"
  };
  var CENTROS = [
    ["IES Alameda de Villaejemplo", "Villaejemplo", "Público", "Bilingüe", 168],
    ["IES Mirador del Valle", "Villaejemplo", "Público", "No bilingüe", 142],
    ["IES Los Almendros", "Villaejemplo", "Público", "Bilingüe", 120],
    ["IES Puerta Nueva", "Villaejemplo", "Público", "No bilingüe", 96],
    ["IES Cerro Maqueta", "Valdemuestra", "Público", "Bilingüe", 88],
    ["IES Río Inventado", "Torremodelo", "Público", "No bilingüe", 131],
    ["IES Vega Baja", "Torremodelo", "Público", "Bilingüe", 74],
    ["IES Llano Modelo", "Navaplano", "Público", "No bilingüe", 58],
    ["IES Sierra Imaginaria", "San Prueba de la Sierra", "Público", "No bilingüe", 23],
    ["IES Castroficticio", "Castroficticio", "Público", "Bilingüe", 64],
    ["IES Ribera Simulada", "Ribera Simulada", "Público", "No bilingüe", 81],
    ["IES Fuentesimulada", "Fuentesimulada", "Público", "Bilingüe", 47],
    ["IES Peñaejemplo", "Peñaejemplo", "Público", "No bilingüe", 52],
    ["IES Arroyo Supuesto", "Arroyo Supuesto", "Público", "No bilingüe", 36],
    ["IES Campo de Ensayo", "Villaejemplo", "Público", "Bilingüe", 110],
    ["IES Valle del Ensayo", "Valdemuestra", "Público", "No bilingüe", 41],
    ["Colegio Jardines de Muestra", "Villaejemplo", "Concertado", "Bilingüe", 104],
    ["Colegio Las Viñas", "Villaejemplo", "Concertado", "Bilingüe", 92],
    ["Colegio Parque Ficticio", "Villaejemplo", "Concertado", "No bilingüe", 66],
    ["Colegio Ciudad de Ejemplo", "Villaejemplo", "Concertado", "Bilingüe", 78],
    ["Colegio Los Olivos", "Torremodelo", "Concertado", "Bilingüe", 70],
    ["Colegio Alameda Simulada", "Valdemuestra", "Concertado", "No bilingüe", 112],
    ["Colegio Mirador del Río", "Ribera Simulada", "Concertado", "Bilingüe", 50],
    ["Colegio San Prueba", "Navaplano", "Concertado", "No bilingüe", 27],
    ["Colegio Sotoejemplo", "Peñaejemplo", "Concertado", "Bilingüe", 38],
    ["Colegio El Pinar", "Fuentesimulada", "Concertado", "No bilingüe", 31]
  ];

  var COMP = ["CM", "CLE", "CLI"];
  var CORTES = [396, 461, 526, 591];   // puntuaciones que separan N1|N2 ... N4|N5 (escala media 500, desviación 100)
  var FACTORES = ["SEXO", "ORIGEN", "Q_ISEC", "TRIM_NAC", "EDAD_ESCOLARIZACION", "INCORP_SIST_ED_ESP", "REPETIDOR",
    "ABSENTISMO", "IDIOMA_HOGAR", "DEDICACION_TAREAS", "EXPECTATIVA", "ESTUDIOS", "NIVEL_OCUP", "LIBROS", "REGION", "TITULARIDAD", "BILINGUE_SN"];
  var CATEGORIAS = ["REFUERZO_LCYL", "REFUERZO_MAT", "REFUERZO_ING", "REFUERZO_OTRAS",
    "EXTRAESC_DEPORT", "EXTRAESC_ARTIST", "EXTRAESC_IDIOM", "EXTRAESC_OTRAS",
    "GUS_LECT_1", "GUS_LECT_2", "GUS_LECT_3", "GUS_LECT_4", "GUS_LECT_5", "GUS_LECT_6", "GUS_LECT_7", "GUS_LECT_8",
    "INT_MATEM_1", "INT_MATEM_2", "INT_MATEM_3", "INT_MATEM_4", "INT_MATEM_5", "INT_MATEM_6", "INT_MATEM_7",
    "EST_INGL_1", "EST_INGL_2", "EST_INGL_3", "EST_INGL_4", "EST_INGL_5", "EST_INGL_6",
    "APREN_INGL_1", "APREN_INGL_2", "APREN_INGL_3", "APREN_INGL_4",
    "SATISF_CENTRO_1", "SATISF_CENTRO_2", "SATISF_CENTRO_3", "SATISF_CENTRO_4", "SATISF_CENTRO_5", "SATISF_CENTRO_6",
    "SATISF_CENTRO_7", "SATISF_CENTRO_8", "SATISF_CENTRO_9",
    "RECURSO_1", "RECURSO_2", "RECURSO_3", "RECURSO_4", "RECURSO_5", "RECURSO_6", "RECURSO_7", "RECURSO_8"];
  var NUMERICAS = ["CLE_CO_PORC", "CLE_CE_PORC", "CLE_EE_PORC", "CLI_CO_PORC", "CLI_CE_PORC", "CLI_EE_PORC",
    "CM_PORC", "CLE_PORC", "CLI_PORC", "ISEC",
    "INDIC_GUS_LECT", "INDIC_INT_MATEM", "INDIC_EST_INGL", "INDIC_APREN_INGL", "INDIC_SAT_CENT", "INDIC_REFUERZO", "INDIC_EXTRAESC"];
  var CUESTIONARIO = ["SEXO", "REPETIDOR", "SATISF_CENTRO_1", "LIBROS"];

  var ACUERDO = ["Muy en desacuerdo", "Un poco en desacuerdo", "Un poco de acuerdo", "Muy de acuerdo"];
  var SATISF = ["Nada de acuerdo", "Poco de acuerdo", "Bastante de acuerdo", "Muy de acuerdo"];
  var FRECUENCIA = ["Nunca", "1 o 2 veces por semana", "3 o 4 veces por semana", "5 o más veces por semana"];

  // ---------------- Estudiantes ----------------
  var filas = [], lista = [];
  CENTROS.forEach(function (c, i) {
    var id = 26001000 + (i + 1) * 37, concertado = c[2] === "Concertado", bil = c[3] === "Bilingüe";
    var isecC = normal() * 0.38 + (concertado ? 0.32 : -0.12) + (LOCALIDADES[c[1]] === "Rioja Media" ? 0.08 : -0.1);
    var efecto = normal() * 18;                        // lo que el centro suma o resta, más allá de su ISEC
    var nGrupos = Math.max(1, Math.round(c[4] / 24)), letras = "ABCDEFGH";
    lista.push([String(id), c[0], c[1]]);
    for (var k = 0; k < c[4]; k++) {
      var r = {}, cues = azar() > 0.12;
      var grupo = "2.º " + letras.charAt(k % nGrupos);
      var isec = acotar(isecC + normal() * 0.85, -4.8, 2.9), a = normal();
      r.ID_CENTRO = id; r.CLASE = grupo;
      r.REGION = LOCALIDADES[c[1]]; r.TITULARIDAD = c[2]; r.BILINGUE_SN = c[3];
      r.SEXO = azar() < 0.47 ? "Mujer" : "Hombre";

      // Contexto (solo quien responde el cuestionario)
      var origen = pesado([["Nacional", 64 + isec * 12], ["Inmigrante 2ª generación", 20], ["Inmigrante 1ª generación", 13 - isec * 4]]);
      var trim = 1 + Math.floor(azar() * 4);
      a -= (trim - 2.5) * 0.09;                       // los nacidos a final de año, algo por detrás
      if (origen === "Inmigrante 1ª generación") a -= 0.35;
      var repite = azar() < 1 / (1 + Math.exp(2.4 + 1.3 * a));
      if (cues) {
        r.ORIGEN = origen;
        r.TRIM_NAC = String(trim);
        r.EDAD_ESCOLARIZACION = origen === "Inmigrante 1ª generación" ? pesado([["<2", 8], ["2", 12], ["3", 40], ["4 o más", 40]])
                                                                     : pesado([["<2", 27], ["2", 22], ["3", 44], ["4 o más", 7]]);
        r.INCORP_SIST_ED_ESP = origen === "Inmigrante 1ª generación"
          ? pesado([["Infantil", 25], ["1º/2º Primaria", 20], ["3º/4º Primaria", 20], ["5º/6º Primaria", 18], ["Secundaria", 17]]) : "Infantil";
        r.REPETIDOR = repite ? "Y" : "N";
        r.ABSENTISMO = escalon(-a * 0.5 + normal(), [0.75, 1.3, 1.65], ["1-2 días", "3-4 días", "5-6 días", ">6 días"]);
        r.IDIOMA_HOGAR = origen === "Nacional" ? (azar() < 0.03 ? "Otro" : "Español") : (azar() < (origen === "Inmigrante 1ª generación" ? 0.6 : 0.35) ? "Otro" : "Español");
        r.DEDICACION_TAREAS = escalon(a * 0.5 + normal(), [-1.6, 0.2, 1.1, 1.8], ["<1 hora", "1-6 horas", "6-11 horas", "11-16 horas", ">16 horas"]);
        r.EXPECTATIVA = escalon(a * 0.8 + isec * 0.4 + normal() * 0.8, [-1.3, -0.5, 0.1], ["Secundarios", "Bachillerto o grado medio", "Grado superior", "Universitarios"]);
        r.ESTUDIOS = escalon(isec + normal() * 0.45, [-1.3, -0.6, -0.1, 0.45], ["Sin estudios o primarios", "Secundarios", "Bachillerto o grado medio", "Grado superior", "Universitarios"]);
        r.NIVEL_OCUP = escalon(isec + normal() * 0.5, [-1.4, -0.3, 0.6], ["Sin ocupación remunerada", "Bajo o medio-bajo", "Medio", "Alto"]);
        r.LIBROS = escalon(isec * 0.8 + a * 0.3 + normal() * 0.6, [-1.0, -0.2, 0.45, 1.1], ["0-10", "11-50", "51-100", "101-200", ">200"]);
        r.ISEC = Math.round(isec * 1000) / 1000;
      }

      // Puntuaciones (pueden faltar: quien no hizo esa prueba)
      var p = {
        CM: 500 + efecto + 24 * isec + 66 * a + 44 * normal() + (r.SEXO === "Hombre" ? 7 : -7) - (repite ? 22 : 0),
        CLE: 500 + efecto + 22 * isec + 62 * a + 48 * normal() + (r.SEXO === "Mujer" ? 11 : -11) - (repite ? 18 : 0)
             - (r.IDIOMA_HOGAR === "Otro" ? 25 : 0),
        CLI: 500 + efecto + 34 * isec + 55 * a + 50 * normal() + (bil ? 14 : -12) + (r.SEXO === "Mujer" ? 4 : -4) - (repite ? 15 : 0)
      };
      COMP.forEach(function (ck) {
        if (azar() < (cues ? 0.05 : 0.25)) return;
        var x = Math.round(acotar(p[ck], 120, 900) * 100) / 100;
        r[ck] = x;
        r["NIVEL_" + ck] = 1 + CORTES.filter(function (q) { return x >= q; }).length;
      });
      if (r.CM != null) r.CM_PORC = r1(acotar(55 + (r.CM - 500) * 0.19 + normal() * 5, 0, 100));
      if (r.CLE != null) {
        r.CLE_PORC = r1(acotar(67 + (r.CLE - 500) * 0.17 + normal() * 4, 0, 100));
        r.CLE_CO_PORC = r1(acotar(73 + (r.CLE - 500) * 0.16 + normal() * 9, 0, 100));
        r.CLE_CE_PORC = r1(acotar(72 + (r.CLE - 500) * 0.17 + normal() * 9, 0, 100));
        r.CLE_EE_PORC = r1(acotar(56 + (r.CLE - 500) * 0.2 + normal() * 12, 0, 100));
      }
      if (r.CLI != null) {
        r.CLI_PORC = r1(acotar(48 + (r.CLI - 500) * 0.2 + normal() * 4, 0, 100));
        r.CLI_CO_PORC = r1(acotar(51 + (r.CLI - 500) * 0.21 + normal() * 10, 0, 100));
        r.CLI_CE_PORC = r1(acotar(55 + (r.CLI - 500) * 0.2 + normal() * 10, 0, 100));
        r.CLI_EE_PORC = r1(acotar(38 + (r.CLI - 500) * 0.23 + normal() * 12, 0, 100));
      }

      // Cuestionario: actividades, actitudes, satisfacción y recursos
      if (cues) {
        var blanco = function () { return azar() < 0.03; };
        var refu = -a * 0.6 + normal() * 0.7, extra = isec * 0.5 + normal() * 0.7;
        [["REFUERZO_LCYL", 0.3], ["REFUERZO_MAT", 0.05], ["REFUERZO_ING", 0.3], ["REFUERZO_OTRAS", 0.7]].forEach(function (it) {
          if (!blanco()) r[it[0]] = escalon(refu + normal() * 0.6, [it[1], it[1] + 1.0, it[1] + 1.6], FRECUENCIA);
        });
        [["EXTRAESC_DEPORT", -0.8], ["EXTRAESC_ARTIST", 0.25], ["EXTRAESC_IDIOM", 0.15], ["EXTRAESC_OTRAS", 0.55]].forEach(function (it) {
          if (!blanco()) r[it[0]] = escalon(extra + normal() * 0.6, [it[1], it[1] + 0.9, it[1] + 1.5], FRECUENCIA);
        });
        var actitud = function (pref, n, base, desv, cortes, escala) {
          for (var q = 1; q <= n; q++) if (!blanco()) r[pref + q] = escalon(base + desv[(q - 1) % desv.length] + normal() * 0.7, cortes, escala);
        };
        var lect = a * 0.35 + (r.SEXO === "Mujer" ? 0.25 : -0.2) + normal() * 0.8;
        var mate = a * 0.45 + (r.SEXO === "Hombre" ? 0.15 : -0.1) + normal() * 0.8;
        var ingl = a * 0.3 + isec * 0.2 + normal() * 0.8;
        var viaje = isec * 0.6 + normal() * 0.7;
        var sat = normal() * 0.8 + (concertado ? 0.1 : 0) + efecto / 80;
        actitud("GUS_LECT_", 8, lect, [0, -0.3, 0.1, 0.4, 0.3, -0.1, 0.6, 0.5], [-0.75, -0.05, 0.75], ACUERDO);
        actitud("INT_MATEM_", 7, mate, [0.1, 0.1, 0.9, -0.1, 0, 0.05, -0.15], [-0.75, -0.05, 0.75], ACUERDO);
        actitud("EST_INGL_", 6, ingl, [0.9, 1.0, 0.2, 0.4, 0.2, -0.2], [-0.75, -0.05, 0.75], ACUERDO);
        actitud("APREN_INGL_", 4, viaje, [0, -0.6, -0.5, -0.2], [0.1, 0.7, 1.3], ACUERDO);
        actitud("SATISF_CENTRO_", 9, sat, [0.4, 0.1, 0.1, -0.1, 0.1, 0.4, 0, 0.2, -0.05], [-1.9, -1.1, 0.05], SATISF);
        [0.88, 0.9, 0.86, 0.78, 0.97, 0.74, 0.64, 0.79].forEach(function (pr, q) {
          if (!blanco()) r["RECURSO_" + (q + 1)] = azar() < acotar(pr + isec * 0.06, 0.2, 0.995) ? "Y" : "N";
        });
        r.INDIC_GUS_LECT = r1(lect + normal() * 0.3); r.INDIC_INT_MATEM = r1(mate + normal() * 0.3);
        r.INDIC_EST_INGL = r1(ingl + normal() * 0.3); r.INDIC_APREN_INGL = r1(viaje + normal() * 0.3);
        r.INDIC_SAT_CENT = r1(sat + normal() * 0.3); r.INDIC_REFUERZO = r1(refu + normal() * 0.3); r.INDIC_EXTRAESC = r1(extra + normal() * 0.3);
      }
      filas.push(r);
    }
  });
  // Cuartiles del ISEC de toda la comunidad
  var isecs = filas.filter(function (r) { return r.ISEC != null; }).map(function (r) { return r.ISEC; }).sort(function (x, y) { return x - y; });
  var cuart = [0.25, 0.5, 0.75].map(function (q) { return isecs[Math.floor(q * isecs.length)]; });
  filas.forEach(function (r) { if (r.ISEC != null) r.Q_ISEC = String(1 + cuart.filter(function (q) { return r.ISEC >= q; }).length); });

  lista.sort(function (x, y) { return x[1].localeCompare(y[1], "es") || x[0] - y[0]; });
  window.EV_DEMO_CENTROS = lista;

  // ---------------- Agregados (como datos.jsp) ----------------
  function txt(v) {   // valor de texto como lo da Filas.s(): números sin decimales sobrantes, vacío = null
    if (v == null) return null;
    if (typeof v === "number") return String(v);
    v = String(v).trim();
    return v === "" ? null : v;
  }
  function Agg(detalle) { this.n = 0; this.cues = 0; this.comp = COMP.map(function () { return [0, 0, 0, 0, 0, 0, 0, 0]; }); this.num = {}; this.fac = {}; this.cat = {}; this.detalle = detalle; }
  function sumar(a, base, x, nivel) {
    if (x == null) return;
    a[base]++; a[base + 1] += x; a[base + 2] += x * x;
    if (nivel != null && nivel >= 1 && nivel <= 5) a[base + 2 + nivel]++;
  }
  Agg.prototype.add = function (r) {
    var self = this, hizo = CUESTIONARIO.some(function (c) { return txt(r[c]) != null; });
    this.n++;
    if (hizo) this.cues++;
    COMP.forEach(function (c, i) { sumar(self.comp[i], 0, r[c], r["NIVEL_" + c]); });
    NUMERICAS.forEach(function (c) {
      var a = self.num[c] || (self.num[c] = [0, 0, 0]), x = r[c];
      if (x != null) { a[0]++; a[1] += x; a[2] += x * x; }
    });
    if (!this.detalle) return;
    FACTORES.forEach(function (c) {
      var v = txt(r[c]); if (v == null) v = "";
      var m = self.fac[c] || (self.fac[c] = {}), a = m[v];
      if (!a) { a = m[v] = []; for (var z = 0; z < 2 + COMP.length * 8; z++) a.push(0); }
      a[0]++;
      if (hizo) a[1 + COMP.length * 8]++;
      COMP.forEach(function (k, i) { sumar(a, 1 + i * 8, r[k], r["NIVEL_" + k]); });
    });
    CATEGORIAS.forEach(function (c) {
      var v = txt(r[c]); if (v == null) return;
      var m = self.cat[c] || (self.cat[c] = {});
      m[v] = (m[v] || 0) + 1;
    });
  };
  function red(x) { return x === Math.round(x) ? x : Math.round(x * 1e6) / 1e6; }
  Agg.prototype.json = function () {
    var o = { n: this.n, cues: this.cues, comp: {}, num: {} }, self = this;
    COMP.forEach(function (c, i) { o.comp[c] = self.comp[i].map(red); });
    $.each(this.num, function (c, a) { o.num[c] = a.map(red); });
    if (this.detalle) {
      o.fac = {}; $.each(this.fac, function (c, m) { o.fac[c] = {}; $.each(m, function (v, a) { o.fac[c][v] = a.map(red); }); });
      o.cat = this.cat;
    }
    return o;
  };

  function datos(pedido) {
    var centro = lista[0];
    if (pedido != null) centro = lista.filter(function (c) { return c[0] === String(pedido).trim(); })[0];
    if (!centro) return null;
    var id = +centro[0], titularidad = null, region = null, bilingue = null, grupos = {};
    filas.forEach(function (r) {
      if (r.ID_CENTRO !== id) return;
      titularidad = titularidad || r.TITULARIDAD; region = region || r.REGION; bilingue = bilingue || r.BILINGUE_SN;
      grupos[r.CLASE || "Sin grupo"] = 1;
    });
    grupos = Object.keys(grupos).sort();
    var amb = { T: new Agg(true), C: new Agg(true) };
    grupos.forEach(function (g) { amb["G:" + g] = new Agg(true); });
    amb.Z = new Agg(false); amb.TIT = new Agg(false); amb.BIL = new Agg(false);

    var maxN = COMP.map(function () { return [-Infinity, -Infinity, -Infinity, -Infinity, -Infinity, -Infinity]; });
    var minN = COMP.map(function () { return [Infinity, Infinity, Infinity, Infinity, Infinity, Infinity]; });
    var maxQ = [-Infinity, -Infinity, -Infinity, -Infinity, -Infinity], minQ = [Infinity, Infinity, Infinity, Infinity, Infinity];
    var porCentro = {};
    filas.forEach(function (r) {
      amb.T.add(r);
      if (r.ID_CENTRO === id) { amb.C.add(r); amb["G:" + (r.CLASE || "Sin grupo")].add(r); }
      if (r.REGION === region) amb.Z.add(r);
      if (r.TITULARIDAD === titularidad) amb.TIT.add(r);
      if (r.BILINGUE_SN === bilingue) amb.BIL.add(r);
      COMP.forEach(function (c, i) {
        var x = r[c], l = r["NIVEL_" + c];
        if (x != null && l >= 1 && l <= 5) { maxN[i][l] = Math.max(maxN[i][l], x); minN[i][l] = Math.min(minN[i][l], x); }
      });
      var q = r.Q_ISEC != null ? +r.Q_ISEC : null;
      if (r.ISEC != null && q >= 1 && q <= 4) { maxQ[q] = Math.max(maxQ[q], r.ISEC); minQ[q] = Math.min(minQ[q], r.ISEC); }
      var pc = porCentro[r.ID_CENTRO] || (porCentro[r.ID_CENTRO] = [0, 0, 0, 0, 0, 0, 0, 0, 0]);
      pc[0]++;
      COMP.forEach(function (c, i) { if (r[c] != null) { pc[1 + i * 2]++; pc[2 + i * 2] += r[c]; } });
      if (r.ISEC != null) { pc[7]++; pc[8] += r.ISEC; }
    });

    var cortes = {};
    COMP.forEach(function (c, i) { cortes[c] = [1, 2, 3, 4].map(function (l) { return Math.round((maxN[i][l] + minN[i][l + 1]) / 2 * 10) / 10; }); });
    var ambitos = {};
    $.each(amb, function (k, a) { ambitos[k] = a.json(); });
    var puntos = Object.keys(porCentro).map(Number).sort(function (x, y) { return x - y; }).map(function (k) {
      var p = porCentro[k], f = [];
      for (var i = 0; i < 4; i++) f.push(p[1 + i * 2] > 0 ? Math.round(p[2 + i * 2] / p[1 + i * 2] * 1000) / 1000 : null);
      f.push(k === id ? p[0] : null); f.push(k === id ? 1 : 0);
      return f;
    });
    var hoy = new Date(), dd = function (n) { return (n < 10 ? "0" : "") + n; };
    return {
      generado: dd(hoy.getDate()) + "/" + dd(hoy.getMonth() + 1) + "/" + hoy.getFullYear() + " 06:00",
      curso: "2025/26", nivel: "2º ESO",
      centro: { id: id, nombre: centro[1], localidad: centro[2], titularidad: titularidad, region: region, bilingue: bilingue, grupos: grupos },
      cortes: cortes,
      isec: { bajo: Math.round((maxQ[1] + minQ[2]) / 2 * 1000) / 1000, alto: Math.round((maxQ[3] + minQ[4]) / 2 * 1000) / 1000 },
      ambitos: ambitos, puntos: puntos, descripciones: {}
    };
  }

  // ---------------- Servidor simulado ----------------
  function parametros(op) {
    // En las peticiones GET jQuery pasa los parámetros a la dirección (…?centro=…)
    var p = {}, d = typeof op.data === "string" ? op.data : $.param(op.data || {}), q = (op.url || "").split("?")[1] || "";
    $.each((q + "&" + d).split("&"), function (i, par) {
      if (!par) return;
      var kv = par.split("=");
      p[decodeURIComponent(kv[0].replace(/\+/g, " "))] = decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
    });
    return p;
  }
  // Un script con <script src>: así también funciona al abrir la demo con doble clic (file://), donde no hay XMLHttpRequest
  function cargarScript(url) {
    return new Promise(function (ok, mal) {
      var s = document.createElement("script");
      s.src = url; s.onload = function () { ok(); }; s.onerror = function () { mal(new Error(url)); };
      document.head.appendChild(s);
    });
  }
  $.ajaxTransport("+*", function (op) {
    var url = op.url || "", temporizador;
    if (/pdfmake[^\/]*\.js/.test(url)) {
      return { send: function (cab, completar) { cargarScript(url).then(function () { completar(200, "success", { text: "" }); },
                                                                       function () { completar(404, "error"); }); },
               abort: function () {} };
    }
    if (!/datos\.jsp/.test(url)) return;
    return {
      send: function (cab, completar) {
        temporizador = setTimeout(function () {
          var r = datos(parametros(op).centro);
          if (r) completar(200, "success", { text: JSON.stringify(r) });
          else completar(403, "error", { text: '{"error":"Centro no permitido"}' });
        }, 250 + Math.random() * 200);
      },
      abort: function () { clearTimeout(temporizador); }
    };
  });

  // Fuentes y logos del informe PDF: van en js/pdf_recursos.js (en base64) y se cargan la primera vez que se pide un PDF
  var recursos = null;
  $(function () {
    if (!window.EV || !EV.binario) return;
    var original = EV.binario;
    EV.binario = function (u) {
      var nombre = decodeURI(u).split("/").pop();
      recursos = recursos || cargarScript("js/pdf_recursos.js");
      return recursos.then(function () {
        var b = (window.EV_DEMO_BIN || {})[nombre];
        if (!b) return original(u);
        var s = atob(b), a = new Uint8Array(s.length);
        for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
        return a.buffer;
      });
    };
  });

  // Selector de centros: lo que en el cuadro real escribe index.jsp con los centros del usuario
  window.EV_DEMO_RELLENAR = function () {
    var sel = document.getElementById("ev-centro");
    lista.forEach(function (c) {
      var o = document.createElement("option");
      o.value = c[0]; o.setAttribute("data-nombre", c[1]); o.setAttribute("data-detalle", c[2]);
      o.textContent = c[1] + " · " + c[2];
      sel.appendChild(o);
    });
    document.getElementById("ev-nombre").textContent = lista[0][1];
    document.getElementById("ev-demo-n").textContent = lista.length + " centros disponibles";
  };
})();
