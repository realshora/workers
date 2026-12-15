/* شاشة البداية: قطرة ماية شفافة بتتحرك مع الصباع — حوافها تتموّج وتتمد في اتجاه الحركة، والمحتوى بيتشوّه تحتها */
(function () {
  'use strict';
  var sp = document.getElementById('splash'); if (!sp) return;
  var BG = '#F4ECE0';
  var VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*0.5+0.5;v.y=1.0-v.y;gl_Position=vec4(p,0.0,1.0);}';
  var FS = [
    'precision highp float;varying vec2 v;uniform sampler2D uA;uniform vec2 uRes,uC;uniform float uR,uVis,uStr,uAng,uWob,uTime;uniform vec3 uBg;',
    'void main(){',
    ' vec2 p=v*uRes;vec3 bgc=texture2D(uA,v).rgb;vec3 col=bgc;',
    ' vec2 d=p-uC;float dist=length(d);',
    ' if(uVis>0.001&&dist<uR*1.7){',
    '  float th=atan(d.y,d.x);float cs=cos(uAng),sn=sin(uAng);',
    '  vec2 q=vec2(d.x*cs+d.y*sn,-d.x*sn+d.y*cs);',
    '  float s=uStr;',
    '  vec2 qs=vec2(q.x/(1.0+1.05*s),q.y/(1.0-0.45*s));',
    '  float r=length(qs);',
    '  float w=uWob*(0.62*sin(th*3.0-uTime*4.4)+0.38*sin(th*5.0+uTime*6.9+1.9));',
    '  float rr=uR*(1.0+w+0.36*s*cos(th-uAng));',
    '  float rn=r/max(rr,1.0);float inner=clamp(rn,0.0,1.0);',
    '  vec2 dir=d/max(dist,0.001);',
    '  float bend=0.30*uR*pow(inner,2.2);',
    '  float ca=0.0;',
    '  vec3 lens=texture2D(uA,(p-dir*bend)/uRes).rgb;',
    '  lens.r=texture2D(uA,(p-dir*(bend-ca))/uRes).r;',
    '  lens.b=texture2D(uA,(p-dir*(bend+ca))/uRes).b;',
    '  lens=mix(lens,lens*vec3(0.98,1.0,1.02),0.55);',
    '  lens*=1.002;',
    '  lens*=1.0+0.03*smoothstep(1.0,0.0,inner)*smoothstep(1.0,0.2,length(vec2(d.x/uR+0.3,d.y/uR+0.35)));',
    '  lens*=1.0-0.10*smoothstep(0.70,1.0,inner)*(1.0-smoothstep(0.0,1.3,d.y/max(uR,1.0)));',
    '  vec2 hl=p-(uC+vec2(-0.34,-0.42)*uR+vec2(cs,sn)*(-0.16*uR*s));',
    '  lens+=0.14*exp(-dot(hl,hl)/(0.0026*uR*uR));',
    '  vec2 hl2=p-(uC+vec2(0.30,0.40)*uR);',
    '  lens+=0.05*exp(-dot(hl2,hl2)/(0.008*uR*uR));',
    '  float rim=smoothstep(0.988,0.9965,rn)*(1.0-smoothstep(0.9965,1.003,rn));',
    '  lens+=0.26*rim*(0.62+0.38*sin(th+0.8));',
    '  float glow=smoothstep(0.955,0.998,rn)*(1.0-smoothstep(0.998,1.02,rn));',
    '  lens+=0.025*glow;',
    '  lens*=1.0-0.12*(smoothstep(0.925,0.968,rn)*(1.0-smoothstep(0.968,0.985,rn)));',
    '  float inside=1.0-smoothstep(0.988,1.0,rn);',
    '  float sh=smoothstep(1.055,1.0,rn)*(1.0-inside);',
    '  col=bgc*(1.0-0.045*sh*uVis);',
    '  col=mix(col,lens,inside*uVis);',
    ' }',
    ' gl_FragColor=vec4(col,1.0);}'
  ].join('\n');

  var cv, gl, texA, raf = 0, W, H, DPR, G, s, ptr = null, comp = null, auto = null, last = 0, done = false, U = {}, drag = null;
  var clamp = function (x, a, b) { return Math.max(a, Math.min(b, x)); }, lerp = function (a, b, t) { return a + (b - a) * t; };
  var easeIO = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

  function shader(type, src) { var o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }
  function tex(canvas) {
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  function img(src) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; }); }

  /* الخلفية: اللوجو و«ملفات العمال» بس — من غير أي جملة تحته */
  function paint(logo) {
    var c = document.createElement('canvas'); c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
    var x = c.getContext('2d'); x.scale(DPR, DPR); x.fillStyle = BG; x.fillRect(0, 0, W, H);
    var lw = Math.min(W * 0.46, 190), lh = logo ? lw * logo.height / logo.width : 0, ly = H * 0.26;
    if (logo) x.drawImage(logo, (W - lw) / 2, ly, lw, lh);
    x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillStyle = '#2A1305'; x.font = '800 ' + Math.round(W * 0.115) + 'px Tajawal, sans-serif';
    x.fillText('ملفات العمال', W / 2, ly + lh + 66);
    return c;
  }

  function geom() { return { R0: W * 0.45, R1: W * 0.3, y0: H * 0.975, y1: H * 0.5 }; }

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
        ['uA', 'uRes', 'uC', 'uR', 'uVis', 'uStr', 'uAng', 'uWob', 'uTime', 'uBg'].forEach(function (k) { U[k] = gl.getUniformLocation(p, k); });
        gl.viewport(0, 0, cv.width, cv.height);
      } catch (e) { resolve(false); return; }
      var fonts = Promise.race([Promise.all([document.fonts.load('800 44px Tajawal', 'ملفات العمال')]), new Promise(function (r) { setTimeout(r, 1500); })]);
      Promise.all([fonts.catch(function () {}), img('logo-emblem.png')]).then(function (r) { texA = tex(paint(r[1])); resolve(true); });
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
    var dt = Math.min(0.033, (now - (last || now)) / 1000); last = now;
    var K = 520, C = 20.5;
    var tx = W / 2, ty = G.y0, tR = G.R0;
    if (!comp) {
      if (drag) { tx = drag.x; ty = drag.y; tR = G.R1 * 0.94; s.hold = 1; }
      else if (auto) {
        var u = clamp((now - auto.t) / 1100, 0, 1), pt = easeIO(u); if (u >= 1) complete();
        tx = W / 2; ty = lerp(G.y0, G.y1, pt); tR = lerp(G.R0, G.R1, pt); s.hold = 1 - pt * 0.6;
      } else {
        s.hold += (0 - s.hold) * (1 - Math.exp(-dt * 8));
      }
      s.vx += (K * (tx - s.x) - C * s.vx) * dt;
      s.vy += (K * (ty - s.y) - C * s.vy) * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.R += (tR - s.R) * (1 - Math.exp(-dt * 9));
    }
    /* شكل القطرة: بتمد في اتجاه الصباع وتترجع تتلم لما الحركة تقف */
    var lagx = tx - s.x, lagy = ty - s.y, lag = Math.hypot(lagx, lagy);
    var speed = Math.hypot(s.vx, s.vy);
    var strT = clamp(lag / (s.R * 1.05) + speed * 0.00010, 0, 0.48);
    s.str += (strT - s.str) * (1 - Math.exp(-dt * (strT > s.str ? 26 : 4.5)));
    if (lag > 4) s.ang = Math.atan2(lagy, lagx);
    var wobT = 0.021 + clamp(lag / (s.R * 1.6) + speed * 0.000012, 0, 0.042);
    s.wob += (wobT - s.wob) * (1 - Math.exp(-dt * (wobT > s.wob ? 14 : 2.6)));
    if (comp) {
      var t = now - comp.t, e = easeIO(clamp(t / 420, 0, 1));
      s.R = lerp(comp.R, comp.R * 0.8, e);
      s.str += (0 - s.str) * (1 - Math.exp(-dt * 12));
      if (t > 120) fadeOut(380);
    }
    var hint = document.getElementById('sphint'); if (hint) hint.style.opacity = clamp(1 - s.hold * 1.6, 0, 1);
    gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform2f(U.uC, s.x * DPR, s.y * DPR); gl.uniform1f(U.uR, s.R * DPR);
    gl.uniform1f(U.uVis, comp ? Math.max(0, 1 - (now - comp.t) / 380) : 1);
    gl.uniform1f(U.uStr, s.str); gl.uniform1f(U.uAng, s.ang); gl.uniform1f(U.uWob, s.wob); gl.uniform1f(U.uTime, now / 1000);
    gl.uniform3f(U.uBg, 0xF4 / 255, 0xEC / 255, 0xE0 / 255);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texA); gl.uniform1i(U.uA, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!sp.dataset.ready) sp.dataset.ready = '1';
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
      if (moved < 10) { auto = { t: performance.now() }; }
      else if (ptrY0 - lastY > H * 0.35) complete();
    };
    sp.addEventListener('pointerup', up); sp.addEventListener('pointercancel', up);
    var sk = document.getElementById('spskip'); if (sk) sk.addEventListener('click', function () { fadeOut(250); });
  }

  function start(force) {
    if (!force && sp.classList.contains('hide')) return;
    done = false; comp = null; auto = null; ptr = null; drag = null; last = 0; delete sp.dataset.fading;
    sp.classList.remove('hide', 'out'); sp.style.opacity = ''; sp.style.transition = '';
    setup().then(function (ok) {
      if (!ok) { sp.classList.remove('gl'); return; }
      G = geom(); s = { x: W / 2, y: G.y0, R: G.R0, hold: 0, vx: 0, vy: 0, str: 0, ang: -Math.PI / 2, wob: 0.017 };
      sp.classList.add('gl'); bind(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    }).catch(function () { sp.classList.remove('gl'); });
  }
  window.twhSplash = { replay: function () { start(true); }, state: function () { return s ? { x: s.x, y: s.y, R: s.R, str: s.str, ang: s.ang, wob: s.wob, sp: Math.hypot(s.vx, s.vy) } : null; } };
  start(false);
})();

