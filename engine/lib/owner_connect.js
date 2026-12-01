"use strict";
/* v156 CONNECT MOBILE APP (MEGA ERP Owner phone app).
   Gives the software window the connection details of this MAIN computer (port, pairing code, network addresses) and draws a QR code.
   The phone app scans that QR code and connects by itself. Read-only: nothing here changes data, stock, bills or settings.
   Used by engine\main.js. Page: Settings > Connect Mobile App. */
module.exports = function (env) {
  const { ipcMain, getWin, getCfg, getIps } = env;
  const fromMain = e => { const w = getWin(); return !!(w && !w.isDestroyed() && e && e.sender === w.webContents) };

  ipcMain.handle("oc-info", e => {
    if (!fromMain(e)) return null;
    const c = getCfg() || {};
    let ips = [];
    try { ips = (getIps() || []).slice(0, 8) } catch (x) { }
    return { mode: c.mode || "single", port: c.port || 8765, code: String(c.code || ""), ips };
  });

  ipcMain.handle("oc-qr", (e, text) => {
    if (!fromMain(e)) return "";
    text = String(text || "");
    if (!text || text.length > 500) return "";
    try {
      const q = require("./vendor/qrcode.js")(0, "M");
      q.addData(text); q.make();
      return q.createSvgTag(5, 2);
    } catch (x) { return "" }
  });
};
