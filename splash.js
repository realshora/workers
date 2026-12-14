/* شاشة البداية: فقاعة زجاجية بتتسحب لفوق فوق اللوجو والكتابة، والمحتوى بيتشوّه تحتها زي العدسة */
(function () {
  'use strict';
  var sp = document.getElementById('splash'); if (!sp) return;
  var BG = '#F4ECE0';
  var VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*0.5+0.5;v.y=1.0-v.y;gl_Position=vec4(p,0.0,1.0);}';
  var FS = [
    'precision highp float;varying vec2 v;uniform sampler2D uA,uB;uniform vec2 uRes,uC;uniform float uR,uHold,uFade,uMix,uVis;uniform vec3 uBg;',
    'vec3 outside(vec2 uv){vec3 a=mix(uBg,texture2D(uA,uv).rgb,uFade);vec3 b=texture2D(uB,uv).rgb;return mix(a,b,uMix);}',
    'void main(){',
    ' vec2 p=v*uRes;vec3 col=outside(v);',
    ' vec2 d=p-uC;float r=length(d);float rn=r/uR;',
    ' if(uVis>0.001&&rn<1.15){',
    '  float inner=clamp(rn,0.0,1.0);vec2 dir=d/max(r,0.001);',
    '  float sh=0.38*uR*pow(inner,2.4);',
    '  vec2 q=uC+d*0.9;',
    '  vec2 cR=(q-dir*sh*0.93)/uRes;vec2 cG=(q-dir*sh)/uRes;vec2 cB=(q-dir*sh*1.10)/uRes;',
    '  vec3 lens=vec3(texture2D(uA,cR).r,texture2D(uA,cG).g,texture2D(uA,cB).b);',
    '  lens=mix(lens,vec3(1.0),0.05*(1.0-inner*inner));',
    '  float bottom=smoothstep(-0.1,0.9,d.y/uR);float band=smoothstep(0.62,0.9,inner)*(1.0-smoothstep(0.93,1.0,inner));float halo=smoothstep(0.45,0.95,inner);',
    '  vec3 irid=mix(vec3(0.05,0.22,0.95),vec3(0.58,0.3,0.95),smoothstep(0.8,1.0,inner));',
    '  lens=mix(lens,irid,clamp(uHold*bottom*(0.9*band+0.22*halo),0.0,1.0));',
    '  vec2 hl=p-(uC+vec2(-0.36,-0.46)*uR);lens+=0.07*exp(-dot(hl,hl)/(0.03*uR*uR));',
    '  float ring=smoothstep(0.955,0.995,rn)*(1.0-smoothstep(0.995,1.03,rn));lens+=0.07*ring;',
    '  float inside=1.0-smoothstep(0.985,1.0,rn);',
    '  float shadow=smoothstep(1.14,1.0,rn)*(1.0-inside)*0.06;',
    '  col=col*(1.0-shadow*uVis);col=mix(col,lens,inside*uVis);',
    ' }',
    ' gl_FragColor=vec4(col,1.0);}'
  ].join('\n');

  var cv, gl, texA, texB, raf = 0, W, H, DPR, G, s, ptr = null, pt = 0, sm = 0, comp = null, auto = null, last = 0, done = false, U = {}, drag = null;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); }, lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeIO = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  function shader(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function tex(canvas) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  function img(src) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; }); }

  function paint(mode, logo) {
    var c = document.createElement('canvas'); c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    var x = c.getContext('2d'); x.scale(DPR, DPR); x.fillStyle = BG; x.fillRect(0, 0, W, H);
    var lw = Math.min(W * 0.46, 190), lh = logo ? lw * logo.height / logo.width : 0, ly = H * 0.22;
    if (logo) x.drawImage(logo, (W - lw) / 2, ly, lw, lh);
    x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    var ty = ly + lh + 60;
    x.fillStyle = '#2A1305'; x.font = '800 ' + Math.round(W * 0.115) + 'px Tajawal, sans-serif';
    x.fillText(mode === 'A' ? 'ملفات العمال' : 'أهلاً بيك', W / 2, ty);
    x.fillStyle = '#5B4129'; x.font = '500 ' + Math.round(W * 0.042) + 'px Tajawal, sans-serif';
    var lines = mode === 'A' ? ['كل عامل في ملف واحد، وترتيب العمال', 'وتقارير الأقسام في إيدك.'] : ['في ملفات وتقارير', 'عمال التجهيز'];
    lines.forEach(function (l, i) { x.fillText(l, W / 2, ty + 36 + i * 27); });
    return c;
  }

  function geom() { return { R0: W * 0.45, R1: W * 0.3, y0: H * 0.975, y1: H * 0.5, Rd: W * 0.065, yd: H * 0.135 }; }

  function setup() {
    return new Promise(function (resolve) {
      var old = document.getElementById('spc'); if (old) { var n = old.cloneNode(false); old.parentNode.replaceChild(n, old); }
      cv = document.getElementById('spc');
      W = sp.clientWidth || window.innerWidth; H = sp.clientHeight || window.innerHeight; DPR = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      try {
        gl = cv.getContext('webgl', { antialias: true, alpha: false }) || cv.getContext('experimental-webgl'); if (!gl) throw new Error('no webgl');
        var p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link'); gl.useProgram(p);
        var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        var l = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
        ['uA', 'uB', 'uRes', 'uC', 'uR', 'uHold', 'uFade', 'uMix', 'uVis', 'uBg'].forEach(function (k) { U[k] = gl.getUniformLocation(p, k); });
        gl.viewport(0, 0, cv.width, cv.height);
      } catch (e) { resolve(false); return; }
      var fonts = Promise.race([Promise.all([document.fonts.load('800 44px Tajawal', 'ملفات العمال'), document.fonts.load('500 16px Tajawal', 'اسحب')]), new Promise(function (r) { setTimeout(r, 1500); })]);
      Promise.all([fonts.catch(function () {}), img('logo-emblem.png')]).then(function (r) { texA = tex(paint('A', r[1])); texB = tex(paint('B', r[1])); resolve(true); });
    });
  }

  function complete() { if (comp) return; comp = { t: performance.now(), x: s.x, y: s.y, R: s.R }; ptr = null; drag = null; auto = null; }
  function finish() {
    if (done) return; done = true; cancelAnimationFrame(raf);
    try { localStorage.setItem('twh_seen', '1'); } catch (e) {}
    sp.classList.add('hide'); sp.style.opacity = ''; sp.style.transition = '';
    try { var x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } catch (e) {}
  }
  function fadeOut(ms) {
    if (sp.dataset.fading) return; sp.dataset.fading = '1'; ms = ms || 380;
    sp.style.transition = 'opacity ' + (ms / 1000) + 's'; sp.style.opacity = '0';
    setTimeout(function () { delete sp.dataset.fading; finish(); }, ms + 40);
  }

  function frame(now) {
    if (done) return; raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    var a = 1 - Math.exp(-dt * 18);
    if (!comp) {
      if (drag) {
        s.x += (drag.x - s.x) * a; s.y += (drag.y - s.y) * a;
        s.R += (G.R1 * 0.94 - s.R) * a;
        pt = clamp((G.y0 - s.y) / (G.y0 - G.y1), 0, 1);
        s.hold = 1; s.glow = 0; s.fade = 0.92; s.mix = 0;
      } else if (auto) {
        var u = clamp((now - auto.t) / 1100, 0, 1); pt = easeIO(u); if (u >= 1) complete();
        sm += (pt - sm) * a;
        s.y = lerp(G.y0, G.y1, sm); s.R = lerp(G.R0, G.R1, sm); s.x += (W / 2 - s.x) * a;
        s.hold = 1 - sm * 0.6; s.glow = 0; s.fade = 1 - 0.3 * sm; s.mix = 0;
      } else {
        s.x += (W / 2 - s.x) * a; s.y += (G.y0 - s.y) * a; s.R += (G.R0 - s.R) * a;
        pt = 0; s.hold += (0 - s.hold) * a; s.glow = 0; s.fade = 1; s.mix = 0;
      }
    }
    if (comp) {
      var t = now - comp.t, e = easeIO(clamp(t / 420, 0, 1));
      s.R = lerp(comp.R, comp.R * 0.8, e); s.x = lerp(comp.x, W / 2, e * 0.5); s.y = comp.y;
      s.glow = 0; s.mix = 0; s.fade = Math.min(s.fade, 0.6);
      if (t > 120) fadeOut(380);
    }
    var hint = document.getElementById('sphint'); if (hint) hint.style.opacity = clamp(1 - s.hold * 1.6 - sm * 2, 0, 1);
    gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform2f(U.uC, s.x * DPR, s.y * DPR); gl.uniform1f(U.uR, s.R * DPR);
    gl.uniform1f(U.uHold, s.glow || 0); gl.uniform1f(U.uFade, s.fade); gl.uniform1f(U.uMix, 0); gl.uniform1f(U.uVis, comp ? Math.max(0, 1 - (now - comp.t) / 380) : 1); gl.uniform3f(U.uBg, 0xF4 / 255, 0xEC / 255, 0xE0 / 255);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texA); gl.uniform1i(U.uA, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texB); gl.uniform1i(U.uB, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function pos(e) { var r = sp.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function bind() {
    if (sp._bound) return; sp._bound = true;
    sp.addEventListener('pointerdown', function (e) {
      if (!sp.classList.contains('gl') || done || comp || e.target.id === 'spskip') return; var q = pos(e);
      if (q.y < s.y - s.R - 40) return; try { sp.setPointerCapture(e.pointerId); } catch (x) {}
      ptr = { id: e.pointerId, x0: q.x, y0: q.y, lastY: q.y, t: performance.now(), moved: 0 };
      drag = { x: q.x, y: q.y }; auto = null; e.preventDefault();
    });
    sp.addEventListener('pointermove', function (e) {
      if (!ptr || e.pointerId !== ptr.id) return; var q = pos(e);
      ptr.moved = Math.max(ptr.moved, Math.hypot(q.x - ptr.x0, q.y - ptr.y0)); ptr.lastY = q.y;
      drag = { x: clamp(q.x, s.R * 0.6, W - s.R * 0.6), y: clamp(q.y, s.R * 0.6, H) };
    });
    var up = function (e) {
      if (!ptr || (e && e.pointerId !== ptr.id)) return; var moved = ptr.moved, ptrY0 = ptr.y0, lastY = ptr.lastY; ptr = null; drag = null;
      if (moved < 10) { auto = { t: performance.now() }; pt = 0; }
      else if (ptrY0 - lastY > H * 0.35) complete();
    };
    sp.addEventListener('pointerup', up); sp.addEventListener('pointercancel', up);
    var sk = document.getElementById('spskip'); if (sk) sk.addEventListener('click', function () { fadeOut(250); });
  }

  function start(force) {
    if (!force && sp.classList.contains('hide')) return;
    done = false; comp = null; auto = null; ptr = null; drag = null; pt = 0; sm = 0; last = 0; delete sp.dataset.fading;
    sp.classList.remove('hide', 'out'); sp.style.opacity = ''; sp.style.transition = '';
    setup().then(function (ok) {
      if (!ok) { sp.classList.remove('gl'); return; }
      G = geom(); s = { x: W / 2, y: G.y0, R: G.R0, hold: 0, glow: 0, fade: 1, mix: 0 };
      sp.classList.add('gl'); bind(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    }).catch(function () { sp.classList.remove('gl'); });
  }
  window.twhSplash = { replay: function () { start(true); } };
  start(false);
})();
