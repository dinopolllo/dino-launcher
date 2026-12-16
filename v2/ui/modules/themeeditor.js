/* Dino.themeEditor — el creador de temas del editor de publicación.

   De lo fácil a lo fino: paletas hechas, «un solo color» y, plegado, color por color. Al
   lado, una ficha en miniatura que cambia con cada toque (las variables del tema se
   escriben solo en ella), y un aviso si el texto no se va a leer.

   `build(kit)` devuelve `{ el, read(paraProbar), write(tema), endPreview() }`. `kit` son
   los controles que ya tiene `Dino.pubextras` (campo, interruptor, archivo…). */
(function(){
  "use strict";
  var D = (window.Dino = window.Dino || {});

  var FRAMES = [["", "Sin marco"], ["glow", "Resplandor"], ["double", "Doble línea"], ["pixel", "Píxel"]];
  var SOUND_PRESETS = ["soft", "blip", "chime", "void"];
  var SOUNDS = [["click", "Clic"], ["hover", "Pasar por encima"], ["done", "Instalación lista"], ["play", "Pulsar Jugar"]];
  var COLORS = [["primary", "Principal"], ["accent", "Resalte"], ["deep", "Oscuro"], ["ink", "Fondo"],
                ["surface", "Superficies"], ["border", "Bordes"], ["text", "Texto"]];
  /* Lo que se ve cuando un color se deja en blanco. */
  var BASE = { primary: "#73bf69", accent: "#99d984", deep: "#0b4623", ink: "#03060a",
               surface: "#ffffff", border: "#ffffff", text: "#e6f1e8" };
  var PALETTES = [["Lava", "#f0603c"], ["Océano", "#3fa9f5"], ["Amatista", "#a877f5"],
                  ["Oro", "#e8b83a"], ["Cerezo", "#f27bb0"], ["Hielo", "#7fe0d8"]];
  var HEX = /^#([0-9a-f]{3}){1,2}$/i;

  function build(kit){
    var el = kit.el, ui = {};
    var trying = false;

    var root = el("div", "te");
    var on = kit.toggle("Cambiar el aspecto con este pack", "el jugador puede apagarlo en su perfil", false);
    var cols = el("div", "te-cols");
    var form = el("div", "te-form");
    var side = el("div", "te-side");
    root.appendChild(on); root.appendChild(cols);
    cols.appendChild(form); cols.appendChild(side);

    /* ---- vista previa ---- */
    var stage = el("div", "te-stage");
    var card = el("div", "te-card hero");
    var deco = el("div", "hero-deco");
    var head = el("div", "te-head");
    var title = el("div", "te-title", "Tu modpack");
    var badge = el("span", "pack-badge");
    var tagline = el("div", "pack-tagline");
    var meta = el("div", "te-meta", "Minecraft · mods");
    var play = el("span", "btn green te-play", "Jugar");
    head.appendChild(title); head.appendChild(badge);
    [deco, head, tagline, meta, play].forEach(function(n){ card.appendChild(n); });
    stage.appendChild(card);
    var warn = el("div", "te-warn");
    var tryBtn = kit.btn("Probar en todo el launcher", "btn", function(){ trying ? endPreview() : startPreview(); });
    side.appendChild(stage); side.appendChild(warn); side.appendChild(tryBtn);

    function colors(){
      var out = {};
      COLORS.forEach(function(c){
        var v = ui["col_" + c[0]].value.trim();
        if (HEX.test(v)) out[c[0]] = v;
      });
      return out;
    }

    function paint(){
      var own = colors(), all = {};
      COLORS.forEach(function(c){
        all[c[0]] = own[c[0]] || BASE[c[0]];
        if (own[c[0]]) ui["pick_" + c[0]].value = long(own[c[0]]);
        else ui["pick_" + c[0]].value = BASE[c[0]];
      });
      var vars = D.theme.variables(all);
      Object.keys(vars).forEach(function(n){ stage.style.setProperty(n, vars[n]); });
      badge.textContent = ui.badge.value.trim(); badge.hidden = !badge.textContent;
      tagline.textContent = ui.tagline.value.trim(); tagline.hidden = !tagline.textContent;
      if (ui.frame) card.setAttribute("data-frame", ui.frame); else card.removeAttribute("data-frame");
      var banner = kit.mediaValue(ui.banner);
      deco.style.backgroundImage = /^(https:\/\/|data:image\/)[^"\\\s]+$/.test(banner || "") ? 'url("' + banner + '")' : "";
      var ratio = D.theme.contrast(D.theme.parse(all.text), D.theme.parse(all.ink));
      warn.hidden = ratio >= 4.5;
      warn.textContent = "El texto no se lee sobre ese fondo: se publicará con el texto de Dino.";
    }
    function long(h){ return h.length === 4 ? "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h.toLowerCase(); }

    /* Cualquier cambio repinta la miniatura y, si se está probando, el launcher. */
    function changed(){
      paint();
      if (trying) applyPreview();
      kit.onChange();
    }
    /* Tocar un color es querer el tema: no hace falta acordarse del interruptor. */
    function colored(){ kit.setOn(on, true); changed(); }
    function setColors(c){
      COLORS.forEach(function(k){ ui["col_" + k[0]].value = c[k[0]] || ""; });
    }

    /* ---- paletas y «un solo color» ---- */
    form.appendChild(el("div", "pub-sub", "Elige una paleta"));
    var chips = el("div", "te-chips");
    var dino = kit.btn("Dino", "te-chip", function(){ setColors({}); colored(); });
    dino.style.setProperty("--chip", BASE.primary);
    chips.appendChild(dino);
    PALETTES.forEach(function(p){
      var b = kit.btn(p[0], "te-chip", function(){ setColors(D.theme.palette(p[1])); colored(); });
      b.style.setProperty("--chip", p[1]);
      chips.appendChild(b);
    });
    var own = el("label", "te-chip te-own", "Mi color");
    var ownPick = el("input"); ownPick.type = "color"; ownPick.value = "#e8453c";
    ownPick.addEventListener("input", function(){ setColors(D.theme.palette(ownPick.value)); colored(); });
    own.appendChild(ownPick);
    chips.appendChild(own);
    form.appendChild(chips);

    function fold(label){
      var d = el("details", "te-fold");
      d.appendChild(el("summary", null, label));
      form.appendChild(d);
      return d;
    }

    /* ---- color por color ---- */
    var fine = fold("Ajustar cada color (en blanco: el de Dino)");
    COLORS.forEach(function(c){
      var row = el("div", "pub-color");
      var t = kit.text("#rrggbb", 7);
      var p = el("input", "pub-swatch"); p.type = "color"; p.setAttribute("aria-label", c[1]);
      p.addEventListener("input", function(){ t.value = p.value; colored(); });
      t.addEventListener("input", function(){ if (HEX.test(t.value.trim())) colored(); else paint(); });
      row.appendChild(el("span", "pub-color-k", c[1])); row.appendChild(t); row.appendChild(p);
      ui["col_" + c[0]] = t; ui["pick_" + c[0]] = p;
      fine.appendChild(row);
    });

    /* ---- adornos ---- */
    form.appendChild(el("div", "pub-sub", "Adornos"));
    ui.badge = kit.text("Servidor oficial", 28);
    ui.tagline = kit.text("Una frase bajo el nombre", 90);
    ui.badge.addEventListener("input", colored);
    ui.tagline.addEventListener("input", colored);
    ui.banner = kit.media("Imagen de cabecera", "image/png,image/jpeg,image/webp", kit.maxImg, "https://… o archivo");
    ui.banner.addEventListener("input", changed);
    ui.banner.addEventListener("change", function(){ setTimeout(changed, 200); });   /* el archivo se lee aparte */
    var frames = el("div", "te-chips");
    ui.frame = "";
    var frameBtns = FRAMES.map(function(f){
      var b = kit.btn(f[1], "te-chip te-plain", function(){ setFrame(f[0]); colored(); });
      frames.appendChild(b);
      return [f[0], b];
    });
    function setFrame(v){
      ui.frame = v;
      frameBtns.forEach(function(x){ x[1].setAttribute("aria-pressed", x[0] === v ? "true" : "false"); });
    }
    form.appendChild(kit.field("Etiqueta", ui.badge));
    form.appendChild(kit.field("Frase", ui.tagline));
    form.appendChild(kit.field("Marco de la ficha", frames));
    form.appendChild(ui.banner);

    /* ---- sonidos ---- */
    var snd = fold("Sonidos (por omisión no suena nada)");
    SOUNDS.forEach(function(s){
      var row = el("div", "pub-snd");
      var sel = el("select");
      function option(v, label){ var o = el("option", null, label); o.value = v; sel.appendChild(o); }
      option("", "Silencio");
      SOUND_PRESETS.forEach(function(p){ option(p, "De fábrica: " + p); });
      option("_custom", "Mi archivo o enlace");
      var m = kit.media("Archivo", "audio/ogg,audio/mpeg,audio/wav", kit.maxSnd, "https://… o archivo");
      m.hidden = true;
      sel.addEventListener("change", function(){ m.hidden = sel.value !== "_custom"; colored(); });
      var test = kit.btn("Probar", "link-min", function(){
        var v = sel.value === "_custom" ? kit.mediaValue(m) : sel.value;
        if (v && D.sfx) D.sfx.preview(v.indexOf("data:") === 0 ? "" : v, 0.8);
      });
      var top = el("div", "pub-snd-top");
      top.appendChild(el("span", "pub-color-k", s[1])); top.appendChild(sel); top.appendChild(test);
      row.appendChild(top); row.appendChild(m);
      ui["snd_" + s[0]] = { sel: sel, media: m };
      snd.appendChild(row);
    });
    ui.vol = el("input"); ui.vol.type = "range"; ui.vol.min = "0"; ui.vol.max = "100"; ui.vol.value = "80";
    ui.vol.addEventListener("input", function(){ kit.onChange(); });
    snd.appendChild(kit.field("Volumen del pack", ui.vol, "el jugador tiene su propio volumen por encima"));

    /* ---- leer y escribir ---- */
    function read(forPreview){
      if (!forPreview && !kit.isOn(on)) return null;
      var t = { enabled: true, colors: colors(), sounds: {}, decor: {} };
      SOUNDS.forEach(function(s){
        var r = ui["snd_" + s[0]];
        var v = r.sel.value === "_custom" ? kit.mediaValue(r.media) : r.sel.value;
        /* Para probar en vivo, un sonido del equipo (`data:`) no se puede usar todavía. */
        if (v && !(forPreview && v.indexOf("data:") === 0)) t.sounds[s[0]] = v;
      });
      if (Object.keys(t.sounds).length) t.sounds.volume = Number(ui.vol.value) / 100;
      var b = kit.mediaValue(ui.banner);
      if (b) t.decor.banner = b;
      if (ui.badge.value.trim()) t.decor.badge = ui.badge.value.trim();
      if (ui.tagline.value.trim()) t.decor.tagline = ui.tagline.value.trim();
      if (ui.frame) t.decor.frame = ui.frame;
      var any = [t.colors, t.sounds, t.decor].some(function(o){ return Object.keys(o).length; });
      return any || forPreview ? t : null;
    }
    function write(t){
      t = t || {};
      var s = t.sounds || {}, d = t.decor || {};
      kit.setOn(on, !!t.enabled);
      setColors(t.colors || {});
      SOUNDS.forEach(function(k){
        var r = ui["snd_" + k[0]], v = s[k[0]] || "";
        var preset = SOUND_PRESETS.indexOf(v) >= 0;
        r.sel.value = !v ? "" : preset ? v : "_custom";
        kit.mediaSet(r.media, preset ? "" : v);
        r.media.hidden = r.sel.value !== "_custom";
      });
      ui.vol.value = String(Math.round((typeof s.volume === "number" ? s.volume : 0.8) * 100));
      kit.mediaSet(ui.banner, d.banner);
      ui.badge.value = d.badge || "";
      ui.tagline.value = d.tagline || "";
      setFrame(d.frame && d.frame !== "none" ? d.frame : "");
      paint();
    }

    /* ---- probar en el launcher ---- */
    function applyPreview(){ D.theme.apply(read(true), "preview"); }
    function startPreview(){
      trying = true;
      tryBtn.textContent = "Volver al tema normal";
      applyPreview();
    }
    function endPreview(){
      trying = false;
      tryBtn.textContent = "Probar en todo el launcher";
      D.theme.clear();
      kit.onEndPreview();
    }

    /* El interruptor del kit avisa por `onChange`; la miniatura no depende de él. */
    setFrame("");
    return { el: root, read: read, write: write, endPreview: endPreview };
  }

  D.themeEditor = { build: build };
})();
