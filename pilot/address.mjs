export const PORT=8943;
export const boardURL = ip => `https://${ip}:${PORT}/?view=home`;
export function privateIP(ip){
 if(typeof ip!=="string"||ip.split(".").length!==4||ip.split(".").some(part=>!/^(0|[1-9]\d{0,2})$/.test(part)||Number(part)>255))return false;
 return /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}
export function approved(h,origin){
 if(h.desktop!==true)return h.origin===origin;
 try{
 const u=new URL(origin);
 return origin===`https://${u.hostname}:${PORT}`&&(privateIP(u.hostname)||(h.extraIP&&u.hostname===h.extraIP));
 }catch{return false}
}
