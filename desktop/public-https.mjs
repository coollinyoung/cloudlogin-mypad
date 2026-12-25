// 正式教室不提供 IP 備援憑證。
// Use Node's bundled trust store only, even if a system/extra local CA was installed.
import { constants, X509Certificate } from "node:crypto";
import { createSecureContext, rootCertificates } from "node:tls";
import { privateIP, classroomPublic, trialName } from "../pilot/address.mjs";

const isrgRoots = rootCertificates.filter(pem => {
  const { subject } = new X509Certificate(pem);
  return /^C=US\nO=Internet Security Research Group\nCN=ISRG Root X[12]$/.test(subject)
    || /^C=US\nO=ISRG\nCN=Root Y[ER]$/.test(subject);
});

export function publicRoots(leaf) {
  if (!isrgRoots.length || !leaf.issuer.split("\n").includes("O=Let's Encrypt"))
    throw Error("需要有效的 Let’s Encrypt 公開憑證。");
  return [...isrgRoots];
}

export function requireDedicated(mode, managed, row, desktop) {
  if (mode !== "dynv6" || managed !== false)
    throw Error("僅支援 Let’s Encrypt 專屬網址。請重新開啟啟動器。");
  if (!desktop) throw Error("請先核對原教師主機設定。已保留原有設定與資料。");
  if (!row || row.restricted || row.hotspot || !(privateIP(row.ip) || (row.publicAddress === true && classroomPublic(row.ip))))
    throw Error("專屬網址需要實體 Wi-Fi 或有線網卡的公網或私有 IPv4 位址。");
}

export function publicTLS(initial) {
  // On TLS 1.2, resuming a ticket can omit socket.servername on Node.
  // Require a fresh SNI handshake for each new socket. HTTP keep-alive still works.
  const secureOptions = constants.SSL_OP_NO_TICKET;
  const name = initial.info.name;
  let context, expiry;
  function replace({ info, material }) {
    if (!trialName(name) || info.name !== name || !info.publicTLS ||
        !Number.isFinite(info.expiry) || info.expiry <= Date.now())
      throw Error("專屬網址或公開憑證已變更，請重新啟動。");
    const leaf = new X509Certificate(material.cert);
    if (leaf.fingerprint256 !== info.fingerprint || Date.parse(leaf.validTo) !== info.expiry ||
        !leaf.checkHost(name, {subject:"never",wildcards:false}))
      throw Error("專屬網址憑證核對失敗。");
    context = createSecureContext({ secureOptions, cert:material.cert, key:material.key, minVersion:"TLSv1.2" });
    expiry = info.expiry;
  }
  replace(initial);
  return {
    options: {
      secureOptions,
      minVersion: "TLSv1.2",
      SNICallback(servername, done) {
        if (servername !== name || Date.now() >= expiry)
          return done(Error("專屬網址或憑證無效。"));
        done(null, context);
      }
    },
    replace
  };
}

// Keep the hostname requirement on every HTTP request, including resumed TLS sessions.
export function publicClassroom(room, info, onLocalEntry) {
  const authority = new URL(info.origin).host;
  return {...room, middleware(req, res, next) {
    if (req.headers.host !== authority || req.socket.servername !== info.name || Date.now() >= info.expiry)
      return res.status(403).end();
    if (onLocalEntry && info.ip && req.method === "POST" && req.originalUrl === "/class" &&
        req.socket.remoteAddress?.replace(/^::ffff:/, "") === info.ip) {
      res.once("finish", () => {
        if (res.statusCode === 204) onLocalEntry();
      });
    }
    return room.middleware(req,res,next);
  }};
}
