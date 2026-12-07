/* =====================================================================================
   Portfolio · la sala 3D: catorce pantallas en círculo con las capturas de los trabajos
   Se gira arrastrando (con inercia), con las flechas o con el teclado. Cuando no se toca, gira sola, despacio y sin pararse
   Se para con el ratón encima de una pantalla. Pulsar una pantalla lleva a su trabajo en la página.
   Cada pantalla se refleja en un suelo oscuro y la niebla funde las de detrás. Solo se dibuja mientras se ve.
   ===================================================================================== */
(function () {
  "use strict";
  var lienzo = document.getElementById("sala3d"), caja = document.getElementById("salaEscena");
  if (!lienzo || !window.THREE) return;
  var quieto = window.PORTFOLIO && window.PORTFOLIO.quieto;

  var PANTALLAS = [
    { img: "biblioteca_sonrisa_4", t: "Biblioteca de La Rioja en 3D", tipo: "Público · ficha del libro", ir: "biblioteca" },
    { img: "argo_portada", t: "La Rioja en cifras", tipo: "Público · portada", ir: "argo" },
    { img: "elecciones_hemiciclo", t: "Elecciones al Parlamento", tipo: "Público · escaños", ir: "elecciones" },
    { img: "demo_centros", t: "Panel de centro · evaluación de diagnóstico", tipo: "Demo · datos simulados", ir: "centros" },
    { img: "demo_rsj_resumen", t: "Registro de Servicios Jurídicos", tipo: "Demo · datos simulados", ir: "rsj" },
    { img: "biblioteca_comicteca", t: "Biblioteca 3D · comicteca", tipo: "Público · sala", ir: "biblioteca" },
    { img: "transparencia", t: "Portal de Transparencia", tipo: "Público · indicadores", ir: "transparencia" },
    { img: "argo_territorio", t: "La Rioja en cifras · territorio", tipo: "Público · tema", ir: "argo" },
    { img: "demo_ayudas", t: "Ayudas de agricultura", tipo: "Demo · datos simulados", ir: "ayudas" },
    { img: "elecciones_simulador", t: "Simulador D’Hondt", tipo: "Público · herramienta", ir: "elecciones" },
    { img: "argo_3d", t: "La Rioja en cifras · explorador 3D", tipo: "Público · mapas en relieve", ir: "argo" },
    { img: "chatbi_respuesta", t: "ChatBI, sin IA", tipo: "Plataforma interna", ir: "plataforma" },
    { img: "biblioteca_entrada", t: "Biblioteca 3D · entrada", tipo: "Público · sala", ir: "biblioteca" },
    { img: "informes", t: "Motor de informes", tipo: "Plataforma interna", ir: "plataforma" }
  ];
  var N = PANTALLAS.length, RADIO = 9.2, ANCHO = 3.6, ALTO = ANCHO * 10 / 16, PASO = Math.PI * 2 / N;

  var render;
  try { render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true }); }
  catch (e) { caja.style.display = "none"; return; }
  render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  render.outputEncoding = THREE.sRGBEncoding;
  var maxAniso = render.capabilities.getMaxAnisotropy();

  var escena = new THREE.Scene();
  escena.fog = new THREE.Fog(0x0f2742, 13, 27);
  var camara = new THREE.PerspectiveCamera(32, 1, .1, 100);
  var aro = new THREE.Group();
  escena.add(aro);

  // Brillo del suelo bajo la pantalla de delante
  (function () {
    var c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = c.height = 512;
    var gr = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    gr.addColorStop(0, "rgba(166,224,74,0.20)"); gr.addColorStop(.5, "rgba(80,140,210,0.07)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    var brillo = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    brillo.rotation.x = -Math.PI / 2; brillo.position.set(0, -ALTO / 2 - .02, RADIO - 2);
    escena.add(brillo);
  })();

  // Degradado para que el reflejo se apague hacia abajo
  var fundido = (function () {
    var c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = 4; c.height = 256;
    var gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, "#000"); gr.addColorStop(.5, "#0a0a0a"); gr.addColorStop(1, "#4a4a4a");   // alphaMap lee el gris; el reflejo está dado la vuelta
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    return new THREE.CanvasTexture(c);
  })();

  var cargador = new THREE.TextureLoader(), pantallas = [];
  PANTALLAS.forEach(function (p, i) {
    var grupo = new THREE.Group(), ang = i * PASO;
    grupo.position.set(Math.sin(ang) * RADIO, 0, Math.cos(ang) * RADIO);
    grupo.rotation.y = ang;
    var mat = new THREE.MeshBasicMaterial({ color: 0x1c3a5a });
    var cara = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO, ALTO), mat);
    var marco = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO + .08, ALTO + .08), new THREE.MeshBasicMaterial({ color: 0x2b4e72 }));
    marco.position.z = -.01;
    var reflejo = new THREE.Mesh(new THREE.PlaneGeometry(ANCHO, ALTO), new THREE.MeshBasicMaterial({ color: 0x1c3a5a, transparent: true, alphaMap: fundido, depthWrite: false }));
    reflejo.scale.y = -1; reflejo.position.y = -ALTO - .06;
    grupo.add(marco, cara, reflejo);
    aro.add(grupo);
    cara.userData.i = i;
    pantallas.push({ grupo: grupo, cara: cara, marco: marco, mat: mat, reflejo: reflejo, elev: 0 });
    // Abierto como fichero (sin servidor), las capturas vienen incrustadas en js/capturas_sala.js
    cargador.load((window.CAPTURAS_SALA && window.CAPTURAS_SALA[p.img]) || "img/captura/" + p.img + ".jpg", function (tex) {
      tex.encoding = THREE.sRGBEncoding; tex.anisotropy = maxAniso;
      if (!render.capabilities.isWebGL2) { tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; }   // WebGL1: sin reducir la captura a potencia de 2
      mat.map = tex; mat.color.setHex(0xffffff); mat.needsUpdate = true;
      reflejo.material.map = tex; reflejo.material.color.setHex(0xffffff); reflejo.material.needsUpdate = true;
      if (activo) arrancar();
    });
  });

  // ---------------- Giro ----------------
  var giro = 0, destino = 0, vel = 0, arrastre = null, ultimoToque = -1e9, pausa = 0;   // pausa: velocidad del giro automático (rad/ms)
  function actual() { return ((Math.round(-giro / PASO) % N) + N) % N; }
  function ir(i) { destino = -i * PASO; vel = 0; ultimoToque = performance.now(); }
  document.getElementById("salaAnt").addEventListener("click", function () { ir(Math.round(-destino / PASO) - 1); arrancar(); });
  document.getElementById("salaSig").addEventListener("click", function () { ir(Math.round(-destino / PASO) + 1); arrancar(); });
  caja.tabIndex = 0;
  caja.setAttribute("role", "region");
  caja.setAttribute("aria-label", "Sala 3D: usa las flechas izquierda y derecha para girar y Intro para abrir el trabajo");
  caja.addEventListener("keydown", function (ev) {
    if (ev.key === "ArrowLeft") { ir(Math.round(-destino / PASO) - 1); ev.preventDefault(); }
    else if (ev.key === "ArrowRight") { ir(Math.round(-destino / PASO) + 1); ev.preventDefault(); }
    else if (ev.key === "Enter") abrirTrabajo(actual());
  });

  var raton = new THREE.Vector2(-9, -9), rayo = new THREE.Raycaster(), sobre = -1, movido = 0;
  caja.addEventListener("pointerdown", function (ev) {
    arrastre = { x: ev.clientX, giro: giro, t: performance.now() }; movido = 0; vel = 0;
    caja.setPointerCapture(ev.pointerId); caja.classList.add("arrastrando");
  });
  caja.addEventListener("pointermove", function (ev) {
    var r = lienzo.getBoundingClientRect();
    raton.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
    if (arrastre) {
      var dx = ev.clientX - arrastre.x, nuevo = arrastre.giro + dx * .0042;
      movido = Math.max(movido, Math.abs(dx));
      vel = (nuevo - giro) * .6 + vel * .4;
      giro = destino = nuevo; ultimoToque = performance.now();
    }
    arrancar();
  });
  function soltar(ev) {
    if (!arrastre) return;
    caja.classList.remove("arrastrando");
    var i = movido < 6 ? pantallaEn(ev) : -1;   // un clic (sin arrastrar) sobre una pantalla lleva a su trabajo
    if (i >= 0) abrirTrabajo(i);
    else destino = Math.round((giro + vel * 14) / PASO) * PASO;   // inercia y parada en la pantalla más cercana
    arrastre = null; ultimoToque = performance.now();
  }
  caja.addEventListener("pointerup", soltar);
  caja.addEventListener("pointercancel", soltar);
  caja.addEventListener("pointerleave", function () { sobre = -1; raton.set(-9, -9); caja.classList.remove("sobre-pantalla"); });

  // Pantalla bajo el puntero en este momento (-1 si no hay ninguna)
  function pantallaEn(ev) {
    var r = lienzo.getBoundingClientRect(), v = new THREE.Vector2((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
    rayo.setFromCamera(v, camara);
    var h = rayo.intersectObjects(pantallas.map(function (p) { return p.cara; }), false)[0];
    return h ? h.object.userData.i : -1;
  }
  // La gira al frente (por el camino más corto) y baja a su trabajo, que se ilumina un momento
  function abrirTrabajo(i) {
    var k = Math.round(-destino / PASO), d = ((i - k) % N + N) % N;
    ir(k + (d > N / 2 ? d - N : d));
    var el = document.getElementById(PANTALLAS[i].ir);
    if (!el) return;
    el.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
    el.classList.remove("llegada"); void el.offsetWidth; el.classList.add("llegada");
  }

  // ---------------- Pie con la pantalla de delante ----------------
  var tipo = document.getElementById("salaTipo"), titulo = document.getElementById("salaTitulo"), mostrado = -1;
  function pie(i) {
    if (i === mostrado) return;
    mostrado = i;
    tipo.textContent = PANTALLAS[i].tipo + (i === sobre ? "  ·  pulsa para ver el trabajo" : "");
    titulo.textContent = PANTALLAS[i].t;
  }

  // ---------------- Tamaño ----------------
  function colocar() {
    var w = lienzo.clientWidth, h = lienzo.clientHeight;
    render.setSize(w, h, false);
    camara.aspect = w / h;
    // En pantallas estrechas la cámara se aleja para que quepa la pantalla de delante
    var dist = camara.aspect < 1 ? 11.5 : camara.aspect < 1.6 ? 8.6 : 7.4;
    camara.position.set(0, 1.05, RADIO + dist);
    camara.lookAt(0, -.35, RADIO - 1.5);
    camara.updateProjectionMatrix();
  }
  window.addEventListener("resize", colocar);
  colocar();

  // ---------------- Animación ----------------
  var activo = false, enMarcha = false, previo = performance.now();
  function cuadro(ahora) {
    if (!activo) { enMarcha = false; return; }
    requestAnimationFrame(cuadro);
    var dt = Math.min(50, ahora - previo); previo = ahora;
    // Sin tocarla durante 3 s (y sin el ratón encima de una pantalla), gira sola de forma continua: una pantalla cada 9 s.
    // La velocidad sube y baja poco a poco, para que arranque y se detenga con suavidad.
    var libre = !quieto && !arrastre && sobre < 0 && ahora - ultimoToque > 3000;
    pausa += ((libre ? -PASO / 9000 : 0) - pausa) * Math.min(1, dt / 1500);
    destino += pausa * dt;
    if (!arrastre) giro += (destino - giro) * Math.min(1, dt / 650);
    aro.rotation.y = giro;

    // Pantalla bajo el ratón
    rayo.setFromCamera(raton, camara);
    var hit = rayo.intersectObjects(pantallas.map(function (p) { return p.cara; }), false)[0];
    var nuevo = hit && !arrastre ? hit.object.userData.i : -1;
    if (nuevo !== sobre) { sobre = nuevo; caja.classList.toggle("sobre-pantalla", sobre >= 0); }

    var frente = actual();
    pantallas.forEach(function (p, i) {
      var meta = i === sobre ? .22 : i === frente ? .1 : 0;
      p.elev += (meta - p.elev) * Math.min(1, dt / 120);
      p.cara.position.y = p.marco.position.y = p.elev;
      p.reflejo.position.y = -ALTO - .06 - p.elev;
      p.marco.material.color.setHex(i === sobre ? 0xa6e04a : i === frente ? 0x5d84ab : 0x2b4e72);
    });
    pie(sobre >= 0 ? sobre : frente);   // con el ratón encima, el pie dice adónde lleva el clic
    render.render(escena, camara);
  }
  function arrancar() {
    if (activo && !enMarcha) { enMarcha = true; previo = performance.now(); requestAnimationFrame(cuadro); }
  }
  new IntersectionObserver(function (es) {
    activo = es[0].isIntersecting && !document.hidden;
    if (activo) colocar();
    arrancar();
  }, { threshold: 0 }).observe(caja);
  document.addEventListener("visibilitychange", function () {
    var r = caja.getBoundingClientRect();
    activo = !document.hidden && r.bottom > 0 && r.top < innerHeight;
    arrancar();
  });
  pie(0);
})();
