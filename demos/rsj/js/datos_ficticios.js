/* =====================================================================================
   Demostración del Registro de Servicios Jurídicos con DATOS FICTICIOS.
   Sustituye al servidor: responde a las peticiones de datos.jsp con expedientes inventados (mismo formato JSON),
   generados en el navegador con una semilla fija (siempre salen los mismos). Ningún nombre, importe ni fecha es real.
   El resto de la página (gráficas, filtros, tabla, Excel) es el código real del cuadro de mando, sin cambios.
   ===================================================================================== */
(function () {
  "use strict";

  // Generador pseudoaleatorio con semilla (mulberry32): mismos datos en cada visita
  var semilla = 20261206;
  function azar() {
    semilla |= 0; semilla = (semilla + 0x6D2B79F5) | 0;
    var t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function uno(l) { return l[Math.floor(azar() * l.length)]; }
  function pesado(l) {   // [[valor, peso], ...]
    var s = 0, i, r;
    for (i = 0; i < l.length; i++) s += l[i][1];
    r = azar() * s;
    for (i = 0; i < l.length; i++) { r -= l[i][1]; if (r <= 0) return l[i][0]; }
    return l[l.length - 1][0];
  }
  function dos(n) { return (n < 10 ? "0" : "") + n; }
  function fecha(d) { return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate()); }

  // ---------------- Catálogos (inventados con nombres verosímiles) ----------------
  var EST = {
    1: "EN TRAMITE", 3: "PENDIENTE DE SENTENCIA", 5: "SENTENCIA RECURRIDA", 7: "EN EJECUCION DE SENTENCIA",
    9: "SUSPENDIDO", 15: "CONCLUIDO", 24: "CONCLUIDO-PENDIENTE DE COSTAS", 26: "CONCLUIDO-CAMBIO LETRADO-APARTADA DGSJ"
  };
  var JUR = { CO: "CONTENCIOSO-ADMINISTRATIVO", PE: "PENAL", LA: "SOCIAL", CI: "CIVIL", TC: "TRIBUNAL DE CUENTAS", CS: "CONSTITUCIONAL" };
  var MATERIAS = {
    CO: ["PERSONAL", "CONTRATACION ADMINISTRATIVA", "RESPONSABILIDAD PATRIMONIAL", "URBANISMO Y ORDENACION DEL TERRITORIO", "TRIBUTOS",
         "SUBVENCIONES", "MEDIO AMBIENTE", "SANCIONES ADMINISTRATIVAS", "EDUCACION", "SANIDAD", "SERVICIOS SOCIALES", "EXPROPIACION FORZOSA"],
    LA: ["DESPIDO", "RECLAMACION DE CANTIDAD", "SEGURIDAD SOCIAL", "CONFLICTO COLECTIVO", "TUTELA DE DERECHOS FUNDAMENTALES"],
    PE: ["DELITOS CONTRA LA ADMINISTRACION PUBLICA", "LESIONES", "DAÑOS", "DELITOS CONTRA LA HACIENDA PUBLICA", "MEDIO AMBIENTE"],
    CI: ["RECLAMACION DE CANTIDAD", "ARRENDAMIENTOS", "PATRIMONIO", "TERCERIAS"],
    TC: ["REINTEGRO POR ALCANCE"],
    CS: ["RECURSO DE INCONSTITUCIONALIDAD", "CONFLICTO DE COMPETENCIAS"]
  };
  var SUBMATERIAS = { "CO|01": ["PROVISION DE PUESTOS", "RETRIBUCIONES", "OPOSICIONES"], "CO|03": ["ASISTENCIA SANITARIA", "ACCIDENTES EN VIAS PUBLICAS"] };
  var LETRADOS = [
    ["AOS", "ANA BELEN ORTIZ SAINZ", "S"], ["JMR", "JAVIER MARTINEZ RUBIO", "S"], ["LGP", "LUCIA GARRIDO PASCUAL", "S"],
    ["DSE", "DAVID SAENZ ESCOLAR", "S"], ["MCA", "MARIA DEL CARMEN ALONSO", "S"], ["PRH", "PABLO ROMERO HERAS", "S"],
    ["ITL", "IRENE TOMAS LACALLE", "S"], ["FGB", "FERNANDO GIL BARRIOBERO", "S"], ["ELM", "ELENA LOPEZ MORENO", "S"],
    ["RVC", "RAUL VALLEJO CRESPO", "S"], ["NPA", "NURIA PEREZ ARNEDO", "S"], ["CJF", "CARLOS JIMENEZ FRIAS", "N"],
    ["TSM", "TERESA SOTO MUNILLA", "N"], ["ABD", "ALBERTO BLANCO DIEZ", "N"]
  ];
  var NOMBRES = ["Andrea", "Mario", "Lucía", "Hugo", "Sara", "Daniel", "Paula", "Álvaro", "Marta", "Jorge", "Laura", "Iker", "Nerea",
                 "Diego", "Elena", "Rubén", "Ainhoa", "Sergio", "Clara", "Óscar", "Irene", "Gonzalo", "Alba", "Víctor"];
  var APELLIDOS = ["García", "Ruiz", "Sáenz", "Martínez", "Pérez", "Gómez", "Ortega", "Navarro", "Domínguez", "Herrero", "Calvo",
                   "Medrano", "Lafuente", "Ibáñez", "Garrido", "Solana", "Espinosa", "Cárdenas", "Benito", "Arriaga", "Olarte"];
  var EMPRESAS = ["Construcciones Valle del Oja, S.L.", "Servicios Integrales Cierzo, S.A.", "Transportes Moncalvillo, S.L.",
                  "Bodegas Ficticias del Najerilla, S.A.", "Limpiezas Iregua, S.L.", "Ingeniería Peña Isasa, S.L.",
                  "Asociación Vecinal El Cubo (ficticia)", "Sindicato Imaginario de Empleados Públicos"];
  var ADMIN = ["Gobierno de La Rioja", "Consejería de Salud (ficticia)", "Consejería de Educación (ficticia)",
               "Servicio Riojano de Salud (simulado)", "Ayuntamiento de Villaejemplo", "Ministerio Fiscal"];
  var RECURSOS = ["PROCEDIMIENTO ORDINARIO", "PROCEDIMIENTO ABREVIADO", "RECURSO DE APELACION", "RECURSO DE SUPLICACION",
                  "DILIGENCIAS PREVIAS", "JUICIO VERBAL", "RECURSO DE CASACION"];

  function persona() { return uno(APELLIDOS).toUpperCase() + " " + uno(APELLIDOS).toUpperCase() + ", " + uno(NOMBRES).toUpperCase(); }
  function parte() { var r = azar(); return r < .62 ? persona() : r < .9 ? uno(EMPRESAS).toUpperCase() : uno(ADMIN).toUpperCase(); }
  function lista(n) { var l = [], i; for (i = 0; i < n; i++) l.push([parte(), i === 0 ? "X" : ""]); return l; }

  // ---------------- Expedientes ----------------
  var mat = {}, sub = {}, est = {}, let_ = {}, codMat = {};
  $.each(JUR, function (j) {
    codMat[j] = [];
    $.each(MATERIAS[j], function (i, m) { var c = dos(i + 1); mat[j + "|" + c] = m; codMat[j].push(c); });
  });
  $.each(SUBMATERIAS, function (k, l) { $.each(l, function (i, s) { sub[k + "|" + dos(i + 1)] = s; }); });
  $.each(EST, function (k, v) { est[k] = v; });
  $.each(LETRADOS, function (i, l) { let_[l[0]] = [l[1], l[2]]; });

  var hoy = new Date(), anyoHoy = hoy.getFullYear(), exp = [], cobe = 400000, n = 0;
  for (var anyo = 1995; anyo <= anyoHoy; anyo++) {
    var cuantos = Math.round(140 + (anyo - 1995) * 15 + azar() * 70);
    if (anyo === anyoHoy) cuantos = Math.round(cuantos * (hoy.getMonth() + 1) / 12);
    for (var i = 0; i < cuantos; i++) {
      n++; cobe += 1 + Math.floor(azar() * 3);
      var jur = pesado([["CO", 70], ["LA", 14], ["PE", 7], ["CI", 6], ["TC", .6], ["CS", .4]]);
      var m = uno(codMat[jur]);
      var s = SUBMATERIAS[jur + "|" + m] ? dos(1 + Math.floor(azar() * SUBMATERIAS[jur + "|" + m].length)) : "";
      var activos = LETRADOS.filter(function (l) { return l[2] === "S" || anyo < 2016; });
      var letrado = uno(activos)[0];
      var ini = new Date(anyo, Math.floor(azar() * 12), 1 + Math.floor(azar() * 28));
      if (ini > hoy) ini = new Date(hoy.getTime() - azar() * 20 * 86400000);
      // Duración: la mayoría acaba en 1 o 2 años; los antiguos casi todos están concluidos
      var dias = Math.round(Math.exp(5.6 + azar() * 1.4 + (azar() < .15 ? azar() * 1.3 : 0)));
      var fin = new Date(ini.getTime() + dias * 86400000), concluido = fin < hoy;
      var e = concluido ? pesado([[15, 88], [24, 9], [26, 3]]) : pesado([[1, 55], [3, 20], [5, 10], [7, 10], [9, 5]]);
      var cua = azar() < .55 ? Math.round(Math.exp(7 + azar() * 6.5)) + (azar() < .5 ? Math.round(azar() * 99) / 100 : 0) : "";
      var dtes = lista(azar() < .8 ? 1 : 1 + Math.floor(azar() * 4)), ddos = [[uno(ADMIN).toUpperCase(), "X"]];
      if (jur === "PE") { var t = dtes; dtes = ddos; ddos = t; }
      var nombreMat = mat[jur + "|" + m].toLowerCase();
      exp.push([cobe, n + "/" + anyo, String(anyo), uno(RECURSOS) + " " + (1 + Math.floor(azar() * 900)) + "/" + anyo, letrado, jur, m, e, cua,
                s, fecha(ini), concluido ? fecha(fin) : "",
                $.map(dtes, function (x) { return x[0]; }).join(", "), $.map(ddos, function (x) { return x[0]; }).join(", "),
                "Asunto de ejemplo en materia de " + nombreMat + " (datos simulados).", "", dtes, ddos, 0]);
    }
  }
  exp.reverse();

  var ahora = new Date();
  var DATOS = { generado: dos(ahora.getDate()) + "/" + dos(ahora.getMonth() + 1) + "/" + ahora.getFullYear() + " 06:00",
                est: est, jur: JUR, mat: mat, sub: sub, let: let_, exp: exp };

  // ---------------- Servidor simulado ----------------
  // Cualquier petición a .../datos.jsp se contesta aquí, con un pequeño retardo como el de la red
  $.ajaxTransport("+*", function (op) {
    if (!/datos\.jsp/.test(op.url)) return;
    var temporizador;
    return {
      send: function (cab, completar) {
        temporizador = setTimeout(function () {
          var d = DATOS;
          if (/textos=no/.test(op.url)) {   // el resumen no necesita los textos
            d = $.extend({}, DATOS, { exp: $.map(DATOS.exp, function (r) { return [r.slice(0, 12).concat(["", "", "", "", null, null, 0])]; }) });
          }
          completar(200, "success", { text: JSON.stringify(d) });
        }, 350);
      },
      abort: function () { clearTimeout(temporizador); }
    };
  });
})();
