import forge from "node-forge";
import { randomBytes, X509Certificate, createPrivateKey } from "node:crypto";
import { isIPv4 } from "node:net";
const pki = forge.pki;
const pair = () =>
  new Promise((resolve, reject) =>
    pki.rsa.generateKeyPair({ bits: 2048, e: 65537 }, (err, keys) =>
      err ? reject(err) : resolve(keys),
    ),
  );
const serial = () => "01" + randomBytes(16).toString("hex");
export async function issue(ip, managed = false) {
  // 根憑證供裝置信任，伺服器憑證對應所選 IP。只交付公開憑證，私鑰必須留在教師主機。
  if (!isIPv4(ip)) throw Error("需要有效的 IPv4 位址。");
  const [signer, server] = await Promise.all([pair(), pair()]);
  const name = "MyPad School CA " + randomBytes(6).toString("hex").toUpperCase();
  function make(keys, subject) {
    const cert = pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = serial();
    cert.validity.notBefore = new Date(Date.now() - 300000);
    cert.validity.notAfter = new Date(
      Date.now() + (managed ? 180 : 14) * 86400000,
    );
    cert.setSubject([{ name: "commonName", value: subject }]);
    cert.setIssuer([{ name: "commonName", value: name }]);
    return cert;
  }
  const root = make(signer, name);
  root.setExtensions([
    {
      name: "basicConstraints",
      cA: true,
      critical: true,
      pathLenConstraint: 0,
    },
    { name: "keyUsage", critical: true, keyCertSign: true, cRLSign: true },
    { name: "subjectKeyIdentifier" },
  ]);
  root.sign(signer.privateKey, forge.md.sha256.create());
  const leaf = make(server, ip);
  leaf.validity.notAfter = root.validity.notAfter;
  leaf.setExtensions([
    { name: "basicConstraints", critical: true, cA: false },
    {
      name: "keyUsage",
      critical: true,
      digitalSignature: true,
      keyEncipherment: true,
    },
    { name: "extKeyUsage", serverAuth: true },
    { name: "subjectAltName", altNames: [{ type: 7, ip }] },
    { name: "subjectKeyIdentifier" },
    {
      name: "authorityKeyIdentifier",
      keyIdentifier: root.generateSubjectKeyIdentifier().getBytes(),
    },
  ]);
  leaf.sign(signer.privateKey, forge.md.sha256.create());
  // Only the restricted leaf key is serialized. No CA signing key is kept.
  return {
    ip,
    name,
    ca: pki.certificateToPem(root),
    cert: pki.certificateToPem(leaf),
    key: pki.privateKeyToPem(server.privateKey),
  };
}
export function inspect(data, ip) {
  // 重用前再次核對位址與有效性。網卡換址後，即使檔案可讀也不能直接沿用先前的身分。
  const ca = new X509Certificate(data.ca),
    leaf = new X509Certificate(data.cert);
  if (
    !ca.ca ||
    leaf.ca ||
    data.ip !== ip ||
    ca.subject !== "CN=" + data.name ||
    !leaf.checkIP(ip) ||
    !leaf.verify(ca.publicKey) ||
    !ca.verify(ca.publicKey) ||
    !leaf.checkPrivateKey(createPrivateKey(data.key)) ||
    Date.parse(leaf.validTo) < Date.now() + 600000
  )
    throw Error("MyPad 憑證已過期或不符合目前 IP。");
  return {
    name: data.name,
    der: ca.raw.toString("base64"),
    fingerprint: ca.fingerprint256,
    expiry: Date.parse(leaf.validTo),
  };
}
