import { isIPv4, BlockList } from "node:net";
// The host listens on a single private interface. Limit incoming peers separately.
export function allowedClients(ip, cidrs = "") {
  // 從教師網卡推算可連線範圍。指定單一平板是額外限制，不能當成整班使用的必要設定。
  const addresses = new BlockList();
  addresses.addAddress(ip);
  if (ip !== "127.0.0.1") {
    if (!cidrs.trim())
      throw Error("請用 LAB_CLIENT_CIDRS 指定已核准的教學網段。");
    for (const range of cidrs.split(",")) {
      const [network, size, ...rest] = range.trim().split("/");
      const min = network.startsWith("10.")
        ? 8
        : network.startsWith("192.168.")
          ? 16
          : /^172\.(1[6-9]|2\d|3[01])\./.test(network)
            ? 12
            : 33;
      if (
        rest.length ||
        !isIPv4(network) ||
        !/^\d{1,2}$/.test(size) ||
        Number(size) < min ||
        Number(size) > 32
      )
        throw Error("教學網段必須使用內網 IPv4 CIDR。");
      addresses.addSubnet(network, Number(size));
    }
  }
  return (address) => addresses.check(String(address).replace(/^::ffff:/, ""));
}
