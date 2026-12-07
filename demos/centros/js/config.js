/* =====================================================================================
   Panel de mando de centros · Evaluación de diagnóstico — CONFIGURACIÓN DEL NAVEGADOR
   Textos, colores (los del documento del panel), orden de las respuestas, factores y temas.
   Lo que viene de la base de datos (columnas) se configura en config.jspf y datos.jsp.
   ===================================================================================== */

var EV_CONFIG = {

  titulo: "Panel de centro - Evaluación de diagnóstico",
  organismo: "Consejería de Educación · Gobierno de La Rioja",
  logo: "../plugin_cm/image/La%20Rioja_color.png",

  // Competencias: código (columna), nombre y color de su cabecera en las gráficas (documento, gráfico 6)
  competencias: [
    { k: "CM",  t: "Matemáticas",       corto: "Matemáticas", color: "#e8a77c" },
    { k: "CLE", t: "Lengua castellana", corto: "Lengua",      color: "#93c4d0" },
    { k: "CLI", t: "Lengua inglesa",    corto: "Inglés",      color: "#a9d18e" }
  ],

  // Colores de los ámbitos (documento: centro en verde, La Rioja en azul pizarra, otros centros en gris)
  colores: {
    centro: "#6ab023",          // barras del centro
    centroPunto: "#0b5a2a",     // el centro en las gráficas de dispersión
    rioja: "#2c3e50",           // La Rioja
    riojaPunto: "#a0522d",      // La Rioja en las gráficas de dispersión
    zona: "#8aa9bf",
    titularidad: "#6b4a35",
    bilingue: "#d4a72c",
    otros: "#a3a3a3",
    banda: "rgba(150,150,150,.22)",
    // Grupos y categorías (documento, gráficos 13 y 19)
    // (sin verdes, para no confundirse con el centro)
    serie: ["#8e9fcf", "#de8a5a", "#e8c31f", "#c7a4cc", "#6fc0c8", "#b0846a", "#e57399", "#7f8c8d", "#4f6fae", "#d9b38c"],
    // Niveles N1..N5 (documento: distribución por nivel de competencia)
    niveles: ["#1f4e63", "#86adc0", "#cde6f6", "#5b8c6b", "#2dbe4a"],
    // Escala de acuerdo de 4 puntos (documento: satisfacción con el centro)
    acuerdo: ["#e8a284", "#efd25a", "#cfe6a0", "#9cc77a"],
    // Frecuencias (nunca ... 5 o más veces)
    frecuencia: ["#d9dde0", "#bcd3e3", "#86adc0", "#1f4e63"]
  },

  // Nombre de cada valor tal como viene en la tabla (los que no estén aquí se muestran tal cual)
  etiquetas: {
    "Bachillerto o grado medio": "Bachillerato o grado medio",
    "<2": "Menos de 2 años", "2": "2 años", "3": "3 años", "4 o más": "4 años o más",
    "Y": "Sí", "N": "No",
    "<1 hora": "Menos de 1 hora", ">16 horas": "Más de 16 horas", ">6 días": "Más de 6 días", ">200": "Más de 200",
    "": "Sin respuesta"
  },

  // Factores de contexto (columna, nombre, orden de las respuestas y etiquetas propias)
  factores: [
    { k: "SEXO", t: "Sexo", orden: ["Mujer", "Hombre"] },
    { k: "ORIGEN", t: "Origen (inmigración)", orden: ["Nacional", "Inmigrante 2ª generación", "Inmigrante 1ª generación"] },
    { k: "Q_ISEC", t: "Nivel socioeconómico (cuartil de ISEC)", orden: ["1", "2", "3", "4"],
      etiquetas: { "1": "Cuartil 1 (más bajo)", "2": "Cuartil 2", "3": "Cuartil 3", "4": "Cuartil 4 (más alto)" } },
    { k: "TRIM_NAC", t: "Trimestre de nacimiento", orden: ["1", "2", "3", "4"],
      etiquetas: { "1": "1.er trimestre", "2": "2.º trimestre", "3": "3.er trimestre", "4": "4.º trimestre" } },
    { k: "EDAD_ESCOLARIZACION", t: "Edad de escolarización", orden: ["<2", "2", "3", "4 o más"] },
    { k: "INCORP_SIST_ED_ESP", t: "Incorporación al sistema educativo español", orden: ["Infantil", "1º/2º Primaria", "3º/4º Primaria", "5º/6º Primaria", "Secundaria"] },
    { k: "REPETIDOR", t: "Repetición de curso", orden: ["N", "Y"], etiquetas: { "N": "No ha repetido", "Y": "Ha repetido" } },
    { k: "ABSENTISMO", t: "Absentismo escolar", orden: ["1-2 días", "3-4 días", "5-6 días", ">6 días"] },
    { k: "IDIOMA_HOGAR", t: "Lengua hablada en casa", orden: ["Español", "Otro"] },
    { k: "DEDICACION_TAREAS", t: "Tiempo dedicado a tareas escolares", orden: ["<1 hora", "1-6 horas", "6-11 horas", "11-16 horas", ">16 horas"] },
    { k: "EXPECTATIVA", t: "Expectativas académicas", orden: ["Secundarios", "Bachillerto o grado medio", "Grado superior", "Universitarios"] },
    { k: "ESTUDIOS", t: "Estudios de los progenitores", orden: ["Sin estudios o primarios", "Secundarios", "Bachillerto o grado medio", "Grado superior", "Universitarios"] },
    { k: "NIVEL_OCUP", t: "Ocupación de los progenitores", orden: ["Sin ocupación remunerada", "Bajo o medio-bajo", "Medio", "Alto"] },
    { k: "LIBROS", t: "Libros en el hogar", orden: ["0-10", "11-50", "51-100", "101-200", ">200"] }
  ],

  // Escalas de respuesta del cuestionario
  escalas: {
    acuerdo: ["Muy en desacuerdo", "Un poco en desacuerdo", "Un poco de acuerdo", "Muy de acuerdo"],
    satisfaccion: ["Nada de acuerdo", "Poco de acuerdo", "Bastante de acuerdo", "Muy de acuerdo"],
    frecuencia: ["Nunca", "1 o 2 veces por semana", "3 o 4 veces por semana", "5 o más veces por semana"],
    sino: ["Y", "N"]
  },

  // Temas de “Hábitos, actitudes y entorno”.
  //   tipo "participa": % de estudiantes que hacen la actividad (cualquier respuesta distinta de “Nunca”), centro frente a La Rioja.
  //   tipo "si":        % que responde “Sí” a cada recurso.
  //   tipo "acuerdo":   barras apiladas con la escala de acuerdo de cada afirmación.
  //   tipo "factor":    distribución de las respuestas de un factor, centro frente a La Rioja.
  //   indice:           columna del índice (media 0 en La Rioja) que resume el tema.
  //   items:            [columna, texto]. El texto que se muestra es el de la tabla D_EVAL_DESCRIPCIONES (VARIABLE -> DESCRIPCION),
  //                     que llega en datos.descripciones; el de aquí solo se usa si la tabla no tiene esa variable.
  temas: [
    { k: "refuerzo", t: "Actividades extraescolares de refuerzo", tipo: "participa", indice: "INDIC_REFUERZO",
      items: [["REFUERZO_LCYL", "Lengua castellana y literatura"], ["REFUERZO_MAT", "Matemáticas"], ["REFUERZO_ING", "Inglés"], ["REFUERZO_OTRAS", "Otras materias"]] },
    { k: "extraesc", t: "Otras actividades extraescolares", tipo: "participa", indice: "INDIC_EXTRAESC",
      items: [["EXTRAESC_DEPORT", "Deportivas"], ["EXTRAESC_ARTIST", "Artísticas"], ["EXTRAESC_IDIOM", "Idiomas"], ["EXTRAESC_OTRAS", "Otras"]] },
    { k: "lectura", t: "Gusto por la lectura", tipo: "acuerdo", escala: "acuerdo", indice: "INDIC_GUS_LECT",
      items: [["GUS_LECT_1", "Me parece divertido leer"], ["GUS_LECT_2", "Leer es una de mis actividades favoritas"], ["GUS_LECT_3", "Me gustaría leer más"], ["GUS_LECT_4", "Leo para aprender"],
              ["GUS_LECT_5", "Leo para entretenerme"], ["GUS_LECT_6", "Leer me relaja"], ["GUS_LECT_7", "Comprendo todo lo que leo"], ["GUS_LECT_8", "Encuentro información en un texto con facilidad"]] },
    { k: "matematicas", t: "Interés por las matemáticas", tipo: "acuerdo", escala: "acuerdo", indice: "INDIC_INT_MATEM",
      items: [["INT_MATEM_1", "Me gusta aprender matemáticas"], ["INT_MATEM_2", "Las matemáticas se me dan bien"], ["INT_MATEM_3", "Creo que las matemáticas son importantes"], ["INT_MATEM_4", "Las matemáticas me resultan entretenidas"],
              ["INT_MATEM_5", "Me gusta resolver problemas matemáticos"], ["INT_MATEM_6", "Comprendo fácilmente las cuestiones de matemáticas"], ["INT_MATEM_7", "Matemáticas es una de mis materias favoritas"]] },
    { k: "ingles", t: "Interés por el inglés: estudio", tipo: "acuerdo", escala: "acuerdo", indice: "INDIC_EST_INGL",
      items: [["EST_INGL_1", "Estudiar inglés es muy útil para mi vida personal"], ["EST_INGL_2", "Estudiar inglés me será muy útil para conseguir un buen empleo"], ["EST_INGL_3", "Aprender inglés se me da bien"],
              ["EST_INGL_4", "Comprendo los textos escritos en inglés que trabajamos en clase"], ["EST_INGL_5", "Comprendo los audios en inglés que me ponen en clase"], ["EST_INGL_6", "Trato de tener contacto con el inglés fuera de clase"]] },
    { k: "ingles2", t: "Interés por el inglés: aprendizaje", tipo: "acuerdo", escala: "acuerdo", indice: "INDIC_APREN_INGL",
      items: [["APREN_INGL_1", "Frecuencia de viajes familiares a países en los que hablan inglés"], ["APREN_INGL_2", "Frecuencia de intercambios a países en los que hablan inglés"], ["APREN_INGL_3", "Frecuencia de campamentos para la práctica del inglés"], ["APREN_INGL_4", "Frecuencia de aprendizaje o conversación online en inglés"]] },
    { k: "expectativa", t: "Expectativas académicas", tipo: "factor", factor: "EXPECTATIVA" },
    { k: "estudios", t: "Estudios de los progenitores", tipo: "factor", factor: "ESTUDIOS" },
    { k: "ocupacion", t: "Ocupación de los progenitores", tipo: "factor", factor: "NIVEL_OCUP" },
    { k: "recursos", t: "Recursos digitales del hogar", tipo: "si",
      items: [["RECURSO_1", "Ordenador de sobremesa, portátil o tablet propios"], ["RECURSO_2", "Teléfono móvil propio con conexión de datos"], ["RECURSO_3", "Un espacio personal para estudiar o hacer deberes"], ["RECURSO_4", "Una habitación propia"],
              ["RECURSO_5", "Acceso a internet en casa"], ["RECURSO_6", "Una Smart TV"], ["RECURSO_7", "Consola de videojuegos"], ["RECURSO_8", "Suscripción a plataformas de entretenimiento"]] },
    { k: "libros", t: "Libros en el hogar", tipo: "factor", factor: "LIBROS" },
    { k: "satisfaccion", t: "Satisfacción con el centro", tipo: "acuerdo", escala: "satisfaccion", indice: "INDIC_SAT_CENT",
      items: [["SATISF_CENTRO_1", "En general, tengo buena relación con mis compañeros y compañeras de clase"], ["SATISF_CENTRO_2", "Recibo de mis compañeros y compañeras el apoyo que necesito"],
              ["SATISF_CENTRO_3", "Recibo el apoyo que necesito del profesorado del centro"], ["SATISF_CENTRO_4", "Me gusta estar en el centro"],
              ["SATISF_CENTRO_5", "El profesorado de mi centro es justo conmigo"], ["SATISF_CENTRO_6", "Siento seguridad en el centro"],
              ["SATISF_CENTRO_7", "Me siento parte de este centro"], ["SATISF_CENTRO_8", "La formación que recibo en el centro es buena"],
              ["SATISF_CENTRO_9", "Siento orgullo de ir a este centro"]] }
  ],

  // Destrezas de las lenguas (porcentaje de aciertos)
  destrezas: [["CO", "Comprensión oral"], ["CE", "Comprensión escrita"], ["EE", "Expresión escrita"]],

  // Mínimo de estudiantes para dibujar una media con su intervalo (con menos, el intervalo no dice nada)
  minimoIntervalo: 5,
  // Mínimo de estudiantes para mostrar una media en los factores de contexto (con uno o dos se vería la nota de un estudiante)
  minimoMedia: 3
};
