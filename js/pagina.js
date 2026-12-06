/* =====================================================================================
   Portfolio · comportamiento de la página (sin librerías)
   - Barra de navegación que se vuelve sólida y cambia a “papel” sobre la sección clara.
   - Aparición suave de los bloques al desplazarse y cifras que cuentan hasta su valor.
   - Capturas con inclinación 3D al pasar el ratón y visor ampliado con anterior / siguiente.
   - El vídeo de la biblioteca se reproduce solo mientras se ve.
   ===================================================================================== */
(function () {
  "use strict";
  // Muchos equipos de empresa tienen desactivadas las animaciones de Windows y el navegador lo traduce en
  // "prefers-reduced-motion". Aquí todo el movimiento es lento y sin destellos, así que no se quita:
  // si se quitara, el carrusel y el mapa saltarían de golpe, que es justo lo que molesta.
  var quieto = false;
  window.PORTFOLIO = { quieto: quieto };

  // ---------------- Navegación ----------------
  var nav = document.getElementById("nav"), papel = document.getElementById("trabajos");
  function alDesplazar() {
    var y = window.scrollY, r = papel.getBoundingClientRect();
    nav.classList.toggle("solida", y > 40);
    nav.classList.toggle("en-papel", r.top < 64 && r.bottom > 64);
  }
  window.addEventListener("scroll", alDesplazar, { passive: true });
  alDesplazar();

  // ---------------- Aparición y cifras ----------------
  function contar(el) {
    var fin = +el.getAttribute("data-cuenta"), antes = el.getAttribute("data-antes") || "", t0 = null, dur = 1600;   // data-antes: "+" para cifras que crecen (más de…)
    if (quieto) return;
    function paso(t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dur), v = Math.round(fin * (1 - Math.pow(1 - p, 4)));
      el.textContent = antes + v.toLocaleString("es-ES");
      if (p < 1) requestAnimationFrame(paso);
    }
    el.textContent = antes + "0";
    requestAnimationFrame(paso);
  }
  var obs = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add("visto");
      var c = e.target.querySelector("[data-cuenta]");
      if (c) contar(c);
      obs.unobserve(e.target);
    });
  }, { threshold: .14, rootMargin: "0px 0px -6% 0px" });
  document.querySelectorAll(".revelar").forEach(function (el) { obs.observe(el); });

  // ---------------- Inclinación 3D de las capturas ----------------
  if (!quieto && window.matchMedia("(hover: hover)").matches) {
    document.querySelectorAll(".escaparate .marco").forEach(function (m) {
      m.addEventListener("mousemove", function (ev) {
        var r = m.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5;
        m.style.transform = "rotateY(" + (x * 7).toFixed(2) + "deg) rotateX(" + (-y * 5).toFixed(2) + "deg) translateZ(10px)";
      });
      m.addEventListener("mouseleave", function () { m.style.transform = ""; });
    });
  }

  // ---------------- Visor de capturas ----------------
  var visor = document.getElementById("visor"), vImg = visor.querySelector("img"), vPie = visor.querySelector(".visor-pie");
  var lista = [], pos = 0, anterior = null;
  function elementosDe(grupo) {
    return Array.prototype.slice.call(document.querySelectorAll('[data-galeria="' + grupo + '"][data-src], [data-galeria="' + grupo + '"] [data-src]'));
  }
  function mostrar(i) {
    pos = (i + lista.length) % lista.length;
    var el = lista[pos];
    vImg.src = el.getAttribute("data-src");
    vImg.alt = el.getAttribute("data-pie") || "";
    vPie.textContent = (el.getAttribute("data-pie") || "") + (lista.length > 1 ? "   ·   " + (pos + 1) + " / " + lista.length : "");
    visor.querySelector(".visor-ant").hidden = visor.querySelector(".visor-sig").hidden = lista.length < 2;
  }
  function abrir(el) {
    var g = el.closest("[data-galeria]") || el;
    lista = elementosDe(g.getAttribute("data-galeria"));
    anterior = document.activeElement;
    visor.hidden = false;
    requestAnimationFrame(function () { visor.classList.add("abierto"); });
    mostrar(Math.max(0, lista.indexOf(el)));
    visor.querySelector(".visor-cerrar").focus();
    document.body.style.overflow = "hidden";
  }
  function cerrar() {
    visor.classList.remove("abierto");
    document.body.style.overflow = "";
    setTimeout(function () { visor.hidden = true; }, 300);
    if (anterior) anterior.focus({ preventScroll: true });
  }
  document.addEventListener("click", function (ev) {
    var el = ev.target.closest("[data-src]");
    if (el && !ev.target.closest("video") && !visor.contains(el)) { ev.preventDefault(); abrir(el); }
  });
  visor.querySelector(".visor-cerrar").addEventListener("click", cerrar);
  visor.querySelector(".visor-ant").addEventListener("click", function () { mostrar(pos - 1); });
  visor.querySelector(".visor-sig").addEventListener("click", function () { mostrar(pos + 1); });
  visor.addEventListener("click", function (ev) { if (ev.target === visor) cerrar(); });
  document.addEventListener("keydown", function (ev) {
    if (visor.hidden) return;
    if (ev.key === "Escape") cerrar();
    else if (ev.key === "ArrowLeft") mostrar(pos - 1);
    else if (ev.key === "ArrowRight") mostrar(pos + 1);
  });

  // ---------------- Vídeo: solo mientras se ve ----------------
  var video = document.querySelector(".marco-video video");
  if (video && !quieto) {
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { video.preload = "auto"; var p = video.play(); if (p && p.catch) p.catch(function () {}); }
        else video.pause();
      });
    }, { threshold: .45 }).observe(video);
  }
})();
