// 產品名稱用於顯示，原有主機識別規則用於找回教室。改名時請分開核對這兩項。
export const isLocalHost = id => typeof id === "string" && /^local-[a-f0-9]{32}$/.test(id);

export const version = "1.0.12";
export const productName = "MyPad";

// Only translate the two original factory defaults at presentation time.
// The original registration is used verbatim for credential and receipt hashes.
export function schoolDisplay(name) {
  return name === "MyPad 校內\u8a66\u8fa6" ? "MyPad 校園" : name;
}
export function roomDisplay(name) {
  return name === "本機\u8a66\u8fa6教室" ? "本機教室" : name;
}
