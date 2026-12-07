"use strict";
/* v150 MOBILE SCANNER - glue between engine\lib\mscan.js (the phone receiver) and the POS window.
   Used by engine\main.js. Nothing here touches the data, the stock or the bills: it only hands a barcode text to the POS page
   and returns the page's answer (medicine name, price, stock, added / not registered) to the phone. */
module.exports = function (env) {
  const { app, ipcMain, getWin, isReady, dataDir, fs, path, execFile, execFileSync } = env;
  const RULE = "MEGA ERP Mobile Scanner USB";
  let mgr = null, seq = 0;
  const pend = new Map();

  const log = m => {
    try {
      const f = path.join(dataDir, "mscan.log");
      let o = "";
      try { o = fs.readFileSync(f, "utf8") } catch (e) { }
      o += new Date().toISOString().replace("T", " ").slice(0, 19) + "  " + m + "\n";
      if (o.length > 60000) o = o.slice(-30000);
      fs.writeFileSync(f, o);
    } catch (e) { }
  };

  function onScan(code, meta) {
    return new Promise(resolve => {
      const w = getWin();
      if (!w || w.isDestroyed() || !isReady()) return resolve({ status: "busy", message: "MEGA ERP is not ready yet. Try again in a moment." });
      const id = ++seq;
      const to = setTimeout(() => { pend.delete(id); resolve({ status: "busy", message: "No answer from the software. Check the computer screen." }) }, 9000);
      pend.set(id, r => { clearTimeout(to); resolve(r) });
      try { w.webContents.send("mscan-scan", id, code, meta || {}) } catch (e) { clearTimeout(to); pend.delete(id); resolve({ status: "error", message: "Could not reach the software window." }) }
    });
  }

  const get = () => mgr || (mgr = require("./mscan").create({ dir: dataDir, log, onScan }));
  const fromMain = e => { const w = getWin(); return !!(w && !w.isDestroyed() && e && e.sender === w.webContents) };

  /* Windows firewall: one rule for the scanner port, only for computers of the same network (asks Windows permission once) */
  function firewall(port) {
    if (process.platform !== "win32") return;
    try {
      let have = false;
      try {
        const out = execFileSync("netsh", ["advfirewall", "firewall", "show", "rule", "name=" + RULE], { encoding: "utf8", windowsHide: true, timeout: 8000 });
        have = new RegExp("(LocalPort|Local Port)\\s*:\\s*" + port + "\\b", "i").test(out);
      } catch (e) { have = false }
      if (have) return;
      const cmd = 'netsh advfirewall firewall delete rule name="' + RULE + '" & netsh advfirewall firewall add rule name="' + RULE + '" dir=in action=allow protocol=TCP localport=' + port + " profile=any remoteip=localsubnet,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,169.254.0.0/16";
      execFile("powershell", ["-NoProfile", "-Command", "Start-Process cmd -Verb RunAs -WindowStyle Hidden -ArgumentList '/c " + cmd.replace(/'/g, "''") + "'"], () => { });
      log("firewall rule requested for port " + port);
    } catch (e) { log("firewall: " + (e && e.message || e)) }
  }

  ipcMain.on("mscan-result", (e, id, r) => {
    if (!fromMain(e)) return;
    const f = pend.get(id);
    if (f) { pend.delete(id); f(r && typeof r === "object" ? r : { status: "error", message: "Bad answer from the software." }) }
  });
  ipcMain.handle("mscan-info", e => fromMain(e) ? get().info() : null);
  ipcMain.handle("mscan-set", (e, o) => {
    if (!fromMain(e)) return null;
    o = o || {};
    const m = get();
    let i = m.info();
    if (o.newCode) i = m.newCode();
    if (o.port != null && +o.port !== m.port()) i = m.setPort(o.port);
    if (o.on != null) {
      if (o.on) firewall(m.port());
      i = m.setOn(!!o.on);
      log("scanner " + (o.on ? "ON" : "OFF") + " port " + m.port() + (i.error ? " error: " + i.error : ""));
    } else if (o.port != null && m.isOn()) firewall(m.port());
    return i;
  });

  app.whenReady().then(() => {
    setTimeout(() => { try { if (get().isOn()) { const m = get(); firewall(m.port()); const i = m.start(); log("auto start " + (i.running ? "ok" : "failed: " + i.error)) } } catch (e) { log("auto start: " + (e && e.message || e)) } }, 3000);
  });
  app.on("before-quit", () => { try { mgr && mgr.stop() } catch (e) { } });
  return { get };
};
