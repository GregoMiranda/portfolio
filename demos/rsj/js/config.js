/* =====================================================================================
   Registro de Servicios Jurídicos (RSJ) - CONFIGURACIÓN
   Todo lo que se puede querer cambiar sin tocar la lógica está aquí:
   textos, colores, qué estados cuentan como "concluido", desde qué año se dibujan las gráficas...
   ===================================================================================== */

var RSJ_CONFIG = {

  // Carpeta del cuadro de mando (se calcula sola a partir de la dirección de la página: /pentaho/rsj/)
  carpeta: location.pathname.replace(/\/rsj\/.*$/, "/rsj/"),

  // Textos de cabecera, pie y Excel
  titulo: "Registro de Servicios Jurídicos",
  unidad: "Dirección General de los Servicios Jurídicos",
  servicio: "Servicio Jurídico General",
  organismo: "Gobierno de La Rioja",
  logo: "../plugin_cm/image/La%20Rioja_color.png",

  // Documentos del expediente en ABC (se abre en otra pestaña). Al final se añade el COBE cifrado que manda datos.jsp.
  // Es la misma dirección que usan Convenios y Publicidad.
  urlDocumentos: "",

  // Minutos que el navegador reutiliza los datos ya descargados al cambiar entre resumen y detalle (js/comun.js, RSJ.memoria).
  // Los datos se cargan cada noche: pasado este tiempo se vuelven a pedir al servidor.
  minutosMemoria: 30,
  // Milisegundos que espera el resumen, ya pintado, antes de pedir en segundo plano los datos del detalle (para no frenar las animaciones)
  esperaPrecarga: 1500,

  // Estados (D_RSJ_PTH_ESTADOS.ESTADO_CODIGO) que se consideran expediente CONCLUIDO.
  // Todos los demás cuentan como EN TRÁMITE.
  //   15 CONCLUIDO · 24 CONCLUIDO-PENDIENTE DE COSTAS · 26 CONCLUIDO-CAMBIO LETRADO-APARTADA DGSJ
  estadosConcluidos: [15, 24, 26],

  // Fechas de inicio y de fin anteriores a esta no se tienen en cuenta para calcular duraciones ni las entradas y salidas por año
  // (hay años mal tecleados en el registro: 0002, 0209, 1010...). En la tabla del detalle se ven tal cual están.
  fechaMinima: "1980-01-01",

  // Tramos de la gráfica “Duración de los expedientes concluidos” del resumen (días desde la fecha de inicio hasta la de fin).
  // Cada tramo llega HASTA ese número de días (incluido); el último, sin límite. cod: lo que se guarda en el filtro.
  tramosDuracion: [
    { cod: "1", hasta: 182,  txt: "Menos de 6 meses" },
    { cod: "2", hasta: 365,  txt: "De 6 meses a 1 año" },
    { cod: "3", hasta: 730,  txt: "De 1 a 2 años" },
    { cod: "4", hasta: 1095, txt: "De 2 a 3 años" },
    { cod: "5", hasta: 1826, txt: "De 3 a 5 años" },
    { cod: "6", hasta: null, txt: "Más de 5 años" }
  ],
  // Colores de “Entradas y salidas por año”: azul negro y verde oficiales del logo
  colorIniciados: "#213945",
  colorFinalizados: "#3e803c",

  // Las gráficas de evolución empiezan en este año (antes de 1995 hay muy pocos expedientes registrados)
  primerAnyo: 1995,

  // Evolución anual: se ven todos los años que quepan con este ancho (píxeles por año), los más recientes; si no caben
  // todos, aparece una barra para desplazarse hacia los anteriores y el botón de reiniciar la gráfica
  anchoAnyo: 38,

  // El ojo de la evolución anual: escribe los valores sobre la gráfica (js/resumen.js, pintarEvolucion).
  // Con los valores a la vista cada año ocupa más (anchoAnyo) y las barras son más anchas (anchoBarra), para que quepan las cifras.
  // Cada tramo lleva su cifra solo si le cabe (altoTramo de alto y anchoLetra por carácter); encima, el total del año.
  valores: { anchoAnyo: 50, anchoBarra: 40, letra: 9, anchoLetra: 5.5, altoTramo: 13 },

  // Colores de cada jurisdicción (se usan en todas las gráficas: un color siempre significa lo mismo).
  // Paleta comprobada para daltonismo. Las gráficas apiladas y el Excel las muestran en este orden.
  jurisdicciones: [
    { cod: "CO", color: "#3e803c" },   // Contencioso-administrativo
    { cod: "PE", color: "#a04ca0" },   // Penal
    { cod: "LA", color: "#2196a8" },   // Laboral
    { cod: "CI", color: "#cc6a10" },   // Civil
    { cod: "TC", color: "#5a6fc0" },   // Tribunal de Cuentas
    { cod: "CS", color: "#b8334f" }    // Constitucional
  ],
  // Color de una jurisdicción que tenga expedientes y no esté en la lista de arriba (hoy, ninguna): sale con su nombre y este color
  colorSinAsignar: "#7f7f7f",

  // Evolución anual: altura mínima en píxeles de cada tramo con expedientes. Un año llega a 1.600 expedientes, así que
  // sin esto los tramos de 1 a 4 (Tribunal de Cuentas, Constitucional) no se verían; la cifra exacta está en el recuadro del año
  alturaMinimaTramo: 4,

  // Situación del expediente
  colorTramite: "#cc6a10",
  colorConcluido: "#3e803c",

  // ---- Documentos (actos) de los expedientes: H_RSJ_PTH_EXP_DOCUMENTOS (js/documentos.js, doc_resumen.js y doc_detalle.js) ----
  documentos: {
    // Nombre de cada tipo de documento (TIPO_CODIGO). PENDIENTE: el registro no tiene todavía la tabla de tipos (diciembre de 2026);
    // mientras tanto se ve "Tipo 21". Cuando llegue: { "21": "Demanda", "22": "Sentencia", ... } o mejor leerla en documentos/datos.jsp
    tipos: {},
    // Valores de FALLO. PENDIENTE de confirmar con el responsable de los datos (se suponen así)
    fallos: { F: "Favorable", D: "Desfavorable", P: "Parcialmente favorable" },
    fallosPlural: { F: "favorables", D: "desfavorables", P: "parciales" },   // cifra “Con fallo” del resumen
    coloresFallo: { F: "#3e803c", D: "#b8334f", P: "#cc6a10" },
    // Documentos cuyo expediente no está en H_RSJ_PTH_EXPEDIENTES (en las gráficas, en gris)
    colorSinExpediente: "#9e9e9e",
    // Color de las barras que cuentan documentos (tipos, órganos, letrados): el verde del cuadro
    color: "#3e803c",
    // Juicios y vencimientos de las cifras del resumen: los de los próximos N días (la tabla de abajo enseña todos los que manda
    // documentos/datos.jsp, DIAS_PROXIMOS = 60)
    diasProximos: 30,
    // Periodo con el que se abre el detalle de documentos: los últimos N meses (unos 10.000 documentos al año)
    mesesPeriodo: 12
  },

  // Palabras que deben seguir en mayúsculas al pasar las denominaciones de la base de datos
  // ("PENDIENTE SENTENCIA" -> "Pendiente sentencia")
  siglas: ["CAR", "C.A.R.", "DGSJ", "SERIS", "SS", "TC"]
};
