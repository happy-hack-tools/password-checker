/* Amith Sandesh shared design layer — main / blog / tools.
   Adds: living network background (drifting/pulsing nodes, links, travelling
   packets, cursor repel + constellation, twin sine wires threading the
   viewport with packet pulses and a scroll-progress lead orb, scroll-velocity
   energy), section dock glow, Ctrl+K command palette, lab status strip,
   shared footer, back-to-top, reading progress, scroll reveals, tools
   search + favourites. ?motion=1 forces motion, ?debug=1 shows an fps chip.
   Reduced-motion safe (still frame), hidden-tab pause, DPR clamped to 1.5,
   fewer nodes on mobile. No dependencies. */
(function () {
  "use strict";
  var params = new URLSearchParams(location.search);
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches &&
    params.get("motion") !== "1";
  var MAIN = "https://itsmeeamith.tech", BLOG = "https://blog.itsmeeamith.tech",
      TOOLS = "https://tools.itsmeeamith.tech";
  /* shared state: scroll handler feeds energy/scroll, canvas feeds fps/nodes */
  var state = { fps: 0, nodes: 0, scroll: 0, energy: 0, lastY: scrollY || 0 };

  /* page-transition fade-in */
  var fade = document.createElement("div"); fade.id = "am-fade";
  document.body.appendChild(fade);
  requestAnimationFrame(function () { fade.style.opacity = "0"; });
  setTimeout(function () { fade.remove(); }, 600);

  /* living network background (lightweight canvas, z-index 0 via CSS;
     content wrappers are transparent + z-index 1 so this shows through) */
  if (!document.getElementById("scene")) { /* main/neon already has 3D */
    var cv = document.createElement("canvas"); cv.id = "am-bg";
    cv.setAttribute("aria-hidden", "true"); document.body.prepend(cv);
    var ctx = cv.getContext("2d"), W = 0, H = 0, nodes = [], packets = [],
        mouse = { x: -9999, y: -9999 }, linkDist = 140, rafId = 0,
        lastT = 0, stillQueued = false;
    var CYAN = "34,211,238", GREEN = "52,245,165";
    /* twin wires: cyan threads the left side, green the right, opposite phase */
    var wires = [
      { base: .16, phase: 0, speed: .55, rgb: CYAN, off: 0 },
      { base: .84, phase: Math.PI, speed: -.45, rgb: GREEN, off: .37 }
    ];
    function wireX(wire, y, t) {
      var amp = Math.min(72, W * .07);
      return wire.base * W + Math.sin(y * .008 + wire.phase + t * wire.speed) * amp;
    }
    function size() {
      var dpr = Math.min(1.5, devicePixelRatio || 1);
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + "px"; cv.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var mobile = W < 640 || matchMedia("(pointer: coarse)").matches;
      linkDist = mobile ? 108 : 142;
      var n = mobile ? Math.min(42, Math.floor(W * H / 26000))
                     : Math.min(110, Math.floor(W * H / 16000));
      n = Math.max(18, n);
      nodes = Array.from({ length: n }, function () {
        return { x: Math.random() * W, y: Math.random() * H,
          vx: (Math.random() - .5) * .55, vy: (Math.random() - .5) * .55,
          r: 1.5 + Math.random() * 2.3, g: Math.random() < .4,
          ph: Math.random() * Math.PI * 2 };
      });
      packets = []; state.nodes = n;
    }
    function drawWires(t) {
      var boost = 1 + state.energy * 1.6;
      wires.forEach(function (wire) {
        [[5, .05], [1.6, .34]].forEach(function (pass) {
          ctx.beginPath();
          for (var y = -24; y <= H + 24; y += 16) {
            var x = wireX(wire, y, t);
            if (y === -24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = "rgba(" + wire.rgb + "," +
            Math.min(.85, pass[1] * boost) + ")";
          ctx.lineWidth = pass[0] * (pass[0] > 2 ? boost : 1);
          ctx.stroke();
        });
        /* packet pulses travelling down the wire */
        for (var k = 0; k < 5; k++) {
          var s = (t * .045 * boost + k / 5 + wire.off) % 1;
          var y = s * H, x = wireX(wire, y, t);
          var tailY = y - 26, tailX = wireX(wire, tailY, t);
          var grad = ctx.createLinearGradient(tailX, tailY, x, y);
          grad.addColorStop(0, "rgba(" + wire.rgb + ",0)");
          grad.addColorStop(1, "rgba(" + wire.rgb + ",.9)");
          ctx.beginPath(); ctx.moveTo(tailX, tailY); ctx.lineTo(x, y);
          ctx.strokeStyle = grad; ctx.lineWidth = 2.4; ctx.stroke();
          ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7);
          ctx.fillStyle = "rgba(" + wire.rgb + ",.95)"; ctx.fill();
        }
      });
      /* scroll-progress lead orb travelling down the cyan wire, with trail */
      var lead = wires[0];
      for (var i = 6; i >= 0; i--) {
        var p = Math.max(0, state.scroll - i * .012);
        var oy = 24 + p * Math.max(0, H - 48), ox = wireX(lead, oy, t);
        var r = i === 0 ? 6 + state.energy * 3 : 3.4 - i * .4;
        if (i === 0) {
          var halo = ctx.createRadialGradient(ox, oy, 0, ox, oy, 34);
          halo.addColorStop(0, "rgba(" + CYAN + ",.55)");
          halo.addColorStop(1, "rgba(" + CYAN + ",0)");
          ctx.beginPath(); ctx.arc(ox, oy, 34, 0, 7);
          ctx.fillStyle = halo; ctx.fill();
        }
        ctx.beginPath(); ctx.arc(ox, oy, Math.max(.8, r), 0, 7);
        ctx.fillStyle = i === 0 ? "rgba(240,253,255,.98)"
          : "rgba(" + CYAN + "," + (.55 - i * .07) + ")";
        ctx.fill();
      }
    }
    function drawFrame(t, dt) {
      ctx.clearRect(0, 0, W, H);
      drawWires(t);
      var speed = 1 + state.energy * 2.2, links = [], i, j, a, b, dx, dy, d2;
      for (i = 0; i < nodes.length; i++) {
        a = nodes[i];
        if (!reduced) {
          a.x += a.vx * speed; a.y += a.vy * speed;
          dx = a.x - mouse.x; dy = a.y - mouse.y; d2 = dx * dx + dy * dy;
          if (d2 < 19600 && d2 > 1) { /* cursor repel, falloff */
            var f = (1 - Math.sqrt(d2) / 140) * 2.4;
            a.x += (dx / Math.sqrt(d2)) * f; a.y += (dy / Math.sqrt(d2)) * f;
          }
          if (a.x < 0 || a.x > W) a.vx *= -1;
          if (a.y < 0 || a.y > H) a.vy *= -1;
          a.x = Math.max(0, Math.min(W, a.x));
          a.y = Math.max(0, Math.min(H, a.y));
        }
      }
      var maxD2 = linkDist * linkDist;
      for (i = 0; i < nodes.length; i++) for (j = i + 1; j < nodes.length; j++) {
        a = nodes[i]; b = nodes[j];
        dx = a.x - b.x; dy = a.y - b.y; d2 = dx * dx + dy * dy;
        if (d2 < maxD2) {
          links.push([a, b]);
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = "rgba(" + CYAN + "," +
            ((0.30 + state.energy * .25) * (1 - d2 / maxD2)) + ")";
          ctx.lineWidth = 1; ctx.stroke();
        }
      }
      /* cursor constellation */
      if (mouse.x > -999) {
        ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 26, 0, 7);
        ctx.strokeStyle = "rgba(" + GREEN + ",.35)"; ctx.lineWidth = 1; ctx.stroke();
        nodes.forEach(function (p) {
          var ddx = p.x - mouse.x, ddy = p.y - mouse.y, dd = ddx * ddx + ddy * ddy;
          if (dd < 28900) {
            ctx.beginPath(); ctx.moveTo(mouse.x, mouse.y); ctx.lineTo(p.x, p.y);
            ctx.strokeStyle = "rgba(" + GREEN + "," + (.5 * (1 - dd / 28900)) + ")";
            ctx.stroke();
          }
        });
      }
      /* packets travelling along node links */
      if (!reduced && links.length && packets.length < 26 && Math.random() < .35) {
        var L = links[Math.floor(Math.random() * links.length)];
        packets.push({ a: L[0], b: L[1], t: 0, v: .008 + Math.random() * .014 });
      }
      packets = packets.filter(function (pk) {
        pk.t += pk.v * speed;
        var px = pk.a.x + (pk.b.x - pk.a.x) * pk.t,
            py = pk.a.y + (pk.b.y - pk.a.y) * pk.t;
        var q = Math.max(0, pk.t - .14),
            qx = pk.a.x + (pk.b.x - pk.a.x) * q,
            qy = pk.a.y + (pk.b.y - pk.a.y) * q;
        var rgb = pk.a.g ? GREEN : CYAN;
        var grad = ctx.createLinearGradient(qx, qy, px, py);
        grad.addColorStop(0, "rgba(" + rgb + ",0)");
        grad.addColorStop(1, "rgba(" + rgb + ",.95)");
        ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(px, py);
        ctx.strokeStyle = grad; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py, 2.2, 0, 7);
        ctx.fillStyle = "rgba(" + rgb + ",.95)"; ctx.fill();
        return pk.t < 1;
      });
      /* pulsing nodes with halo */
      nodes.forEach(function (p) {
        var pulse = reduced ? 1 : 1 + Math.sin(t * 2 + p.ph) * .35;
        var rgb = p.g ? GREEN : CYAN;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * pulse * 2.6, 0, 7);
        ctx.fillStyle = "rgba(" + rgb + ",.10)"; ctx.fill();
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * pulse, 0, 7);
        ctx.fillStyle = "rgba(" + rgb + ",.85)"; ctx.fill();
      });
      state.energy *= Math.pow(.92, Math.max(1, dt / 16.7));
      if (state.energy < .001) state.energy = 0;
    }
    function loop(now) {
      rafId = requestAnimationFrame(loop);
      var dt = lastT ? Math.min(100, now - lastT) : 16.7;
      lastT = now;
      if (dt > 0) state.fps = state.fps ? state.fps * .9 + (1000 / dt) * .1 : 1000 / dt;
      drawFrame(now / 1000, dt);
    }
    function drawStill() { /* reduced motion: one still frame, orb tracks scroll */
      if (stillQueued) return;
      stillQueued = true;
      requestAnimationFrame(function () {
        stillQueued = false; drawFrame(0, 16.7);
      });
    }
    size();
    var resizeTimer = 0;
    addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        size(); if (reduced) drawStill();
      }, 150);
    });
    addEventListener("pointermove", function (e) {
      mouse.x = e.clientX; mouse.y = e.clientY;
    }, { passive: true });
    addEventListener("pointerleave", function () { mouse.x = mouse.y = -9999; });
    document.addEventListener("mouseleave", function () { mouse.x = mouse.y = -9999; });
    if (reduced) {
      drawStill();
      addEventListener("scroll", drawStill, { passive: true });
    } else {
      rafId = requestAnimationFrame(loop);
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) { cancelAnimationFrame(rafId); rafId = 0; }
        else if (!rafId) { lastT = 0; rafId = requestAnimationFrame(loop); }
      });
    }
  }

  /* ?debug=1 chip: fps, nodes, reduced-motion, scroll % */
  if (params.get("debug") === "1") {
    var chip = document.createElement("div"); chip.id = "am-debug";
    chip.setAttribute("aria-hidden", "true");
    document.body.appendChild(chip);
    var paintChip = function () {
      chip.textContent = "fps " + Math.round(state.fps) +
        " · nodes " + state.nodes +
        " · reduced " + (reduced ? "yes" : "no") +
        " · scroll " + Math.round(state.scroll * 100) + "%";
    };
    paintChip(); setInterval(paintChip, 250);
  }

  /* cross-subdomain nav links into existing nav */
  var nav = document.querySelector("header nav");
  if (nav && !nav.querySelector("[data-am-nav]")) {
    [["Home", MAIN], ["Blog", BLOG], ["Tools", TOOLS]].forEach(function (l) {
      if (location.origin === l[1]) return;
      if ([...nav.querySelectorAll("a")].some(function (x) { return x.textContent.trim() === l[0]; })) return;
      var a = document.createElement("a");
      a.href = l[1]; a.textContent = l[0]; a.dataset.amNav = "1";
      nav.appendChild(a);
    });
  }

  /* lab status strip + shared footer */
  if (!document.getElementById("am-lab")) {
    var lab = document.createElement("div"); lab.id = "am-lab";
    lab.innerHTML = "<b>● lab status</b> [simulated] wazuh-core · kali-linux · honeypot · " +
      "workstation · happy-hack-tools — 5 nodes reporting. " +
      "<a href=\"" + BLOG + "/blog\">Lab notes</a> · <a href=\"" + TOOLS + "\">Free tools</a> · " +
      "<a href=\"" + MAIN + "\">Portfolio</a> <span style=\"float:right\">Ctrl+K to jump anywhere</span>";
    var foot = document.createElement("div"); foot.id = "am-footer";
    foot.innerHTML = "<span>© Amith Sandesh — learning in public as @amithh.cyber</span>" +
      "<span><a href=\"mailto:amith@itsmeeamith.tech\">amith@itsmeeamith.tech</a> · " +
      "<a href=\"https://github.com/AmithhSandesh\">GitHub</a> · " +
      "<a href=\"https://www.linkedin.com/in/amith-sandesh/\">LinkedIn</a> · " +
      "<a href=\"https://www.instagram.com/amithh.cyber/\">Instagram</a> · " +
      "<a href=\"" + BLOG + "/case-studies\">Case Studies</a> · " +
      "<a href=\"" + BLOG + "/rss.xml\">RSS</a></span>";
    var wrap = document.querySelector(".wrap") || document.body;
    wrap.appendChild(lab); wrap.appendChild(foot);
  }

  /* reading progress + back to top */
  var prog = document.createElement("div"); prog.id = "am-progress";
  document.body.appendChild(prog);
  var top = document.createElement("button"); top.id = "am-top";
  top.textContent = "↑"; top.setAttribute("aria-label", "Back to top");
  top.onclick = function () { scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); };
  document.body.appendChild(top);
  function onScroll() {
    var h = document.documentElement, max = h.scrollHeight - h.clientHeight;
    state.scroll = max > 0 ? Math.min(1, Math.max(0, h.scrollTop / max)) : 0;
    /* scroll velocity -> energy: brightens/speeds wires, packets, nodes */
    var dy = Math.abs(h.scrollTop - state.lastY);
    state.lastY = h.scrollTop;
    if (!reduced && dy > 0)
      state.energy = Math.min(1, state.energy + dy / 220);
    prog.style.width = (state.scroll * 100) + "%";
    top.classList.toggle("show", h.scrollTop > 600);
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* scroll reveals */
  if (!reduced && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: .12 });
    document.querySelectorAll(".card, article, section > h2").forEach(function (el) {
      el.classList.add("am-reveal"); io.observe(el);
    });
  }

  /* section dock glow: .am-dock on the section crossing viewport centre.
     Retries via MutationObserver because React may render sections after
     this deferred script runs; gives up quietly after 10s. */
  if ("IntersectionObserver" in window) {
    var dockIo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        e.target.classList.toggle("am-dock", e.isIntersecting);
      });
    }, { rootMargin: "-45% 0px -45% 0px" });
    var dockSeen = new WeakSet(), dockCount = 0;
    var scanSections = function () {
      document.querySelectorAll("section").forEach(function (s) {
        if (!dockSeen.has(s)) { dockSeen.add(s); dockCount++; dockIo.observe(s); }
      });
      return dockCount;
    };
    if (!scanSections() && "MutationObserver" in window) {
      var moTimer = 0;
      var mo = new MutationObserver(function () {
        clearTimeout(moTimer);
        moTimer = setTimeout(function () { if (scanSections()) mo.disconnect(); }, 200);
      });
      mo.observe(document.body, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); }, 10000);
    }
  }

  /* tools index: search/filter + favourites */
  var grid = document.querySelector(".grid");
  if (grid && /tool/i.test(document.title) && document.querySelector(".grid .card h3")) {
    var cards = Array.from(grid.querySelectorAll(".card"));
    var favs = [];
    try { favs = JSON.parse(localStorage.getItem("am-favs") || "[]") || []; }
    catch (e) { favs = []; }
    if (!Array.isArray(favs)) favs = [];
    cards.forEach(function (c) {
      var title = (c.querySelector("h3") || {}).textContent || "";
      var b = document.createElement("button");
      b.className = "am-fav" + (favs.includes(title) ? " on" : "");
      b.textContent = "★"; b.title = "Favourite";
      b.onclick = function () {
        favs = favs.includes(title) ? favs.filter(function (f) { return f !== title; }) : favs.concat(title);
        try { localStorage.setItem("am-favs", JSON.stringify(favs)); } catch (e) {}
        b.classList.toggle("on");
      };
      c.prepend(b);
    });
    var search = document.createElement("input");
    search.id = "am-toolsearch"; search.type = "search";
    search.placeholder = "Search tools… (try: password, hash, subnet)";
    search.setAttribute("aria-label", "Search tools");
    var slot=document.getElementById("am-toolsearch-slot");
    if(slot)slot.appendChild(search);
    else{var cat=document.querySelector(".cat-title");
      if(cat)cat.before(search);else grid.before(search);}
    search.addEventListener("input", function () {
      var q = search.value.toLowerCase();
      cards.forEach(function (c) {
        c.style.display = c.textContent.toLowerCase().includes(q) ? "" : "none";
      });
    });
  }

  /* Ctrl+K command palette */
  var items = [
    ["Home — portfolio", MAIN, "main"], ["About", MAIN + "/#about", "main"],
    ["Skills", MAIN + "/#skills", "main"], ["Projects", MAIN + "/#projects", "main"],
    ["Contact", MAIN + "/#contact", "main"],
    ["Blog — lab notes", BLOG + "/blog", "blog"], ["Case Studies", BLOG + "/case-studies", "blog"],
    ["Case study: Wazuh lab", BLOG + "/case-studies/wazuh-detection-and-triage-lab", "case study"],
    ["Case study: honeypot triage", BLOG + "/case-studies/kali-probe-honeypot-wazuh-alert-triage", "case study"],
    ["Case study: Happy Hack Tools", BLOG + "/case-studies/happy-hack-tools-and-triage-game-build", "case study"], ["Videos", BLOG + "/videos", "blog"],
    ["Newsletter", BLOG + "/newsletter", "blog"], ["Blog RSS feed", BLOG + "/rss.xml", "blog"],
    ["All tools", TOOLS, "tools"], ["Password checker", TOOLS + "/password-checker.html", "tools"],
    ["Password generator", TOOLS + "/password-generator.html", "tools"],
    ["Hash generator", TOOLS + "/hash-generator.html", "tools"],
    ["Phishing checker", TOOLS + "/phishing-checker.html", "tools"],
    ["Subnet calculator", TOOLS + "/subnet-calculator.html", "tools"],
    ["JWT decoder", TOOLS + "/jwt-decoder.html", "tools"],
    ["Base64 tool", TOOLS + "/base64.html", "tools"],
    ["UUID generator", TOOLS + "/uuid-generator.html", "tools"],
    ["What is my IP", TOOLS + "/what-is-my-ip.html", "tools"],
    ["SOC Starter Kit", TOOLS + "/soc-starter-kit.html", "tools"],
    ["Email Amith", "mailto:amith@itsmeeamith.tech", "contact"],
    ["GitHub", "https://github.com/AmithhSandesh", "social"],
    ["Instagram @amithh.cyber", "https://www.instagram.com/amithh.cyber/", "social"]
  ];
  var escHtml = function (t) { return String(t).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var pal = document.createElement("div"); pal.id = "am-palette";
  pal.innerHTML = "<div class=\"box\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Command palette\">" +
    "<input type=\"text\" placeholder=\"Jump to… pages, posts, tools\" aria-label=\"Search pages, posts and tools\">" +
    "<ul role=\"listbox\" aria-label=\"Results\"></ul></div>";
  document.body.appendChild(pal);
  var input = pal.querySelector("input"), list = pal.querySelector("ul"), sel = 0, shown = items;
  function render() {
    list.innerHTML = shown.length ? shown.map(function (it, i) {
      return "<li data-i=\"" + i + "\" role=\"option\" aria-selected=\"" + (i === sel) +
        "\" class=\"" + (i === sel ? "sel" : "") + "\">" +
        escHtml(it[0]) + "<span>" + escHtml(it[2]) + "</span></li>";
    }).join("") : "<li role=\"option\" aria-selected=\"false\">No matches<span>search</span></li>";
    list.querySelectorAll("li").forEach(function (li) {
      li.onclick = function () { go(shown[+li.dataset.i]); };
    });
  }
  function go(it) { if (it) location.href = it[1]; }
  var lastFocus = null;
  function open() { lastFocus = document.activeElement; pal.classList.add("open"); input.value = ""; shown = items; sel = 0; render(); input.focus(); }
  function close() { pal.classList.remove("open"); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  input.addEventListener("input", function () {
    var q = input.value.toLowerCase();
    shown = items.filter(function (it) { return it[0].toLowerCase().includes(q) || (it[3] || "").includes(q); });
    sel = 0; render();
  });
  pal.addEventListener("click", function (e) { if (e.target === pal) close(); });
  addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault(); pal.classList.contains("open") ? close() : open();
    } else if (pal.classList.contains("open")) {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowDown") { e.preventDefault(); sel = Math.min(sel + 1, shown.length - 1); render(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); sel = Math.max(sel - 1, 0); render(); }
      else if (e.key === "Enter") go(shown[sel]);
    }
  });

  /* Blog posts in Ctrl+K: fetched live from blog content.json (same-origin
     on blog, CORS-enabled cross-origin on main/tools). Embedded fallback
     keeps search working if the fetch fails; fetched posts replace it. */
  var fallbackPosts = [
    ["Inside my 5-node SOC lab", BLOG + "/blog/inside-my-5-node-soc-lab", "post"],
    ["What Wazuh taught me about alerts", BLOG + "/blog/what-wazuh-taught-me-about-alerts", "post"],
    ["Why I built 9 free security tools", BLOG + "/blog/why-i-built-9-free-tools", "post"],
    ["Learning cybersecurity in public", BLOG + "/blog/learning-cybersecurity-in-public", "post"]
  ];
  items = items.concat(fallbackPosts);
  var blogContent = null;
  function applyPosts(posts) {
    if (!posts || !posts.length) return;
    items = items.filter(function (it) { return it[2] !== "post"; }).concat(
      posts.map(function (p) {
        return [p.title, BLOG + "/blog/" + p.slug, "post",
          ((p.category || "") + " " + (p.tags || []).join(" ") + " " + (p.excerpt || "")).toLowerCase()];
      }));
    if (pal.classList.contains("open")) {
      var q = input.value.toLowerCase();
      shown = items.filter(function (it) {
        return it[0].toLowerCase().includes(q) || (it[3] || "").includes(q);
      });
      sel = 0; render();
    }
  }
  function injectArticleSchema(posts) {
    var m = location.pathname.match(/^\/blog\/([^/]+)\/?$/);
    if (!m || document.getElementById("am-blogposting")) return;
    var slug = decodeURIComponent(m[1]);
    var p = (posts || []).find(function (x) { return x.slug === slug; });
    if (!p) return;
    var url = BLOG + "/blog/" + p.slug;
    var setMeta = function (attr, key, val) {
      var el = document.querySelector("meta[" + attr + "=\"" + key + "\"]");
      if (!el) { el = document.createElement("meta"); el.setAttribute(attr, key); document.head.appendChild(el); }
      el.setAttribute("content", val);
    };
    var canon = document.querySelector("link[rel=canonical]");
    if (!canon) { canon = document.createElement("link"); canon.rel = "canonical"; document.head.appendChild(canon); }
    canon.href = url;
    setMeta("property", "og:type", "article");
    setMeta("property", "og:title", p.title);
    setMeta("property", "og:description", p.excerpt || "");
    setMeta("property", "og:url", url);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", p.title);
    setMeta("name", "twitter:description", p.excerpt || "");
    setMeta("name", "description", p.excerpt || "");
    var ld = document.createElement("script");
    ld.type = "application/ld+json"; ld.id = "am-blogposting";
    ld.textContent = JSON.stringify({
      "@context": "https://schema.org", "@type": "BlogPosting",
      headline: p.title, description: p.excerpt || "", url: url,
      mainEntityOfPage: url, datePublished: p.date || undefined,
      articleSection: p.category || undefined,
      keywords: (p.tags || []).join(", ") || undefined,
      author: { "@type": "Person", name: "Amith Sandesh", url: MAIN + "/" },
      publisher: { "@type": "Person", name: "Amith Sandesh", url: MAIN + "/" },
      isPartOf: { "@type": "Blog", name: "Amith Sandesh — Blog", url: BLOG + "/" }
    });
    document.head.appendChild(ld);
  }
  function usePosts(posts) {
    applyPosts(posts);
    if (!document.title.startsWith("404")) injectArticleSchema(posts);
  }
  fetch(BLOG + "/content.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (c) {
      blogContent = c;
      if (c.posts && c.posts.length) { usePosts(c.posts); return; }
      /* published content.json may omit posts (bundled defaults render
         them) — fall back to the RSS feed as the dynamic index */
      return fetch(BLOG + "/rss.xml", { cache: "no-cache" })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
        .then(function (xml) {
          var doc = new DOMParser().parseFromString(xml, "text/xml");
          var posts = Array.from(doc.querySelectorAll("item")).map(function (it) {
            var link = (it.querySelector("link") || {}).textContent || "";
            var d = new Date((it.querySelector("pubDate") || {}).textContent || "");
            return {
              title: (it.querySelector("title") || {}).textContent || "",
              slug: link.split("/blog/")[1] || "",
              excerpt: (it.querySelector("description") || {}).textContent || "",
              date: isNaN(d) ? undefined : d.toISOString().slice(0, 10),
              category: "Blog", tags: []
            };
          }).filter(function (p) { return p.title && p.slug; });
          usePosts(posts);
        });
    })
    .catch(function () {
      /* embedded fallback index stays; schema from fallback titles */
      if (!document.title.startsWith("404")) injectArticleSchema(
        fallbackPosts.map(function (f) {
          return { title: f[0], slug: f[1].split("/blog/")[1], excerpt: "", tags: [] };
        }));
    });

  /* --- 7-methods sweep additions (2027-01-01) --- */
  /* scroll story: docked section index drives --am-story 0..1,
     aurora accent drifts cyan -> green as the story progresses */
  if ("IntersectionObserver" in window) {
    var storyIo = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        var secs = Array.from(document.querySelectorAll("section"));
        var i = secs.indexOf(e.target);
        if (i > -1 && secs.length > 1)
          document.documentElement.style.setProperty("--am-story",
            (i / (secs.length - 1)).toFixed(3));
      });
    }, { rootMargin: "-45% 0px -45% 0px" });
    var storySeen = new WeakSet();
    var scanStory = function () {
      document.querySelectorAll("section").forEach(function (s) {
        if (!storySeen.has(s)) { storySeen.add(s); storyIo.observe(s); }
      });
    };
    scanStory();
    if ("MutationObserver" in window) {
      var smo = new MutationObserver(scanStory);
      smo.observe(document.body, { childList: true, subtree: true });
      setTimeout(function () { smo.disconnect(); }, 10000);
    }
  }
  /* 3D card tilt (method 5 simplified execution: CSS 3D on the
     existing glass cards, fine-pointer only, reduced-motion off) */
  if (!reduced && matchMedia("(pointer:fine)").matches) {
    var tiltCard = null;
    document.addEventListener("pointermove", function (e) {
      var c = e.target.closest && e.target.closest(".card,article.post-card");
      if (tiltCard && tiltCard !== c) { tiltCard.style.transform = ""; tiltCard = null; }
      if (!c || c.closest("form")) return;
      tiltCard = c;
      var r = c.getBoundingClientRect();
      var dx = (e.clientX - r.left) / r.width - .5;
      var dy = (e.clientY - r.top) / r.height - .5;
      c.style.transform = "perspective(900px) rotateX(" + (-dy * 5).toFixed(2) +
        "deg) rotateY(" + (dx * 5).toFixed(2) + "deg) translateY(-3px)";
    }, { passive: true });
    document.addEventListener("pointerleave", function () {
      if (tiltCard) { tiltCard.style.transform = ""; tiltCard = null; }
    });
  }
  /* analytics consent: compact + delayed so it never covers the CTA
     on first paint; shows after 5s or first scroll, whichever first */
  (function () {
    var shown = false;
    function findBanner() {
      var els = document.querySelectorAll("div,section,aside");
      for (var i = 0; i < els.length; i++) {
        var t = els[i].textContent || "";
        if (t.indexOf("Allow analytics") > -1 && t.length < 400 &&
            els[i].querySelector("button")) return els[i];
      }
      return null;
    }
    function arm() {
      var b = findBanner();
      if (!b || b.classList.contains("am-consent")) return !!b;
      b.classList.add("am-consent");
      b.style.opacity = "0"; b.style.pointerEvents = "none";
      b.style.transform = "translateY(16px)";
      b.style.transition = "opacity .4s ease,transform .4s ease";
      var show = function () {
        if (shown) return; shown = true;
        b.style.opacity = "1"; b.style.pointerEvents = "";
        b.style.transform = "";
        removeEventListener("scroll", show);
      };
      setTimeout(show, 5000);
      addEventListener("scroll", show, { passive: true, once: true });
      return true;
    }
    if (!arm() && "MutationObserver" in window) {
      var cmo = new MutationObserver(function () { if (arm()) cmo.disconnect(); });
      cmo.observe(document.body, { childList: true, subtree: true });
      setTimeout(function () { cmo.disconnect(); }, 15000);
    }
  })();
})();
