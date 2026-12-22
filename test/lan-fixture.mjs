import { campus } from "./campus.mjs";
import { site } from "./harness.mjs";
import { random } from "../pilot/broker.mjs";
import { localHostID } from "../desktop/registration.mjs";
export { site };
export function campusFixture() {
  const key = random(),
    host = { key, id: localHostID(key), desktop: true, local: true };
  const origin = "https://mp-" + "a".repeat(24) + ".mypad.dns.army:8943";
  const f = campus(site, origin);
  Object.assign(f.env, {
    DYNV6_ZONE: "mypad.dns.army",
    DYNV6_TOKEN: "simulated-credential",
    MYPAD_LAN_HOSTS: JSON.stringify({ [host.id]: "mp-" + "a".repeat(24) }),
    MYPAD_ACME_TERMS: "accepted",
  });
  return { ...f, host };
}
