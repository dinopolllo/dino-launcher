/* Dino.intro — la presentación de cómo funciona Dino, en tarjetas.

   Cuatro tarjetas, saltables en cualquier momento. Salen solas una vez (se recuerda en
   este equipo) y se pueden volver a abrir desde Ajustes. Sin temporizadores ni nada que
   corra de fondo: si la ventana está cerrada, no existe.

   `show(alCerrar)` la abre; `seen()` dice si ya se vio. */
(function(){
  "use strict";
  var D = (window.Dino = window.Dino || {});
  var KEY = "dino.intro.v1";

  /* [antetítulo, título, texto, trazos del dibujo (24×24)] */
  var CARDS = [
    ["Bienvenido", "Tus modpacks, sin complicaciones",
     "¿Te pasaron un código? Pulsa el + de la biblioteca y escríbelo. Dino trae los mods, la configuración y Java.",
     "M12 5v14M5 12h14"],
    ["Jugar", "Un botón para todo",
     "Jugar instala lo que falte, actualiza el pack y abre Minecraft. Si una actualización trae notas, las verás antes.",
     "M8 5l11 7-11 7z"],
    ["Tus ajustes", "Te siguen de un pack a otro",
     "Controles, FOV, sensibilidad y volúmenes se comparten entre tus packs. Puedes apagarlo en Ajustes, para todos o para uno.",
     "M4 8h11M19 8h1M4 16h3M11 16h9M15 6v4M9 14v4"],
    ["Tu perfil", "Cada quien con lo suyo",
     "Memoria, ventana, sonidos y temas se guardan por cuenta: otro jugador de este equipo no pisa lo tuyo.",
     "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0"]
  ];

  var box = null, at = 0, done = null, back = null;

  function seen(){
    try { return localStorage.getItem(KEY) === "1"; } catch (e) { return true; }
  }
  function byId(id){ return document.getElementById(id); }

  function render(){
    var c = CARDS[at];
    byId("introEyebrow").textContent = c[0];
    byId("introTitle").textContent = c[1];
    byId("introBody").textContent = c[2];
    byId("introIcon").setAttribute("d", c[3]);
    Array.prototype.forEach.call(byId("introDots").children, function(d, i){
      d.classList.toggle("done", i <= at);
    });
    byId("introBack").style.visibility = at ? "visible" : "hidden";
    byId("introNext").textContent = at === CARDS.length - 1 ? "Empezar" : "Siguiente";
    byId("introSkip").style.visibility = at === CARDS.length - 1 ? "hidden" : "visible";
    var card = byId("introCard");
    card.classList.remove("on"); void card.offsetWidth; card.classList.add("on");
  }
  function go(n){
    at = Math.max(0, Math.min(CARDS.length - 1, n));
    render();
  }
  function close(){
    if (box.hidden) return;
    box.hidden = true;
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    if (back && back.focus) back.focus();
    var f = done; done = null;
    if (f) f();
  }
  function wire(){
    box = byId("intro");
    var dots = byId("introDots");
    CARDS.forEach(function(){ dots.appendChild(document.createElement("i")); });
    byId("introBack").addEventListener("click", function(){ go(at - 1); });
    byId("introNext").addEventListener("click", function(){
      if (at === CARDS.length - 1) close(); else go(at + 1);
    });
    byId("introSkip").addEventListener("click", close);
    document.addEventListener("keydown", function(e){
      if (box.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(at + 1);
      else if (e.key === "ArrowLeft") go(at - 1);
    });
  }

  D.intro = {
    seen: seen,
    show: function(onClose){
      if (!box) wire();
      done = onClose || null;
      back = document.activeElement;
      box.hidden = false;
      go(0);
      byId("introNext").focus();
    }
  };
})();
