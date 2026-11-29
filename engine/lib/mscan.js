"use strict";
/* v150 MOBILE BARCODE SCANNER (receiver).
   A small web server that runs inside MEGA ERP on the POS computer ONLY when the owner turns it ON
   (Settings > Mobile Scanner). The phone opens the page of this server, scans with its camera and sends the barcode
   here; the barcode is handed to the POS page (engine\preload.js -> pharmacy-erp.html) and the answer goes back to the phone.
   One port serves BOTH http:// (for other scanner apps that send a barcode as a web request) and https:// (needed by the
   phone camera). No data of the software is ever sent to the phone except the medicine name, price and stock of the scanned barcode. */
const http = require("http"), https = require("https"), net = require("net"), crypto = require("crypto"),
  fs = require("fs"), path = require("path"), os = require("os");

/* ---------- self-signed certificate (EC P-256), made by this file, no extra package ---------- */
const der = (tag, ...parts) => {
  const body = Buffer.concat(parts);
  let len;
  if (body.length < 128) len = Buffer.from([body.length]);
  else { const b = []; let n = body.length; while (n) { b.unshift(n & 255); n >>= 8 } len = Buffer.from([0x80 | b.length, ...b]) }
  return Buffer.concat([Buffer.from([tag]), len, body]);
};
const seq = (...p) => der(0x30, ...p);
const oid = s => {
  const a = s.split(".").map(Number), b = [a[0] * 40 + a[1]];
  for (let i = 2; i < a.length; i++) { let v = a[i]; const t = [v & 127]; v = Math.floor(v / 128); while (v) { t.unshift(128 | (v & 127)); v = Math.floor(v / 128) } b.push(...t) }
  return der(0x06, Buffer.from(b));
};
const utc = d => { const z = n => String(n).padStart(2, "0"); return der(0x17, Buffer.from(z(d.getUTCFullYear() % 100) + z(d.getUTCMonth() + 1) + z(d.getUTCDate()) + z(d.getUTCHours()) + z(d.getUTCMinutes()) + z(d.getUTCSeconds()) + "Z")) };
const name = cn => seq(der(0x31, seq(oid("2.5.4.3"), der(0x0c, Buffer.from(cn)))));
const ext = (id, critical, val) => seq(oid(id), ...(critical ? [der(0x01, Buffer.from([0xff]))] : []), der(0x04, val));
const pem = (label, buf) => "-----BEGIN " + label + "-----\n" + buf.toString("base64").replace(/(.{64})/g, "$1\n").replace(/\n$/, "") + "\n-----END " + label + "-----\n";

function makeCert(ips, days) {
  const kp = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const spki = kp.publicKey.export({ type: "spki", format: "der" });
  const serial = crypto.randomBytes(16); serial[0] &= 0x7f; if (!serial[0]) serial[0] = 1;
  const from = new Date(Date.now() - 864e5), to = new Date(Date.now() + days * 864e5);
  const san = seq(der(0x82, Buffer.from("mega-erp.local")), ...ips.map(ip => der(0x87, Buffer.from(ip.split(".").map(Number)))));
  const sigAlg = seq(oid("1.2.840.10045.4.3.2"));
  const tbs = seq(
    der(0xa0, der(0x02, Buffer.from([2]))), der(0x02, serial), sigAlg, name("MEGA ERP Scanner"),
    seq(utc(from), utc(to)), name("MEGA ERP Scanner"), spki,
    der(0xa3, seq(
      ext("2.5.29.19", true, seq()),
      ext("2.5.29.15", true, Buffer.from([0x03, 0x02, 0x07, 0x80])),
      ext("2.5.29.37", false, seq(oid("1.3.6.1.5.5.7.3.1"))),
      ext("2.5.29.17", false, san))));
  const sig = crypto.sign("sha256", tbs, { key: kp.privateKey, dsaEncoding: "der" });
  const cert = seq(tbs, sigAlg, der(0x03, Buffer.concat([Buffer.from([0]), sig])));
  return { key: kp.privateKey.export({ type: "pkcs8", format: "pem" }), cert: pem("CERTIFICATE", cert), notAfter: to.getTime() };
}

