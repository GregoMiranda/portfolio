/* =====================================================================================
   Panel de mando de centros · Evaluación de diagnóstico — DESCRIPCIÓN DE LOS NIVELES
   Qué sabe hacer el alumnado en cada nivel (N1 a N5) de cada competencia.
   Texto de la Consejería: “Niveles de rendimiento 2ESO.docx” (evaluación 2025-2026, 2.º ESO).
   Lo usan la ventana “Qué significa cada nivel” (js/centros.js, EV.dialogoNiveles) y el informe PDF (js/informe.js).
   Por competencia (claves de EV_CONFIG.competencias): niveles de N5 a N1; cada nivel, bloques [destreza, [tareas]]
   (destreza vacía cuando la competencia no se divide en destrezas).
   ===================================================================================== */

var EV_NIVELES = {
  titulo: "Descripción de los niveles de adquisición de las competencias",
  intro: "Los y las estudiantes que han alcanzado un determinado nivel de competencia pueden desempeñar las tareas que se indican en ese nivel y en los inferiores, y tienen dificultades para realizar las señaladas en los niveles superiores.",
  comps: {
    CLE: {
      t: "Competencias específicas de Lengua Castellana y Literatura",
      niveles: {
        N5: [["Comprensión oral y escrita", ["Interpreta el efecto de un recurso expresivo en textos expositivos escritos."]],
             ["Expresión escrita", ["Usa los signos de puntuación de forma correcta.",
                                    "Usa los organizadores textuales para vertebrar el texto adecuadamente."]]],
        N4: [["Comprensión oral", ["Infiere información relevante de un texto dialogado oral."]],
             ["Comprensión escrita", ["Evalúa la fiabilidad de uno o varios textos escritos de distintos tipos."]]],
        N3: [["Comprensión oral", ["Valora la idoneidad del título o de otro elemento del texto dialogado oral.",
                                   "Reflexiona sobre procedimientos expositivos en un texto dialogado oral."]],
             ["Comprensión escrita", ["Diferencia las distintas tipologías textuales en textos escritos.",
                                      "Interpreta palabras, enunciados o textos desde un punto de vista lingüístico."]],
             ["Expresión escrita", ["Usa algunos organizadores textuales concretos.",
                                    "La mayoría de los elementos del registro que usa son adecuados."]]],
        N2: [["Comprensión oral", ["Infiere información relevante de un texto dialogado oral.",
                                   "Valora la validez de los argumentos en situaciones comunicativas orales.",
                                   "Interpreta palabras y textos desde un punto de vista lingüístico en un texto oral."]],
             ["Comprensión escrita", ["Localiza información explícita en un texto expositivo escrito.",
                                      "Interpreta la estructura global de textos escritos de distintos tipos.",
                                      "Relaciona procedimientos de sustitución lingüística en textos escritos.",
                                      "Interpreta la intención comunicativa del emisor en un texto expositivo escrito.",
                                      "Selecciona la información más relevante de una infografía."]],
             ["Expresión escrita", ["Utiliza un vocabulario correcto.",
                                    "Comete de tres a seis errores ortográficos.",
                                    "Comete de tres a seis errores en la acentuación.",
                                    "Comete menos de tres errores morfosintácticos.",
                                    "Comete algunos errores en la puntuación que no afectan a la comprensión."]]],
        N1: [["Comprensión oral", ["Interpreta la estructura global de un texto dialogado oral.",
                                   "Localiza información explícita en un texto dialogado oral.",
                                   "Diferencia las distintas tipologías textuales en un texto oral.",
                                   "Infiere las causas del comportamiento de los personajes en un texto oral."]],
             ["Comprensión escrita", ["Deduce el tema principal en textos escritos.",
                                      "Infiere información relevante de textos escritos.",
                                      "Interpreta la intención comunicativa del emisor en textos escritos sencillos.",
                                      "Relaciona procedimientos de sustitución lingüística en textos escritos sencillos.",
                                      "Reflexiona sobre procedimientos utilizados en un texto, como ejemplificación, definición, clasificación, citación, etc.",
                                      "Localiza información explícita en una infografía.",
                                      "Localiza información a través del lenguaje no verbal.",
                                      "Diferencia las distintas tipologías textuales en una infografía."]],
             ["Expresión escrita", ["Se ciñe al tema del texto."]]]
      }
    },
    CM: {
      t: "Competencias específicas de Matemáticas",
      niveles: {
        N5: [["", ["Relaciona conocimientos previos en situaciones nuevas.",
                   "Comprende y emplea diferentes representaciones (gráficos, dibujos, diagramas…) para explicar las soluciones de un problema."]]],
        N4: [["", ["Identifica situaciones problemáticas complejas de la realidad susceptibles de contener problemas de interés.",
                   "Emplea una estrategia adecuada en la resolución de problemas complejos."]]],
        N3: [["", ["Aplica conocimientos matemáticos a la resolución de problemas en contextos no matemáticos.",
                   "Utiliza diferentes representaciones claras y adecuadas (gráficos, dibujos, diagramas…) para explicar, argumentar y comunicar las soluciones de un problema.",
                   "Comprueba la validez matemática de las soluciones obtenidas.",
                   "Valora posibles generalizaciones para resolver un problema matemático en nuevas situaciones.",
                   "Usa las relaciones entre conceptos y procesos matemáticos para analizar situaciones.",
                   "Justifica la relación entre determinados conceptos y procesos matemáticos.",
                   "Utiliza modelos matemáticos sencillos en la resolución de problemas.",
                   "Justifica los pasos seguidos en la comprobación de una conjetura o resolución de un problema.",
                   "Comprueba si un objeto forma parte de un patrón.",
                   "Completa la resolución del problema dando una solución explícita."]]],
        N2: [["", ["Selecciona el algoritmo adecuado entre varios para resolver el problema.",
                   "Argumenta sobre la validez de una solución o conclusión en el contexto del problema planteado.",
                   "Analiza situaciones del mundo real utilizando conceptos, herramientas y estrategias matemáticas.",
                   "Analiza patrones, propiedades o relaciones en una situación concreta.",
                   "Valora posibles generalizaciones para resolver un problema matemático sencillo en nuevas situaciones.",
                   "Selecciona la estrategia más eficaz en la resolución de problemas.",
                   "Extrae conclusiones a partir de la interpretación o comparación de datos o representaciones o resultados obtenidos.",
                   "Emplea la organización de la información y la descomposición en partes."]]],
        N1: [["", ["Identifica situaciones problemáticas de la realidad susceptibles de contener problemas de interés sencillos.",
                   "Selecciona la estrategia más eficaz en la resolución de problemas sencillos."]]]
      }
    },
    CLI: {
      t: "Competencias específicas de Lengua extranjera (inglés)",
      niveles: {
        N5: [["Comprensión oral", ["Infiere léxico habitual a partir de información oral."]],
             ["Expresión escrita", ["Emplea variedad de conectores cuando son necesarios.",
                                    "Transmite por escrito información breve y sencilla, siempre que se trate de temas concretos y conocidos.",
                                    "Emplea un vocabulario preciso cuyo significado aporta unidad semántica al texto."]]],
        N4: [["Expresión escrita", ["Expresa las ideas de manera clara y comprensible.",
                                    "Traduce textos muy breves sobre temas conocidos y cotidianos que contienen vocabulario de mayor frecuencia; a pesar de los errores, la traducción resulta comprensible.",
                                    "Añade a la idea principal información nueva.",
                                    "Aplica correctamente las normas gramaticales.",
                                    "La expresión se adapta al tipo de texto que se requiere del alumno.",
                                    "Expone las ideas de forma ordenada.",
                                    "Utiliza correctamente los signos de puntuación.",
                                    "Respeta la estructura del texto.",
                                    "No comete faltas ortográficas."]]],
        N3: [["Comprensión oral", ["Valora la importancia de determinados datos o pruebas.",
                                   "Deduce significados de términos o expresiones desconocidas a partir del contexto."]],
             ["Comprensión escrita", ["Reconoce la idea principal implícita de un texto.",
                                      "Deduce la finalidad del texto.",
                                      "Valora la importancia de determinados datos o pruebas.",
                                      "Reorganiza las ideas e informaciones contenidas en un texto.",
                                      "Interpreta información relevante del texto integrando datos explícitos.",
                                      "Valora la relación entre los elementos gráficos y verbales del texto."]],
             ["Expresión escrita", ["No realiza repeticiones innecesarias en el vocabulario."]]],
        N2: [["Comprensión oral", ["Localiza información explícita directamente identificable en el texto.",
                                   "Deduce las ideas secundarias.",
                                   "Selecciona el patrón contextual comunicativo que conlleva el texto.",
                                   "Interpreta datos e información relevante del texto.",
                                   "Valora la adecuación del título de acuerdo con la idea principal."]],
             ["Comprensión escrita", ["Reconoce la idea principal explícita de un texto.",
                                      "Infiere información básica sobre aspectos socioculturales.",
                                      "Infiere léxico habitual.",
                                      "Localiza ideas concretas o información específica de un texto.",
                                      "Selecciona el patrón contextual comunicativo que conlleva el texto.",
                                      "Deduce las ideas secundarias.",
                                      "Interpreta datos e información relevante del texto.",
                                      "Reconoce palabras, enunciados o textos desde un punto de vista lingüístico."]]],
        N1: [["Comprensión oral", ["Infiere léxico habitual sencillo."]],
             ["Comprensión escrita", ["Relaciona el contenido del texto con la temática propuesta.",
                                      "Reconoce la estructura de un texto (partes, secuencia)."]]]
      }
    }
  }
};
