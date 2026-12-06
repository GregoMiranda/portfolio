/* Configuración del resumen de ayudas: textos de los filtros, colores y opciones de las gráficas.
   Los valores de los selectores llegan de la base de datos (AY_CATALOGOS, en index.jsp). */

var AY_CONFIG = {
  carpeta: AY_CONTEXTO + "/agricultura/ayudas_agricultura/resumen_ayudas_v2/",
  titulo: "Ayudas de agricultura",
  organismo: "Gobierno de La Rioja",
  logo: AY_CONTEXTO + "/plugin_cm/image/La Rioja_color.png",
  manual: AY_CONTEXTO + "/agricultura/ayudas_agricultura/resumen_ayudas_v2/manual/manual_resumen_ayudas.pdf",
  filasPorPagina: 10,

  // Selectores de la cabecera, en el orden en que se ven. cat: lista de AY_CATALOGOS; ops: lista fija.
  // inicial: "ultimo" = la última opción de la lista (el plan más reciente); sin inicial, “Todos”
  filtros: [
    { k: "plan",          t: "Plan",                cat: "plan", inicial: "ultimo" },
    { k: "tipo",          t: "Tipo de ayuda",       cat: "tipo" },
    { k: "tipo_pago",     t: "Tipo de pago",        cat: "tipo_pago" },
    { k: "estado",        t: "Estado",              ops: [["2", "Pagado"], ["3", "Pendiente de pago"]] },
    { k: "anio_sol",      t: "Año solicitud ayuda", cat: "anio_sol" },
    { k: "anio_sol_pago", t: "Año solicitud pago",  cat: "anio_sol_pago" },
    { k: "anio_pago",     t: "Año pago",            cat: "anio_pago" },
    { k: "anio_fega",     t: "Ejercicio FEGA",      cat: "anio_fega" },
    // tipo "fecha": calendario; sin fecha = “Todos” (también los pendientes). Con fecha manda también en las gráficas.
    { k: "fecha_hasta",   t: "Pagos hasta",         tipo: "fecha",
      ayuda: "Seleccione una fecha para mostrar los pagos ejecutados hasta esa fecha (sin los pendientes). Para volver a mostrar todos los pagos pulse sobre el aspa (×)" }
  ],

  aniosEvolucion: [["1", "Año solicitud ayuda"], ["2", "Año pago"], ["4", "Ejercicio FEGA"], ["3", "Año solicitud pago"]],
  indicadores: [
    { v: "1", t: "Importe", euros: true },
    { v: "2", t: "Expedientes" },
    { v: "3", t: "Solicitantes" }
  ],
  aniosVisibles: 12,     // con más años, la gráfica abre en los últimos y aparece una barra para ir a los anteriores

  // Colores por grupo de ayuda: se asignan por su posición en AY_CATALOGOS.grupos, así un grupo conserva su color
  // aunque cambie el plan o los filtros. Paleta comprobada para daltonismo. Si hubiera más grupos que colores, salen en colorOtros.
  coloresGrupo: ["#2196a8", "#a04ca0", "#cc6a10", "#5a6fc0", "#b8334f", "#d9a21b"],
  colorOtros: "#8A938E",

  // Gráfica de la ayuda seleccionada
  colorImporte: "#3c6e9e",
  colorExpedientes: "#5b8db8",
  colorSolicitantes: "#d9a21b",

  // Fuentes de financiación de la franja de la cabecera
  fuentes: [
    { k: "ue",   t: "UE",        largo: "Unión Europea",                       cls: "f-ue" },
    { k: "mapa", t: "MAPA",      largo: "Ministerio de Agricultura, Pesca y Alimentación", cls: "f-mapa" },
    { k: "car",  t: "CAR",       largo: "Comunidad Autónoma de La Rioja",      cls: "f-car" },
    { k: "adi",  t: "Adicional", largo: "Importe adicional",                   cls: "f-adi" }
  ]
};