/* ---------- helpers ---------- */
function lanIps() {
  const out = [], n = os.networkInterfaces();
  Object.keys(n).forEach(k => (n[k] || []).forEach(o => { if (o.family === "IPv4" && !o.internal) out.push(o.address) }));
  const rank = ip => /^192\.168\./.test(ip) ? 0 : /^10\./.test(ip) ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : /^169\.254\./.test(ip) ? 9 : 5;
  return out.sort((a, b) => rank(a) - rank(b));
}
const cleanCode = s => String(s == null ? "" : s).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, "").trim().slice(0, 64);
const eq = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y) };

/* ---------- manager ---------- */
function create(opts) {
  const dir = opts.dir, cfgF = path.join(dir, "mscan.json"), certDir = path.join(dir, "mscan-cert");
  const log = m => { try { opts.log && opts.log(m) } catch (e) { } };
  let cfg = { on: false, port: 8780, code: "" };
  try { Object.assign(cfg, JSON.parse(fs.readFileSync(cfgF, "utf8"))) } catch (e) { }
  cfg.port = +cfg.port || 8780;
  if (!/^\d{6}$/.test(String(cfg.code))) cfg.code = String(crypto.randomInt(100000, 1000000));
  const save = () => { try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(cfgF, JSON.stringify(cfg)) } catch (e) { } };
  save();

  let raw = null, httpSrv = null, httpsSrv = null, err = "", ipsAtStart = [];
  const socks = new Set(), phones = new Map(), fails = new Map();
  let page = null;
  const readPage = () => { try { page = fs.readFileSync(path.join(__dirname, "mscan.html")) } catch (e) { page = Buffer.from("<h3>Scanner page file is missing (engine\\lib\\mscan.html).</h3>") } };
  const vendor = f => { try { return fs.readFileSync(path.join(__dirname, "vendor", f)) } catch (e) { return null } };

  function tls() {
    const ips = lanIps(), key = path.join(certDir, "key.pem"), crt = path.join(certDir, "cert.pem"), meta = path.join(certDir, "meta.json");
    try {
      const m = JSON.parse(fs.readFileSync(meta, "utf8"));
      if (m.ips === ips.join(",") && m.notAfter - Date.now() > 30 * 864e5)
        return { key: fs.readFileSync(key, "utf8"), cert: fs.readFileSync(crt, "utf8") };
    } catch (e) { }
    const c = makeCert(ips, 790);
    try { fs.mkdirSync(certDir, { recursive: true }); fs.writeFileSync(key, c.key); fs.writeFileSync(crt, c.cert); fs.writeFileSync(meta, JSON.stringify({ ips: ips.join(","), notAfter: c.notAfter })) } catch (e) { }
    return { key: c.key, cert: c.cert };
  }

  function json(res, st, o) {
    res.writeHead(st, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type,X-Code", "Access-Control-Allow-Methods": "GET,POST,OPTIONS" });
    res.end(JSON.stringify(o));
  }

  function handle(req, res) {
    const ip = String(req.socket.remoteAddress || "").replace(/^::ffff:/, "");
    let u; try { u = new URL(req.url, "http://x") } catch (e) { return json(res, 400, { error: "url" }) }
    const p = u.pathname;
    if (req.method === "OPTIONS") return json(res, 204, {});
    if (p === "/" || p === "/index.html") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
      return res.end(page);
    }
    if (p === "/z.js") {
      const z = vendor("zxing.min.js");
      if (!z) return json(res, 404, { error: "missing" });
      res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "max-age=86400" });
      return res.end(z);
    }
    if (p === "/favicon.ico") { res.writeHead(204); return res.end() }
    if (p !== "/ping" && p !== "/scan") return json(res, 404, { error: "not found" });

    const body = [];
    let size = 0;
    req.on("data", c => { size += c.length; if (size > 4096) { req.destroy(); return } body.push(c) });
    req.on("end", () => {
      let bj = null, bt = "";
      const txt = Buffer.concat(body).toString("utf8");
      if (txt) { try { const j = JSON.parse(txt); if (j && typeof j === "object") bj = j; else bt = txt } catch (e) { bt = txt } }
      const code = (bj && bj.c) || u.searchParams.get("c") || req.headers["x-code"] || "";
      const f = fails.get(ip) || { n: 0, t: 0 };
      if (f.n >= 15 && Date.now() - f.t < 60000) return json(res, 429, { error: "too many wrong codes, wait one minute" });
      if (!eq(code, cfg.code)) { fails.set(ip, { n: (Date.now() - f.t > 60000 ? 0 : f.n) + 1, t: Date.now() }); return json(res, 401, { error: "code", message: "Wrong pairing code. Scan the QR code on the computer again." }) }
      fails.delete(ip);
      phones.set(ip, { t: Date.now(), ua: String(req.headers["user-agent"] || "").slice(0, 120) });
      if (p === "/ping") return json(res, 200, { ok: true, app: "MEGA ERP", ready: true });
      let bc = (bj && (bj.b != null ? bj.b : bj.barcode)) || u.searchParams.get("b") || u.searchParams.get("barcode") || bt;
      bc = cleanCode(bc);
      if (!bc) return json(res, 400, { ok: false, status: "error", message: "No barcode received." });
      Promise.resolve(opts.onScan(bc, { ip: ip, secure: !!req.socket.encrypted, more: !!(bj && bj.m) })).then(r => json(res, 200, Object.assign({ ok: true, code: bc }, r || {})))
        .catch(e => json(res, 200, { ok: false, code: bc, status: "error", message: String(e && e.message || e) }));
    });
  }

  function start() {
    if (raw) return info();
    err = "";
    readPage();
    ipsAtStart = lanIps();
    try {
      const t = tls();
      httpSrv = http.createServer(handle);
      httpsSrv = https.createServer({ key: t.key, cert: t.cert }, handle);
      [httpSrv, httpsSrv].forEach(s => { s.on("clientError", (e, so) => { try { so.destroy() } catch (x) { } }); s.headersTimeout = 15000; s.requestTimeout = 15000 });
      raw = net.createServer(so => {
        socks.add(so); so.on("close", () => socks.delete(so)); so.on("error", () => { });
        so.setTimeout(30000, () => so.destroy());
        so.once("data", buf => {
          so.pause(); so.unshift(buf);
          (buf[0] === 0x16 ? httpsSrv : httpSrv).emit("connection", so);
          process.nextTick(() => so.resume());
        });
      });
      raw.on("error", e => {
        err = e && e.code === "EADDRINUSE" ? "Port " + cfg.port + " is already used by another program." : String(e && e.message || e);
        log("mscan error: " + err);
        try { raw && raw.close() } catch (x) { }
        raw = null;
      });
      raw.listen(cfg.port, "0.0.0.0", () => log("mscan listening on " + cfg.port));
    } catch (e) { err = String(e && e.message || e); raw = null; log("mscan start failed: " + err) }
    return info();
  }

  function stop() {
    try { raw && raw.close() } catch (e) { }
    socks.forEach(s => { try { s.destroy() } catch (e) { } });
    socks.clear(); raw = null; httpSrv = null; httpsSrv = null; phones.clear();
    return info();
  }

  function info() {
    const ips = lanIps(), urls = ips.map(ip => "https://" + ip + ":" + cfg.port + "/?c=" + cfg.code);
    let qrs = [];
    if (raw) { try { const qrcode = require("./vendor/qrcode.js"); qrs = urls.slice(0, 4).map(u => { const q = qrcode(0, "M"); q.addData(u); q.make(); return q.createSvgTag(5, 2) }) } catch (e) { } }
    const now = Date.now();
    return {
      on: !!cfg.on, running: !!raw, error: err, port: cfg.port, code: cfg.code, ips: ips, urls: urls, qrs: qrs,
      httpUrls: ips.map(ip => "http://" + ip + ":" + cfg.port + "/scan?c=" + cfg.code + "&b=BARCODE"),
      phones: Array.from(phones.entries()).filter(e => now - e[1].t < 15000).map(e => ({ ip: e[0], ago: Math.round((now - e[1].t) / 1000), ua: e[1].ua }))
    };
  }

  return {
    start, stop, info,
    setOn(on) { cfg.on = !!on; save(); return on ? start() : stop() },
    newCode() { cfg.code = String(crypto.randomInt(100000, 1000000)); save(); phones.clear(); return info() },
    setPort(p) { p = Math.floor(+p); if (!(p >= 1024 && p <= 65535)) return Object.assign(info(), { error: "Port must be between 1024 and 65535." }); const was = !!raw; stop(); cfg.port = p; save(); return was ? start() : info() },
    isOn: () => !!cfg.on, port: () => cfg.port
  };
}

module.exports = { create, makeCert, lanIps };
