{
  const el = (i) => document.getElementById(i),
    TAHUN = [2019, 2020, 2025, 2026],
    KOLOM = 120,
    BARIS = 110,
    LON_BARAT = 106.2,
    LAT_UTARA = -5.8,
    RASIO_LON = 0.994,
    LUAS_SEL = 1.224;
  const bulat = (v) => Math.round(v).toLocaleString('id-ID'),
    satuDesimal = (v) => v.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const MODE = { one: 'Satu tahun', swipe: 'Perbandingan', four: '4 peta', three: 'Intensitas 3D' };
  const PALET = [
    [
      [0, 0, 255],
      [0, 255, 255],
      [255, 255, 0],
      [255, 165, 0],
      [255, 0, 0],
    ],
    [
      [68, 1, 84],
      [59, 82, 139],
      [33, 145, 140],
      [94, 201, 98],
      [253, 231, 37],
    ],
  ];
  const state = {
    mode: 'swipe',
    y: 2026,
    a: 2020,
    b: 2026,
    sel: -1,
    sw: 0.5,
    tab: 'w',
    hover: null,
    P: [
      [106.35, -6.2],
      [107.15, -6.28],
    ],
    yaw: -0.5,
  };
  let data,
    mask,
    lebar,
    tinggiPeta,
    kamera,
    pathWilayah,
    pathLain,
    frame = 0,
    zoomAwal = 1;
  const kanvas = el('cv'),
    ctx = kanvas.getContext('2d');
  const dicentang = (i) => el(i).checked;
  const campurWarna = (P, t) => {
    t = Math.max(0, Math.min(1, t)) * 4;
    const k = Math.min(3, t | 0),
      u = t - k;
    return P[k].map((c, i) => c + (P[k + 1][i] - c) * u);
  };
  let pal = 0;
  const warnaNO2 = (v) => campurWarna(PALET[pal], v / 200);
  const warnaDasar = { sea: '#e6edf0', land: '#fbf9f4' },
    warnaTahun = ['#a3abb2', '#2f6fb5', '#5c646b', '#d6322a'];
  // statistik zona
  const hitungWilayah = (y, r) => {
    let s = 0,
      n = 0,
      h = 0;
    const T = +el('thr').value;
    mask.forEach((m, i) => {
      if (r < 0 ? m >= 0 : m === r) {
        const v = data.no2[y][i];
        s += v;
        n++;
        if (v >= T) h++;
      }
    });
    const c = data.stats[y][r < 0 ? 'Jabodetabek' : data.regions[r].n],
      km = T === 100 ? c[1] : T === 150 ? c[2] : h * LUAS_SEL;
    return { m: c[0], n, h: km, p: (km / (n * LUAS_SEL)) * 100 };
  };
  const nilaiDi = (y, lo, la) => {
    const i = Math.floor((lo - LON_BARAT) * 100),
      j = Math.floor((LAT_UTARA - la) * 100);
    return i < 0 || j < 0 || i >= KOLOM || j >= BARIS ? null : data.no2[y][j * KOLOM + i];
  };
  // raster
  const cache = {};
  const buatRaster = (key) => {
    const id = [key, pal, dicentang('l-thr'), el('thr').value].join();
    if (cache[id]) return cache[id];
    if (Object.keys(cache).length > 40) for (const k in cache) delete cache[k];
    const c = document.createElement('canvas');
    c.width = KOLOM;
    c.height = BARIS;
    const g = c.getContext('2d'),
      im = g.createImageData(KOLOM, BARIS),
      A = data.no2[key],
      T = +el('thr').value;
    for (let i = 0; i < KOLOM * BARIS; i++) {
      im.data.set([...warnaNO2(A[i]), dicentang('l-thr') && A[i] < T ? 0 : 255], i * 4);
    }
    g.putImageData(im, 0, 0);
    return (cache[id] = c);
  };
  const keX = (lo) => (lo - LON_BARAT) * RASIO_LON,
    keY = (la) => LAT_UTARA - la;
  const buatPath = (rs) => {
    const p = new Path2D();
    rs.forEach((r) => {
      r.forEach(([a, b], i) => (i ? p.lineTo(keX(a), keY(b)) : p.moveTo(keX(a), keY(b))));
      p.closePath();
    });
    return p;
  };
  // kotak gambar: vp = {x,y,w,h,f}
  const layarPenuh = () => ({ x: 0, y: 0, w: lebar, h: tinggiPeta, f: 1 });
  const keLayar = (lo, la, v) => [
    v.x + v.w / 2 + (keX(lo) - kamera.x) * kamera.k * v.f,
    v.y + v.h / 2 + (keY(la) - kamera.y) * kamera.k * v.f,
  ];
  const keKoordinat = (x, y, v) => [
    LON_BARAT + ((x - v.x - v.w / 2) / (kamera.k * v.f) + kamera.x) / RASIO_LON,
    LAT_UTARA - ((y - v.y - v.h / 2) / (kamera.k * v.f) + kamera.y),
  ];
  const tulisLabel = (t, x, y, sz, al = 'center', wt = 700) => {
    ctx.font = `${wt} ${sz}px Hanken,sans-serif`;
    ctx.textAlign = al;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#ffffffd9';
    ctx.strokeText(t, x, y);
    ctx.fillStyle = '#16191c';
    ctx.fillText(t, x, y);
  };
  const gambarLapisan = (key, v, clip) => {
    const dpr = devicePixelRatio || 1,
      k = kamera.k * v.f;
    ctx.save();
    ctx.beginPath();
    ctx.rect(...(clip || [v.x, v.y, v.w, v.h]));
    ctx.clip();
    ctx.fillStyle = warnaDasar.sea;
    ctx.fillRect(v.x, v.y, v.w, v.h);
    ctx.save();
    ctx.translate(v.x + v.w / 2 - kamera.x * k, v.y + v.h / 2 - kamera.y * k);
    ctx.scale(k, k);
    ctx.fillStyle = warnaDasar.land;
    ctx.fill(pathLain);
    pathWilayah.forEach((p) => ctx.fill(p));
    if (dicentang('l-no2')) {
      ctx.globalAlpha = el('op').value / 100;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(buatRaster(key), 0, 0, 1.2 * RASIO_LON, 1.1);
      ctx.globalAlpha = 1;
    }
    if (dicentang('l-adm')) {
      ctx.strokeStyle = '#16191c40';
      ctx.lineWidth = 0.8 / k;
      ctx.stroke(pathLain);
      ctx.strokeStyle = '#16191cb0';
      ctx.lineWidth = 1.1 / k;
      pathWilayah.forEach((p) => ctx.stroke(p));
    }
    if (state.sel >= 0) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 5 / k;
      ctx.stroke(pathWilayah[state.sel]);
      ctx.strokeStyle = '#16191c';
      ctx.lineWidth = 2.4 / k;
      ctx.stroke(pathWilayah[state.sel]);
    }
    ctx.restore();
    const used = [];
    if (dicentang('l-lab')) {
      const order =
        state.sel >= 0
          ? [state.sel, ...data.regions.keys()].filter((x, i, a) => a.indexOf(x) === i)
          : [...data.regions.keys()];
      order.forEach((i) => {
        const r = data.regions[i],
          c = r.n === 'Kab. Bogor' ? [106.62, -6.52] : r.c,
          [x, y] = keLayar(...c, v),
          s = v.f < 0.7 ? 11 : 13;
        ctx.font = `700 ${s}px Hanken,sans-serif`;
        const w = ctx.measureText(r.n).width / 2 + 3,
          b = [x - w, y - s, x + w, y + 5];
        if (used.some((u) => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])) return;
        used.push(b);
        tulisLabel(r.n, x, y, s);
      });
    }
    ctx.restore();
  };
  const labelTahun = (t, x, y, al) => {
    ctx.font = '650 16px Hanken,sans-serif';
    const w = ctx.measureText(t).width + 18;
    if (al === 'right') x -= w;
    ctx.fillStyle = '#16191c';
    ctx.beginPath();
    ctx.roundRect(x, y, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(t, x + 9, y + 21);
  };
  const gambarSkala = () => {
    const km = 111.32 / kamera.k,
      n = [1, 2, 5, 10, 20, 50].find((n) => n / km >= 60) || 50,
      w = n / km,
      x = lebar / 2 - w / 2,
      y = tinggiPeta - 16;
    if (lebar < 560) return;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 5;
    const L = () => {
      ctx.beginPath();
      ctx.moveTo(x, y - 6);
      ctx.lineTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y - 6);
      ctx.stroke();
    };
    L();
    ctx.strokeStyle = '#16191c';
    ctx.lineWidth = 2;
    L();
    tulisLabel(n + ' km', lebar / 2, y - 7, 12);
  };
  const gambarGarisAB = () => {
    const v = layarPenuh(),
      [a, b] = state.P.map((p) => keLayar(...p, v));
    for (const [c, w] of [
      ['#fff', 6],
      ['#16191c', 2.6],
    ]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.stroke();
    }
    [
      [a, 'A'],
      [b, 'B'],
    ].forEach(([p, t]) => {
      ctx.fillStyle = '#16191c';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(...p, 13, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '700 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t, p[0], p[1] + 5);
    });
    if (state.hp != null) {
      const x = a[0] + (b[0] - a[0]) * state.hp,
        y = a[1] + (b[1] - a[1]) * state.hp;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, 7);
      ctx.fill();
      ctx.fillStyle = '#16191c';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, 7);
      ctx.fill();
    }
  };
  // permukaan 3D
  const gambar3D = () => {
    ctx.fillStyle = warnaDasar.sea;
    ctx.fillRect(0, 0, lebar, tinggiPeta);
    const G = data.no2[state.y],
      c = Math.cos(state.yaw),
      s = Math.sin(state.yaw),
      k = Math.min(lebar / (lebar < 500 ? 2.15 : 1.85), tinggiPeta / 1.2) * (kamera.k / zoomAwal),
      z = (k * 0.34) / 200;
    const pr = (gx, gy, h) => {
      const u = (gx / KOLOM) * 1.2 - 0.6,
        w = (gy / BARIS) * 1.1 - 0.55,
        x = u * c - w * s,
        y = u * s + w * c;
      return [lebar / 2 + x * k, tinggiPeta * 0.56 + y * k * 0.56 - h * z, y];
    };
    const h = (i, j) => G[Math.min(BARIS - 1, j) * KOLOM + Math.min(KOLOM - 1, i)],
      Q = [];
    for (let j = 0; j < BARIS; j += 2)
      for (let i = 0; i < KOLOM; i += 2) {
        const p = [
          [i, j],
          [i + 2, j],
          [i + 2, j + 2],
          [i, j + 2],
        ].map(([a, b]) => pr(a, b, h(a, b)));
        Q.push([(p[0][2] + p[2][2]) / 2, p, h(i + 1, j + 1), h(i, j) - h(i + 2, j + 2)]);
      }
    Q.sort((a, b) => a[0] - b[0]);
    const T = dicentang('l-thr') ? +el('thr').value : -1;
    for (const [, p, v, sl] of Q) {
      const l = 1 + Math.max(-0.22, Math.min(0.14, sl / 110)),
        q = v < T ? [205, 214, 216] : warnaNO2(v),
        st = `rgb(${q.map((a) => Math.min(255, a * l) | 0)})`;
      ctx.fillStyle = ctx.strokeStyle = st;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      p.forEach((a, i) => (i ? ctx.lineTo(a[0], a[1]) : ctx.moveTo(a[0], a[1])));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    const gp = (lo, la) => {
      const gx = Math.max(0, Math.min(KOLOM, (lo - LON_BARAT) * 100)),
        gy = Math.max(0, Math.min(BARIS, (LAT_UTARA - la) * 100));
      return pr(gx, gy, h(gx | 0, gy | 0) + 1);
    };
    if (dicentang('l-adm')) {
      data.regions.forEach((r, i) => {
        ctx.strokeStyle = i === state.sel ? '#16191c' : '#16191c80';
        ctx.lineWidth = i === state.sel ? 3 : 1;
        r.r.forEach((q) => {
          ctx.beginPath();
          q.forEach((a, n) => {
            const t = gp(...a);
            n ? ctx.lineTo(t[0], t[1]) : ctx.moveTo(t[0], t[1]);
          });
          ctx.stroke();
        });
      });
    }
    if (dicentang('l-lab'))
      [
        ['Jakarta', 106.83, -6.19],
        ['Kota Tangerang', 106.6, -6.17],
        ['Bekasi', 107, -6.27],
        ['Depok', 106.82, -6.4],
        ['Bogor', 106.8, -6.6],
      ].forEach(([n, a, b]) => {
        const p = gp(a, b);
        ctx.strokeStyle = '#16191c';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(p[0], p[1] - 26);
        ctx.stroke();
        tulisLabel(n, p[0], p[1] - 31, 13);
      });
    {
      const a = [
        [0, 0],
        [KOLOM, 0],
        [KOLOM, BARIS],
        [0, BARIS],
      ].reduce((m, p) => (pr(...p, 0)[0] < pr(...m, 0)[0] ? p : m));
      ctx.strokeStyle = '#16191c';
      ctx.lineWidth = 1.6;
      const q = pr(...a, 0),
        t = pr(...a, 200);
      ctx.beginPath();
      ctx.moveTo(q[0], q[1]);
      ctx.lineTo(t[0], t[1]);
      ctx.stroke();
      [0, 100, 200].forEach((v) => {
        const p = pr(...a, v);
        ctx.strokeStyle = '#16191c';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p[0] - 5, p[1]);
        ctx.lineTo(p[0], p[1]);
        ctx.stroke();
        tulisLabel(v + '', p[0] - 9, p[1] + 4, 12, 'right', 600);
      });
      tulisLabel('Kadar NO₂', Math.max(34, t[0]), t[1] - 13, 12, 'center', 650);
    }
    labelTahun(state.y + '', lebar / 2 - 27, 16);
  };
  const gambar = () => {
    frame = 0;
    if (!data || !lebar) return;
    const dpr = devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, lebar, tinggiPeta);
    const m = state.mode,
      v = layarPenuh();
    if (m === 'three') return gambar3D();
    if (m === 'one') {
      gambarLapisan(state.y, v);
      labelTahun(state.y + '', lebar / 2 - 27, 16);
    }
    if (m === 'swipe') {
      const x = lebar * state.sw;
      gambarLapisan(state.a, v, [0, 0, x, tinggiPeta]);
      gambarLapisan(state.b, v, [x, 0, lebar - x, tinggiPeta]);
      const ty = lebar < 700 ? 64 : 16;
      if (x > 90) labelTahun(state.a + '', x - 14, ty, 'right');
      if (lebar - x > 90) labelTahun(state.b + '', x + 14, ty);
    }
    if (m === 'four')
      empatKotak().forEach((q, i) => {
        gambarLapisan(TAHUN[i], q);
        labelTahun(TAHUN[i] + '', q.x + q.w / 2 - 27, q.y + (i < 2 && lebar < 500 ? 62 : 14));
      });
    if (m !== 'four') {
      gambarSkala();
      if (state.tab === 'p') gambarGarisAB();
    }
  };
  const empatKotak = () => {
    const w = (lebar - 3) / 2,
      h = (tinggiPeta - 3) / 2;
    return [0, 1, 2, 3].map((i) => ({ x: (i % 2) * (w + 3), y: (i >> 1) * (h + 3), w, h, f: 0.52 }));
  };
  const gambarUlang = () => {
    frame ||= requestAnimationFrame(gambar);
  };
  const kotakDi = (x, y) =>
    state.mode === 'four'
      ? empatKotak()[(x > lebar / 2 ? 1 : 0) + (y > tinggiPeta / 2 ? 2 : 0)]
      : layarPenuh();
  const resetKamera = () => {
    zoomAwal = Math.min(lebar / 1.26, tinggiPeta / 1.16);
    kamera = { x: 0.6 * RASIO_LON, y: 0.55, k: zoomAwal };
  };
  const perbesar = (f, x = lebar / 2, y = tinggiPeta / 2) => {
    const v = kotakDi(x, y),
      g = keKoordinat(x, y, v),
      k = Math.max(zoomAwal * 0.7, Math.min(zoomAwal * 9, kamera.k * f));
    kamera.k = k;
    const n = keKoordinat(x, y, v);
    kamera.x += keX(g[0]) - keX(n[0]);
    kamera.y += keY(g[1]) - keY(n[1]);
    batasiKamera();
    gambarUlang();
  };
  const batasiKamera = () => {
    kamera.x = Math.max(0, Math.min(1.2, kamera.x));
    kamera.y = Math.max(0, Math.min(1.1, kamera.y));
  };
  // panel
  const tampilLegenda = () => {
    const t = state.mode === 'three';
    el('leg').innerHTML =
      `${t ? 'Kadar NO₂' : 'NO₂'}, µmol/m²<i style="background:linear-gradient(90deg,${PALET[pal].map((c) => `rgb(${c})`)})"></i><div>${[0, 50, 100, 150, '200+'].map((t) => `<span>${t}</span>`).join('')}</div>`;
    el('not').hidden = !t;
  };
  const tampilPosisi = () => {
    const p = state.hover,
      o = el('pos');
    o.hidden = !p || state.mode === 'three';
    if (o.hidden) return;
    const [lo, la] = p,
      ys = state.mode === 'four' ? TAHUN : state.mode === 'one' ? [state.y] : [state.a, state.b],
      i = Math.floor((lo - LON_BARAT) * 100),
      j = Math.floor((LAT_UTARA - la) * 100),
      r = nilaiDi(2019, lo, la) == null ? -1 : mask[j * KOLOM + i],
      vs = ys.map((y) => [y, nilaiDi(y, lo, la)]);
    o.innerHTML = `${r >= 0 ? `<b>${data.regions[r].n}</b><br>` : ''}${vs[0][1] == null ? 'Di luar cakupan data' : vs.map(([y, v]) => `${y}: <b>${v}</b>`).join(', ')}<br><span class="muted">${derajat(la)} LS, ${derajat(lo)} BT</span>`;
  };
  const derajat = (v) =>
    Math.abs(v).toLocaleString('id-ID', { minimumFractionDigits: 3, maximumFractionDigits: 3 }) + '°';
  const tahunAktif = () =>
    state.mode === 'one' || state.mode === 'three' || state.mode === 'four' ? state.y : Math.max(state.a, state.b);
  // mode perbandingan: tahun awal mengikuti pilihan pengguna
  const tahunPembanding = () => (state.mode === 'swipe' ? Math.min(state.a, state.b) : 2019);
  // panel kanan: angka wilayah yang dipilih + peringkat
  const tampilInfo = () => {
    const wil = data.regions[state.sel],
      tahun = tahunAktif(),
      batas = el('thr').value;
    const z = Object.fromEntries(TAHUN.map((k) => [k, hitungWilayah(k, state.sel)]));
    const awal = tahunPembanding();
    const selisih = Math.round((z[tahun].m / z[awal].m - 1) * 100);
    const paling = Math.max(...TAHUN.map((k) => z[k].m));

    let ket = 'Rata-rata ' + tahun;
    if (tahun !== awal) {
      const arah = selisih < 0 ? 'turun' : 'naik';
      ket += selisih ? `, ${arah} ${Math.abs(selisih)}% dibanding ${awal}` : `, sama dengan ${awal}`;
    }

    const batang = TAHUN.map(
      (k) => `
    <div${k === tahun ? ' class="on"' : ''}>
      ${bulat(z[k].m)}<i style="height:${(z[k].m / paling) * 84}px"></i><span>${k}</span>
    </div>`,
    ).join('');

    const luas = z[tahun].h
      ? `<b>${bulat(z[tahun].h)} km²</b> (${bulat(z[tahun].p)}% wilayah) memiliki kadar di atas ${batas} µmol/m²`
      : `Tidak ada wilayah dengan kadar di atas ${batas} µmol/m²`;

    el('info').innerHTML = `
    <div class="hd"><h2>${wil ? wil.n : 'Jabodetabek'}</h2>${wil ? '<button id="all">Semua</button>' : ''}</div>
    <p class="utama"><span class="big">${bulat(z[tahun].m)}</span><span>µmol/m²</span></p>
    <p class="muted">${ket}</p>
    <div class="cols">${batang}</div>
    <p id="area">${luas}</p>`;
    if (wil) el('all').onclick = () => pilihWilayah(-1);

    el('rk').textContent = 'Rata-rata per wilayah, ' + tahun;
    const urut = data.regions.map((r, i) => [i, r.n, hitungWilayah(tahun, i).m]).sort((a, b) => b[2] - a[2]);
    el('rank').innerHTML = urut
      .map(
        ([i, nama, v]) =>
          `<button data-i="${i}" aria-pressed="${i === state.sel}" style="--w:${v / 2}%"><span>${nama}</span><i></i><b>${bulat(v)}</b></button>`,
      )
      .join('');
  };
  const pilihWilayah = (i) => {
    state.sel = i;
    tampilInfo();
    gambarUlang();
  };
  // tombol pilihan tahun di atas peta
  const tombolTahun = () => {
    if (state.mode === 'swipe') {
      const pilihan = (id, terpilih, label) =>
        `<select id="${id}" aria-label="${label}">${TAHUN.map((y) => `<option${y === terpilih ? ' selected' : ''}>${y}</option>`).join('')}</select>`;
      el('time').innerHTML =
        pilihan('ya', state.a, 'Tahun pertama') +
        'dan' +
        pilihan('yb', state.b, 'Tahun kedua');
      el('ya').onchange = (e) => {
        state.a = +e.target.value;
        perbarui();
        el('ya').focus();
      };
      el('yb').onchange = (e) => {
        state.b = +e.target.value;
        perbarui();
        el('yb').focus();
      };
      return;
    }
    el('time').innerHTML = TAHUN.map(
      (y) => `<button data-y="${y}" id="y${y}" aria-pressed="${y === state.y}">${y}</button>`,
    ).join('');
    el('time')
      .querySelectorAll('[data-y]')
      .forEach((tombol) => {
        tombol.onclick = () => {
          state.y = +tombol.dataset.y;
          perbarui();
          el('y' + state.y).focus();
        };
      });
  };
  const perbarui = () => {
    el('modes').innerHTML = Object.entries(MODE)
      .map(([k, t]) => `<button data-m="${k}" id="m-${k}" aria-pressed="${k === state.mode}">${t}</button>`)
      .join('');
    el('sw').hidden = state.mode !== 'swipe';
    el('sw').style.left = state.sw * 100 + '%';
    el('sw').setAttribute('aria-valuenow', Math.round(state.sw * 100));
    tombolTahun();
    tampilLegenda();
    tampilPosisi();
    tampilInfo();
    gambarUlang();
    aturSentuh();
  };
  el('modes').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    state.mode = b.dataset.m;
    resetKamera();
    perbarui();
    el('m-' + state.mode).focus();
  };
  el('rank').onclick = (e) => {
    const b = e.target.closest('button');
    if (b) pilihWilayah(+b.dataset.i === state.sel ? -1 : +b.dataset.i);
  };
  // profil garis
  const nilaiLintasan = (y, t) => {
    const [a, b] = state.P;
    return nilaiDi(y, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
  };
  const panjangLintasan = () =>
    Math.hypot((state.P[1][0] - state.P[0][0]) * 110.7, (state.P[1][1] - state.P[0][1]) * 110.6);
  // grafik nilai NO2 sepanjang garis A-B
  const grafikLintasan = () => {
    const svg = el('prof'),
      w = svg.clientWidth;
    if (!w) return;
    const kiri = 30,
      kanan = w - 4,
      bawah = 250,
      atas = 10,
      n = 90;

    // sumbu Y minimal 200, naik kalau ada nilai lebih besar
    const semua = TAHUN.flatMap((k) => Array.from({ length: n + 1 }, (_, q) => nilaiLintasan(k, q / n) ?? 0));
    const maks = Math.ceil(Math.max(200, ...semua) / 50) * 50;
    const x = (t) => kiri + (kanan - kiri) * t;
    const y = (v) => bawah - ((bawah - atas) * v) / maks;

    let isi = '';
    for (let v = 0; v <= maks; v += 50) {
      isi += `<path d="M${kiri} ${y(v)}H${kanan}" stroke="${v ? '#e3e6e8' : '#a3abb2'}"/>`;
      isi += `<text x="${kiri - 7}" y="${y(v) + 5}" text-anchor="end">${v}</text>`;
    }
    isi += `<text class="k" x="${kiri}" y="274">A</text>`;
    isi += `<text x="${(kiri + kanan) / 2}" y="274" text-anchor="middle">${bulat(panjangLintasan())} km</text>`;
    isi += `<text class="k" x="${kanan}" y="274" text-anchor="end">B</text>`;

    TAHUN.forEach((tahun, i) => {
      let d = '',
        nyambung = false;
      for (let q = 0; q <= n; q++) {
        const v = nilaiLintasan(tahun, q / n);
        if (v == null) {
          nyambung = false;
          continue;
        }
        d += (nyambung ? 'L' : 'M') + x(q / n).toFixed(1) + ' ' + y(v).toFixed(1);
        nyambung = true;
      }
      const putus = i === 2 ? ' stroke-dasharray="5 4"' : '';
      isi += `<path d="${d}" fill="none" stroke="${warnaTahun[i]}" stroke-width="${i % 2 ? 2.5 : 1.8}" stroke-linejoin="round"${putus}/>`;
    });
    if (state.hp != null) isi += `<path d="M${x(state.hp)} ${atas}V${bawah}" stroke="#16191c"/>`;
    svg.innerHTML = isi;

    const legenda = TAHUN.map((k, i) => {
      const warna =
        i === 2 ? `repeating-linear-gradient(90deg,${warnaTahun[i]} 0 5px,#fff 5px 8px)` : warnaTahun[i];
      const nilai = state.hp != null ? ` <b>${nilaiLintasan(k, state.hp) ?? '-'}</b>` : '';
      return `<span><i class="garis" style="background:${warna}"></i>${k}${nilai}</span>`;
    }).join('');
    const jarak =
      state.hp != null
        ? `<p class="muted kecil">${satuDesimal(panjangLintasan() * state.hp)} km dari A</p>`
        : '';
    el('pread').innerHTML = `<div class="key">${legenda}</div>${jarak}`;
  };
  el('prof').onpointermove = (e) => {
    const r = el('prof').getBoundingClientRect();
    state.hp = Math.max(0, Math.min(1, (e.clientX - r.left - 30) / (r.width - 34)));
    grafikLintasan();
    gambarUlang();
  };
  el('prof').onpointerleave = () => {
    state.hp = null;
    grafikLintasan();
    gambarUlang();
  };
  const gantiTab = (t) => {
    state.tab = t;
    for (const k of ['w', 'p']) {
      el('p-' + k).hidden = k !== t;
      el('t-' + k).setAttribute('aria-selected', k === t);
    }
    if (t === 'p' && (state.mode === 'four' || state.mode === 'three')) {
      state.mode = 'one';
      resetKamera();
      perbarui();
    }
    grafikLintasan();
    gambarUlang();
    aturSentuh();
  };
  el('t-w').onclick = () => gantiTab('w');
  el('t-p').onclick = () => gantiTab('p');
  // interaksi peta
  let timerHint;
  const aturSentuh = () => {
    kanvas.style.touchAction =
      state.tab === 'p' && (state.mode === 'one' || state.mode === 'swipe') ? 'none' : 'pan-y';
  };
  const sentuhan = new Map();
  let seret = null,
    jarakGeser = 0,
    pinch = 0,
    titikTengah = [0, 0];
  const posisiMouse = (e) => {
    const r = kanvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  kanvas.onpointerdown = (e) => {
    if (!data) return;
    kanvas.setPointerCapture(e.pointerId);
    const p = posisiMouse(e);
    sentuhan.set(e.pointerId, p);
    jarakGeser = 0;
    seret = 'pan';
    if (state.tab === 'p' && state.mode !== 'four' && state.mode !== 'three')
      state.P.forEach((q, i) => {
        const s = keLayar(...q, layarPenuh());
        if (Math.hypot(s[0] - p[0], s[1] - p[1]) < 26) seret = i;
      });
    if (sentuhan.size === 2) {
      const [a, b] = [...sentuhan.values()];
      pinch = Math.hypot(a[0] - b[0], a[1] - b[1]);
      titikTengah = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    }
  };
  kanvas.onpointermove = (e) => {
    if (!data) return;
    const p = posisiMouse(e),
      q = sentuhan.get(e.pointerId);
    state.hover = keKoordinat(...p, kotakDi(...p));
    if (q) {
      const dx = p[0] - q[0],
        dy = p[1] - q[1];
      sentuhan.set(e.pointerId, p);
      if (sentuhan.size === 2) {
        const [a, b] = [...sentuhan.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const n = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        perbesar(d / pinch, ...n);
        const k = kamera.k * kotakDi(...n).f;
        kamera.x -= (n[0] - titikTengah[0]) / k;
        kamera.y -= (n[1] - titikTengah[1]) / k;
        batasiKamera();
        titikTengah = n;
        pinch = d;
        jarakGeser = 99;
      } else {
        jarakGeser += Math.abs(dx) + Math.abs(dy);
        if (typeof seret === 'number') {
          state.P[seret] = [
            Math.max(LON_BARAT, Math.min(LON_BARAT + 1.199, state.hover[0])),
            Math.max(LAT_UTARA - 1.099, Math.min(LAT_UTARA, state.hover[1])),
          ];
          grafikLintasan();
        } else if (jarakGeser > 4) {
          if (state.mode === 'three') state.yaw += dx * 0.008;
          else {
            const k = kamera.k * kotakDi(...p).f;
            kamera.x -= dx / k;
            kamera.y -= dy / k;
            batasiKamera();
          }
        }
        gambarUlang();
      }
    }
    tampilPosisi();
  };
  const lepasPointer = (e) => {
    if (!sentuhan.delete(e.pointerId)) return;
    if (
      e.type === 'pointerup' &&
      jarakGeser <= 4 &&
      seret === 'pan' &&
      state.mode !== 'three' &&
      state.hover
    ) {
      const [lo, la] = state.hover;
      const v = nilaiDi(2019, lo, la),
        m =
          v == null
            ? -1
            : mask[Math.floor((LAT_UTARA - la) * 100) * KOLOM + Math.floor((lo - LON_BARAT) * 100)];
      pilihWilayah(m === state.sel ? -1 : m);
      if (state.tab !== 'w' && m >= 0) gantiTab('w');
    }
    seret = null;
  };
  kanvas.onpointerup = lepasPointer;
  kanvas.onpointercancel = lepasPointer;
  kanvas.onpointerleave = () => {
    if (!sentuhan.size) {
      state.hover = null;
      tampilPosisi();
    }
  };
  kanvas.addEventListener(
    'wheel',
    (e) => {
      if (!data) return;
      if (!e.ctrlKey && !e.metaKey) {
        el('hint').classList.add('on');
        clearTimeout(timerHint);
        timerHint = setTimeout(() => el('hint').classList.remove('on'), 1200);
        return;
      }
      e.preventDefault();
      perbesar(Math.exp(-e.deltaY * 0.0015), ...posisiMouse(e));
    },
    { passive: false },
  );
  kanvas.onkeydown = (e) => {
    const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (a) {
      e.preventDefault();
      if (state.mode === 'three') state.yaw += a[0] * 0.1;
      else {
        kamera.x += (a[0] * 50) / kamera.k;
        kamera.y += (a[1] * 50) / kamera.k;
        batasiKamera();
      }
      gambarUlang();
    } else if (e.key === '+' || e.key === '=') perbesar(1.3);
    else if (e.key === '-') perbesar(1 / 1.3);
  };
  el('zi').onclick = () => perbesar(1.4);
  el('zo').onclick = () => perbesar(1 / 1.4);
  el('zh').onclick = () => {
    resetKamera();
    state.yaw = -0.5;
    gambarUlang();
  };
  const pembatas = el('sw'),
    geserPembatas = (v) => {
      state.sw = Math.max(0.02, Math.min(0.98, v));
      pembatas.style.left = state.sw * 100 + '%';
      pembatas.setAttribute('aria-valuenow', Math.round(state.sw * 100));
      gambarUlang();
    };
  pembatas.onpointerdown = (e) => pembatas.setPointerCapture(e.pointerId);
  pembatas.onpointermove = (e) => {
    if (pembatas.hasPointerCapture(e.pointerId)) geserPembatas(posisiMouse(e)[0] / lebar);
  };
  pembatas.onkeydown = (e) => {
    const d = { ArrowLeft: -0.03, ArrowRight: 0.03 }[e.key];
    if (d) {
      e.preventDefault();
      geserPembatas(state.sw + d);
    }
  };
  for (const i of ['l-no2', 'l-adm', 'l-lab']) el(i).onchange = gambarUlang;
  el('op').oninput = (e) => {
    el('o-op').textContent = e.target.value + '%';
    gambarUlang();
  };
  el('thr').oninput = (e) => {
    el('o-thr').textContent = e.target.value + ' µmol/m²';
    tampilInfo();
    gambarUlang();
  };
  document.querySelectorAll('[name=pl]').forEach((e) => {
    if (e.checked) pal = +e.value;
    e.onchange = () => {
      pal = +e.value;
      tampilLegenda();
      gambarUlang();
    };
  });
  const isiSlider = (e) => e.style.setProperty('--p', ((e.value - e.min) / (e.max - e.min)) * 100 + '%');
  ['op', 'thr'].forEach((i) => {
    isiSlider(el(i));
    el(i).addEventListener('input', () => isiSlider(el(i)));
  });
  el('l-thr').onchange = (e) => {
    el('thr-w').hidden = !e.target.checked;
    gambarUlang();
  };
  el('thr-w').hidden = !dicentang('l-thr');
  document.addEventListener('pointerdown', (e) => {
    if (!el('ly').contains(e.target)) el('ly').open = false;
  });
  el('ly').onkeydown = (e) => {
    if (e.key === 'Escape') {
      el('ly').open = false;
      el('ly').firstElementChild.focus();
    }
  };
  // analisis
  const tooltip = (e, h) => {
    const t = el('tip');
    t.hidden = !h;
    if (!h) return;
    t.innerHTML = h;
    const w = t.offsetWidth,
      q = t.offsetHeight;
    t.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX + 14)) + 'px';
    t.style.top = (e.clientY + q + 22 > innerHeight ? e.clientY - q - 12 : e.clientY + 16) + 'px';
  };
  const pasangTooltip = (el, f) => {
    el.onpointermove = (e) => {
      const g = e.target.closest('[data-i]');
      tooltip(e, g && f(+g.dataset.i));
    };
    el.onpointerleave = () => tooltip();
  };
  const luasTinggi = (y) => {
    const [, a, b] = data.stats[y].Jabodetabek;
    return [a - b, b];
  };
  // diagram batang luas area NO2 tinggi
  const grafikLuas = () => {
    const svg = el('ar'),
      w = svg.clientWidth;
    if (!w) return;
    const data = TAHUN.map(luasTinggi);
    const bawah = 276,
      atas = 26,
      maks = 2300;
    const tinggiBatang = (v) => ((bawah - atas) * v) / maks;
    const kolom = w / 4,
      lebarBatang = Math.min(72, kolom * 0.6);

    let isi = `<path d="M0 ${bawah}H${w}" stroke="#a3abb2"/>`;
    TAHUN.forEach((tahun, i) => {
      const [sedang, tinggi] = data[i];
      const x = kolom * i + (kolom - lebarBatang) / 2;
      const h1 = tinggiBatang(tinggi),
        h2 = tinggiBatang(sedang);
      const merah = tinggi
        ? `<rect x="${x}" y="${bawah - h1}" width="${lebarBatang}" height="${h1}" fill="var(--red)"/>`
        : '';
      const muda = `<path d="M${x} ${bawah - h1 - (tinggi ? 2 : 0)}v${-h2 + 4}q0-4 4-4h${lebarBatang - 8}q4 0 4 4v${h2 - 4}z" fill="var(--rose)"/>`;

      isi += `<g data-i="${i}">
      <rect x="${kolom * i}" y="0" width="${kolom}" height="${bawah}" fill="transparent"/>
      <g class="b" style="animation-delay:${i * 60}ms">${merah}${muda}</g>
      <text class="k total" x="${x + lebarBatang / 2}" y="${bawah - h1 - h2 - 11}" text-anchor="middle">${bulat(sedang + tinggi)}</text>
      <text x="${x + lebarBatang / 2}" y="${bawah + 24}" text-anchor="middle">${tahun}</text>
    </g>`;
    });
    svg.innerHTML = isi;
    pasangTooltip(
      svg,
      (i) =>
        `<b>${TAHUN[i]}</b><br>Tinggi: ${bulat(data[i][0])} km²<br>Sangat tinggi: ${bulat(data[i][1])} km²`,
    );
  };

  // kalimat ringkasan dan 4 kartu angka di atas
  const tampilRingkasan = () => {
    const rata = TAHUN.map((y) => hitungWilayah(y, -1).m);
    const [sedang, tinggi] = luasTinggi(2026);
    const teratas = data.regions
      .map((r, i) => [r.n, hitungWilayah(2026, i).m])
      .sort((a, b) => b[1] - a[1])[0];

    el('sum').textContent =
      `Rata-rata kadar NO₂ Jabodetabek menurun selama pandemi, dari ${bulat(rata[0])} µmol/m² pada 2019 ` +
      `menjadi ${bulat(rata[1])} µmol/m² pada 2020, lalu meningkat menjadi ${bulat(rata[3])} µmol/m² pada 2026.`;

    const kartu = [
      ['Rata-rata 2026', bulat(rata[3]), 'µmol/m²'],
      ['Kenaikan sejak 2020', '+' + bulat((rata[3] / rata[1] - 1) * 100) + '%', ''],
      ['Luas berkadar tinggi', bulat(sedang + tinggi), 'km²'],
      ['Wilayah tertinggi', bulat(teratas[1]), teratas[0]],
    ];

    el('kpi').innerHTML = kartu
      .map(
        ([judul, nilai, satuan]) =>
          `<div class="card"><dt>${judul}</dt><dd>${nilai} <small>${satuan}</small></dd></div>`,
      )
      .join('');
  };

  // gerak saat digulir dan penanda menu
  const animasiScroll = () => {
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches || !('IntersectionObserver' in window),
      R = [...document.querySelectorAll('.rv')];
    if (calm) R.forEach((e) => e.classList.remove('rv'));
    else {
      const io = new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            if (!e.isIntersecting) return;
            io.unobserve(e.target);
            e.target.classList.add('in');
            const c = [...e.target.querySelectorAll('svg.ch,.bs')];
            c.forEach((x) => x.classList.add('go'));
            setTimeout(() => {
              e.target.classList.remove('rv', 'in');
              c.forEach((x) => x.classList.remove('go'));
            }, 1500);
          }),
        { rootMargin: '0px 0px -8% 0px' },
      );
      R.forEach((e) => io.observe(e));
    }
    const L = [...document.querySelectorAll('nav a')],
      T = L.map((a) => document.querySelector(a.hash));
    const spy = () => {
      let k = 0;
      T.forEach((t, i) => {
        if (t.getBoundingClientRect().top < innerHeight * 0.4) k = i;
      });
      if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) k = T.length - 1;
      L.forEach((a, i) => {
        if ((i === k) === a.hasAttribute('aria-current')) return;
        if (i === k) {
          a.setAttribute('aria-current', 'true');
          const n = a.parentNode;
          if (n.scrollWidth > n.clientWidth) n.scrollTo({ left: a.offsetLeft - n.offsetLeft - 40 });
        } else a.removeAttribute('aria-current');
      });
    };
    addEventListener('scroll', spy, { passive: true });
    spy();
  };
  // langkah per pembaca
  const IKON = {
    bus: 'M5 4h14v12H5zM5 10h14M8 16v3M16 16v3M8.5 13h.01M15.5 13h.01',
    walk: 'M13 4.5a1 1 0 1 0 .01 0M10 21l2-6-2-3 1-4 3 2 2 1M12 15l3 6M9 9l-2 3',
    ev: 'M4 15v-3l2-5h9l3 5v3zM7 18a1.5 1.5 0 1 0 .01 0M15 18a1.5 1.5 0 1 0 .01 0M11 8l-1.5 3h3L11 14',
    zone: 'M12 21s6-5.5 6-10a6 6 0 1 0-12 0c0 4.500 6 10 6 10zM12 9a2 2 0 1 0 .01 0',
    truck: 'M3 6h11v10H3zM14 10h4l3 3v3h-7zM7 19a1.5 1.5 0 1 0 .01 0M17 19a1.5 1.500 0 1 0 .01 0',
    fab: 'M4 20V10l5 3v-3l5 3V5h4v15zM8 17h.01M12 17h.01M16 17h.01',
    bolt: 'M13 3L6 13h5l-1 8 7-10h-5z',
    clock: 'M12 4a8 8 0 1 0 .01 0M12 8v4l3 2',
    eye: 'M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM12 10a2 2 0 1 0 .01 0',
    sat: 'M4 6h16v12H4zM4 14l4-4 4 4 3-3 5 5',
    wind: 'M3 9h11a2.500 2.500 0 1 0-2.500-2.500M3 13h15a2.500 2.500 0 1 1-2.500 2.500M3 17h7',
    car: 'M4 16v-4l2-5h12l2 5v4zM4 12h16M7 16v2M17 16v2',
  };
  const SARAN = [
    [
      'Masyarakat',
      [
        [
          'bus',
          'Gunakan transportasi umum',
          'Pilih KRL, MRT, LRT, atau Transjakarta untuk perjalanan sehari-hari.',
        ],
        [
          'walk',
          'Kurangi kendaraan pribadi',
          'Biasakan berjalan kaki atau bersepeda untuk perjalanan jarak dekat.',
        ],
        [
          'ev',
          'Beralih ke kendaraan listrik',
          'Pertimbangkan kendaraan listrik saat akan mengganti kendaraan lama.',
          'kom',
          'Alexander, 2023',
        ],
      ],
    ],
    [
      'Pemerintah',
      [
        [
          'walk',
          'Perluas Car Free Day',
          'Selenggarakan hari bebas kendaraan secara rutin di lebih banyak kota.',
          'ant',
          'ANTARA, 2026',
        ],
        [
          'bus',
          'Tambah armada bus listrik',
          'Perluas layanan bus listrik hingga menjangkau kota-kota penyangga Jakarta.',
          'kom',
          'Alexander, 2023',
        ],
        [
          'truck',
          'Kendalikan emisi truk',
          'Perketat pengawasan truk sebagai penyumbang emisi terbesar di sektor transportasi.',
          'kom2',
          'Kompas.com, 2024',
        ],
      ],
    ],
    [
      'Industri',
      [
        [
          'fab',
          'Pantau emisi cerobong',
          'Lakukan pemeriksaan cerobong secara berkala agar emisi tetap terkendali.',
        ],
        [
          'truck',
          'Uji emisi armada',
          'Uji emisi kendaraan operasional dan ganti armada lama secara bertahap.',
        ],
        [
          'bolt',
          'Gunakan listrik rendah emisi',
          'Kurangi ketergantungan pada PLTU batu bara yang menghasilkan NO₂.',
          'gre',
          'Greenpeace Indonesia, 2021',
        ],
      ],
    ],
  ];

  el('lt').innerHTML = SARAN.map(
    ([n], i) => `<button role="tab" id="lt${i}" aria-controls="lb">${n}</button>`,
  ).join('');
  const tampilSaran = (k, f) => {
    [...el('lt').children].forEach((b, i) => {
      b.setAttribute('aria-selected', i === k);
      b.tabIndex = i === k ? 0 : -1;
      if (f && i === k) b.focus();
    });
    el('lb').setAttribute('aria-labelledby', 'lt' + k);
    el('lb').innerHTML = SARAN[k][1]
      .map(
        ([ic, t, d, id, c]) =>
          `<div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IKON[ic]}"/></svg><h3>${t}</h3><p>${d}${id ? ` <a class="ct" href="#d-${id}">(${c})</a>` : ''}</p></div>`,
      )
      .join('');
  };
  el('lt').onclick = (e) => {
    const b = e.target.closest('button');
    if (b) tampilSaran([...el('lt').children].indexOf(b));
  };
  el('lt').onkeydown = (e) => {
    const d = { ArrowLeft: SARAN.length - 1, ArrowRight: 1 }[e.key];
    if (d) {
      e.preventDefault();
      tampilSaran(([...el('lt').children].indexOf(document.activeElement) + d) % SARAN.length, 1);
    }
  };
  tampilSaran(0);
  document.querySelectorAll('.up').forEach(
    (a) =>
      (a.onclick = (e) => {
        e.preventDefault();
        scrollTo({
          top: 0,
          behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth',
        });
      }),
  );
  // tombol unduh (di claude.ai harus lewat izin downloads)
  document.querySelectorAll('[data-unduh]').forEach((link) => {
    link.onclick = async (e) => {
      if (!window.claude?.use) return; // di web biasa pakai link saja
      e.preventDefault();
      const downloads = await window.claude.use('downloads');
      const status = el('status-unduh');
      if (!downloads) {
        status.textContent = 'Unduhan tidak tersedia di tampilan ini.';
        return;
      }
      try {
        const isi = await (await fetch(link.getAttribute('href'))).blob();
        await downloads.save({ filename: link.dataset.unduh, data: isi });
        status.textContent = '';
      } catch (err) {
        if (err.code !== 'declined') status.textContent = 'Gagal mengunduh, coba lagi.';
      }
    };
  });
  animasiScroll();
  const ukurUlang = () => {
    const r = el('map').getBoundingClientRect(),
      d = devicePixelRatio || 1;
    if (r.width === lebar && r.height === tinggiPeta) return;
    const was = kamera && kamera.k / zoomAwal;
    lebar = r.width;
    tinggiPeta = r.height;
    kanvas.width = lebar * d;
    kanvas.height = tinggiPeta * d;
    if (!kamera || Math.abs(was - 1) < 0.01) resetKamera();
    else zoomAwal = Math.min(lebar / 1.26, tinggiPeta / 1.16);
    gambarUlang();
  };
  fetch('data.json')
    .then((r) => r.json())
    .then((d) => {
      data = d;
      for (const y of TAHUN) data.no2[y] = data.no2[y].flat();
      mask = data.mask.flat();
      pathWilayah = data.regions.map((r) => buatPath(r.r));
      pathLain = buatPath(data.other);
      ukurUlang();
      el('load').hidden = true;
      tampilRingkasan();
      ukurUlang();
      perbarui();
      grafikLuas();
      const ro = new ResizeObserver(() => {
        ukurUlang();
        grafikLintasan();
        grafikLuas();
      });
      ro.observe(el('map'));
      ro.observe(el('ar'));
      document.fonts?.load('700 13px Hanken').then(gambarUlang);
    })
    .catch(
      () =>
        (el('load').textContent =
          'Peta gagal dimuat. Periksa koneksi internet, kemudian muat ulang halaman.'),
    );
}
