/* =====================================================================================
   Portfolio · portada: los 174 municipios de La Rioja en 3D
   Cada municipio es un prisma con la forma oficial de IDERioja y la altura de su población (INE), leídos de
   datos/rioja.json (lo genera _fuentes/construir_mapa.py). Los prismas suben de oeste a este al cargar,
   la cámara deriva despacio y sigue un poco al ratón; al pasar por encima se ve el nombre y los habitantes.
   Solo se dibuja mientras la portada está a la vista.
   ===================================================================================== */
(function () {
  "use strict";
  var lienzo = document.getElementById("mapa3d"), portada = document.getElementById("inicio"), globo = document.getElementById("mapaGlobo");
  if (!lienzo || !window.THREE) return;
  var quieto = window.PORTFOLIO && window.PORTFOLIO.quieto;

  var render;
  try { render = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: "high-performance" }); }
  catch (e) { return; }   // sin WebGL: queda el fondo degradado
  render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  render.outputEncoding = THREE.sRGBEncoding;

  var escena = new THREE.Scene();
  escena.fog = new THREE.Fog(0x0f2742, 150, 330);
  var camara = new THREE.PerspectiveCamera(34, 1, 1, 1000);

  // Luces: cielo frío, suelo cálido y un sol bajo del suroeste que marca los volúmenes
  escena.add(new THREE.HemisphereLight(0xcfe6ff, 0x1d3550, 0.5));
  var sol = new THREE.DirectionalLight(0xfff1d6, 0.95);
  sol.position.set(-80, 120, 60);
  escena.add(sol);
  var contraluz = new THREE.DirectionalLight(0x7fd0ff, 0.35);
  contraluz.position.set(90, 40, -80);
  escena.add(contraluz);

  var mapa = new THREE.Group();
  mapa.rotation.x = -Math.PI / 2;   // el mapa se dibuja en x/y y se tumba: z pasa a ser la altura
  escena.add(mapa);

  // Suelo: una retícula de puntos que se desvanece hacia los bordes
  (function () {
    var c = document.createElement("canvas"), s = 1024, g = c.getContext("2d");
    c.width = c.height = s;
    var grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grad.addColorStop(0, "rgba(120,170,220,0.16)"); grad.addColorStop(1, "rgba(120,170,220,0)");
    g.fillStyle = grad; g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = "#fff";
    for (var x = 8; x < s; x += 16) for (var y = 8; y < s; y += 16) { g.beginPath(); g.arc(x, y, 1.3, 0, Math.PI * 2); g.fill(); }
    var tex = new THREE.CanvasTexture(c);
    var suelo = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    suelo.rotation.x = -Math.PI / 2;
    suelo.position.y = -0.05;
    escena.add(suelo);
  })();

  var prismas = [], objetivo = new THREE.Vector3(), logrono = null, t0 = performance.now();
  var etiqueta = document.createElement("div");
  etiqueta.className = "etiqueta-3d";
  etiqueta.textContent = "Logroño";
  portada.appendChild(etiqueta);

  var COLOR_BAJO = new THREE.Color(0x1e4a78), COLOR_ALTO = new THREE.Color(0xa6e04a), LADO = new THREE.Color(0x112f50);

  // datos/rioja.js deja el mapa en window.RIOJA_MAPA (así funciona también abriendo el fichero sin servidor)
  Promise.resolve(window.RIOJA_MAPA).then(function (d) {
    if (!d) return;
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, maxP = 1;
    d.m.forEach(function (m) {
      maxP = Math.max(maxP, m.p);
      m.a.forEach(function (a) { for (var i = 0; i < a.length; i += 2) { minX = Math.min(minX, a[i]); maxX = Math.max(maxX, a[i]); minY = Math.min(minY, a[i + 1]); maxY = Math.max(maxY, a[i + 1]); } });
    });
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, raizMax = Math.sqrt(maxP);
    d.m.forEach(function (m) {
      var alto = 0.5 + Math.sqrt(m.p) * 0.052, t = Math.pow(Math.sqrt(m.p) / raizMax, 0.8);
      var tapa = new THREE.MeshStandardMaterial({ color: COLOR_BAJO.clone().lerp(COLOR_ALTO, t), roughness: .55, metalness: .05, emissive: 0x000000 });
      var lado = new THREE.MeshStandardMaterial({ color: LADO.clone().lerp(COLOR_BAJO, t * .8), roughness: .8, metalness: 0 });
      m.a.forEach(function (a) {
        var forma = new THREE.Shape();
        for (var i = 0; i < a.length; i += 2) {
          var x = a[i] - cx, y = a[i + 1] - cy;
          if (i === 0) forma.moveTo(x, y); else forma.lineTo(x, y);
        }
        var geo = new THREE.ExtrudeGeometry(forma, { depth: alto, bevelEnabled: false });
        var malla = new THREE.Mesh(geo, [tapa, lado]);
        var bordes = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: 0xa6e04a, transparent: true, opacity: .16 }));
        malla.add(bordes);
        malla.scale.z = quieto ? 1 : 0.001;
        // Suben de oeste a este, con un poco de azar para que no parezca una ola mecánica
        malla.userData = { m: m, tapa: tapa, retraso: (a[0] - minX) / (maxX - minX) * 1500 + Math.random() * 450, alto: alto };
        mapa.add(malla);
        prismas.push(malla);
        if (m.c === "26089" && (!logrono || alto > logrono.userData.alto)) logrono = malla;
      });
    });
    colocar();
    arrancar();
  }).catch(function () { /* sin datos: queda el degradado */ });

  // ---------------- Cámara y tamaño ----------------
  var ancho = 1, alto = 1, desplazado = 0;
  function colocar() {
    ancho = lienzo.clientWidth; alto = lienzo.clientHeight;
    render.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    // En pantallas anchas el mapa se aparta a la derecha para dejar sitio al texto
    desplazado = camara.aspect > 1.2 ? Math.min(74, (camara.aspect - 0.9) * 84) : 0;
    objetivo.set(-desplazado, 4, camara.aspect < 1 ? 26 : 8);
  }
  window.addEventListener("resize", colocar);

  // ---------------- Ratón: paralaje y municipio bajo el puntero ----------------
  var raton = new THREE.Vector2(-9, -9), paralaje = { x: 0, y: 0 }, rayo = new THREE.Raycaster(), marcado = null, hayRaton = false;
  portada.addEventListener("pointermove", function (ev) {
    if (ev.pointerType !== "mouse") return;
    var r = lienzo.getBoundingClientRect();
    raton.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
    paralaje.x = raton.x; paralaje.y = raton.y;
    globo.style.left = (ev.clientX - r.left) + "px";
    globo.style.top = (ev.clientY - r.top) + "px";
    hayRaton = true;
  });
  portada.addEventListener("pointerleave", function () { hayRaton = false; raton.set(-9, -9); marcar(null); });
  function marcar(malla) {
    if (malla === marcado) return;
    if (marcado) marcado.userData.tapa.emissive.setHex(0x000000);
    marcado = malla;
    if (malla) {
      malla.userData.tapa.emissive.setHex(0x3c6a10);
      var m = malla.userData.m;
      globo.innerHTML = "<b>" + m.n + "</b><span>" + m.p.toLocaleString("es-ES") + "</span> habitantes";
      globo.classList.add("ver");
    } else globo.classList.remove("ver");
  }

  // ---------------- Animación ----------------
  var activo = false, enMarcha = false, ultimo = 0;
  function suave(x) { return x >= 1 ? 1 : 1 - Math.pow(1 - x, 3) * (1 + 2.2 * x * (1 - x)); }
  function cuadro(ahora) {
    if (!activo) { enMarcha = false; return; }
    requestAnimationFrame(cuadro);
    var t = ahora - t0;
    prismas.forEach(function (p) {
      if (p.scale.z < 1) p.scale.z = Math.max(0.001, suave(Math.max(0, (t - p.userData.retraso) / 1300)));
    });
    // Deriva lenta de la cámara alrededor del mapa, más el paralaje del ratón
    var giro = quieto ? 0.35 : 0.35 + Math.sin(t / 9000) * 0.18 + paralaje.x * 0.08;
    var radio = camara.aspect < 1 ? 250 : 212, altura = 118 + (quieto ? 0 : paralaje.y * 10);
    camara.position.set(objetivo.x + Math.sin(giro) * radio, altura, Math.cos(giro) * radio);
    camara.lookAt(objetivo);
    if (hayRaton && ahora - ultimo > 40) {
      ultimo = ahora;
      rayo.setFromCamera(raton, camara);
      var i = rayo.intersectObjects(prismas, false)[0];
      marcar(i ? i.object : null);
    }
    // Etiqueta de Logroño sobre su prisma
    if (logrono && logrono.scale.z > .95) {
      var v = new THREE.Vector3(), caja = new THREE.Box3().setFromObject(logrono);
      caja.getCenter(v); v.y = caja.max.y;
      v.project(camara);
      etiqueta.style.left = ((v.x + 1) / 2 * ancho) + "px";
      etiqueta.style.top = ((1 - v.y) / 2 * alto - 30) + "px";
      etiqueta.classList.toggle("ver", v.z < 1 && !marcado);
    }
    render.render(escena, camara);
  }
  function arrancar() {
    if (activo && !enMarcha) { enMarcha = true; requestAnimationFrame(cuadro); }
  }
  new IntersectionObserver(function (es) {
    activo = es[0].isIntersecting && !document.hidden;
    arrancar();
  }, { threshold: 0 }).observe(portada);
  document.addEventListener("visibilitychange", function () {
    activo = !document.hidden && portada.getBoundingClientRect().bottom > 0;
    arrancar();
  });
})();
