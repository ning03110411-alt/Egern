// WeTalk Egern v1.0.3 - ordinary check-in only
// Upstream: ZenmoFeiShi https://github.com/ZenmoFeiShi/Qx/blob/main/wetalk.js
// Upstream blob: 669add93bcb2ee1bd2293f3171a36d6bec79a98d
// Use only your own active account. Local storage; no video or referral simulation.
export default async function(ctx) {
function MD5(string) {
  function RotateLeft(lValue, iShiftBits) { return (lValue << iShiftBits) | (lValue >>> (32 - iShiftBits)); }
  function AddUnsigned(lX, lY) {
    const lX4 = lX & 0x40000000, lY4 = lY & 0x40000000, lX8 = lX & 0x80000000, lY8 = lY & 0x80000000;
    const lResult = (lX & 0x3FFFFFFF) + (lY & 0x3FFFFFFF);
    if (lX4 & lY4) return lResult ^ 0x80000000 ^ lX8 ^ lY8;
    if (lX4 | lY4) return (lResult & 0x40000000) ? (lResult ^ 0xC0000000 ^ lX8 ^ lY8) : (lResult ^ 0x40000000 ^ lX8 ^ lY8);
    return lResult ^ lX8 ^ lY8;
  }
  function F(x, y, z) { return (x & y) | ((~x) & z); }
  function G(x, y, z) { return (x & z) | (y & (~z)); }
  function H(x, y, z) { return x ^ y ^ z; }
  function I(x, y, z) { return y ^ (x | (~z)); }
  function FF(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(F(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function GG(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(G(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function HH(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(H(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function II(a, b, c, d, x, s, ac) { a = AddUnsigned(a, AddUnsigned(AddUnsigned(I(b, c, d), x), ac)); return AddUnsigned(RotateLeft(a, s), b); }
  function ConvertToWordArray(str) {
    const lMessageLength = str.length;
    const lNumberOfWords_temp1 = lMessageLength + 8;
    const lNumberOfWords_temp2 = (lNumberOfWords_temp1 - (lNumberOfWords_temp1 % 64)) / 64;
    const lNumberOfWords = (lNumberOfWords_temp2 + 1) * 16;
    const lWordArray = Array(lNumberOfWords - 1).fill(0);
    let lBytePosition = 0, lByteCount = 0;
    while (lByteCount < lMessageLength) {
      const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
      lBytePosition = (lByteCount % 4) * 8;
      lWordArray[lWordCount] |= str.charCodeAt(lByteCount) << lBytePosition;
      lByteCount++;
    }
    const lWordCount = (lByteCount - (lByteCount % 4)) / 4;
    lBytePosition = (lByteCount % 4) * 8;
    lWordArray[lWordCount] |= 0x80 << lBytePosition;
    lWordArray[lNumberOfWords - 2] = lMessageLength << 3;
    lWordArray[lNumberOfWords - 1] = lMessageLength >>> 29;
    return lWordArray;
  }
  function WordToHex(lValue) {
    let WordToHexValue = '';
    for (let lCount = 0; lCount <= 3; lCount++) {
      const lByte = (lValue >>> (lCount * 8)) & 255;
      const WordToHexValue_temp = '0' + lByte.toString(16);
      WordToHexValue += WordToHexValue_temp.substr(WordToHexValue_temp.length - 2, 2);
    }
    return WordToHexValue;
  }
  const x = ConvertToWordArray(string);
  let a = 0x67452301, b = 0xEFCDAB89, c = 0x98BADCFE, d = 0x10325476;
  const S11 = 7, S12 = 12, S13 = 17, S14 = 22, S21 = 5, S22 = 9, S23 = 14, S24 = 20;
  const S31 = 4, S32 = 11, S33 = 16, S34 = 23, S41 = 6, S42 = 10, S43 = 15, S44 = 21;
  for (let k = 0; k < x.length; k += 16) {
    const AA = a, BB = b, CC = c, DD = d;
    a = FF(a,b,c,d,x[k+0],S11,0xD76AA478); d = FF(d,a,b,c,x[k+1],S12,0xE8C7B756); c = FF(c,d,a,b,x[k+2],S13,0x242070DB); b = FF(b,c,d,a,x[k+3],S14,0xC1BDCEEE);
    a = FF(a,b,c,d,x[k+4],S11,0xF57C0FAF); d = FF(d,a,b,c,x[k+5],S12,0x4787C62A); c = FF(c,d,a,b,x[k+6],S13,0xA8304613); b = FF(b,c,d,a,x[k+7],S14,0xFD469501);
    a = FF(a,b,c,d,x[k+8],S11,0x698098D8); d = FF(d,a,b,c,x[k+9],S12,0x8B44F7AF); c = FF(c,d,a,b,x[k+10],S13,0xFFFF5BB1); b = FF(b,c,d,a,x[k+11],S14,0x895CD7BE);
    a = FF(a,b,c,d,x[k+12],S11,0x6B901122); d = FF(d,a,b,c,x[k+13],S12,0xFD987193); c = FF(c,d,a,b,x[k+14],S13,0xA679438E); b = FF(b,c,d,a,x[k+15],S14,0x49B40821);
    a = GG(a,b,c,d,x[k+1],S21,0xF61E2562); d = GG(d,a,b,c,x[k+6],S22,0xC040B340); c = GG(c,d,a,b,x[k+11],S23,0x265E5A51); b = GG(b,c,d,a,x[k+0],S24,0xE9B6C7AA);
    a = GG(a,b,c,d,x[k+5],S21,0xD62F105D); d = GG(d,a,b,c,x[k+10],S22,0x02441453); c = GG(c,d,a,b,x[k+15],S23,0xD8A1E681); b = GG(b,c,d,a,x[k+4],S24,0xE7D3FBC8);
    a = GG(a,b,c,d,x[k+9],S21,0x21E1CDE6); d = GG(d,a,b,c,x[k+14],S22,0xC33707D6); c = GG(c,d,a,b,x[k+3],S23,0xF4D50D87); b = GG(b,c,d,a,x[k+8],S24,0x455A14ED);
    a = GG(a,b,c,d,x[k+13],S21,0xA9E3E905); d = GG(d,a,b,c,x[k+2],S22,0xFCEFA3F8); c = GG(c,d,a,b,x[k+7],S23,0x676F02D9); b = GG(b,c,d,a,x[k+12],S24,0x8D2A4C8A);
    a = HH(a,b,c,d,x[k+5],S31,0xFFFA3942); d = HH(d,a,b,c,x[k+8],S32,0x8771F681); c = HH(c,d,a,b,x[k+11],S33,0x6D9D6122); b = HH(b,c,d,a,x[k+14],S34,0xFDE5380C);
    a = HH(a,b,c,d,x[k+1],S31,0xA4BEEA44); d = HH(d,a,b,c,x[k+4],S32,0x4BDECFA9); c = HH(c,d,a,b,x[k+7],S33,0xF6BB4B60); b = HH(b,c,d,a,x[k+10],S34,0xBEBFBC70);
    a = HH(a,b,c,d,x[k+13],S31,0x289B7EC6); d = HH(d,a,b,c,x[k+0],S32,0xEAA127FA); c = HH(c,d,a,b,x[k+3],S33,0xD4EF3085); b = HH(b,c,d,a,x[k+6],S34,0x04881D05);
    a = HH(a,b,c,d,x[k+9],S31,0xD9D4D039); d = HH(d,a,b,c,x[k+12],S32,0xE6DB99E5); c = HH(c,d,a,b,x[k+15],S33,0x1FA27CF8); b = HH(b,c,d,a,x[k+2],S34,0xC4AC5665);
    a = II(a,b,c,d,x[k+0],S41,0xF4292244); d = II(d,a,b,c,x[k+7],S42,0x432AFF97); c = II(c,d,a,b,x[k+14],S43,0xAB9423A7); b = II(b,c,d,a,x[k+5],S44,0xFC93A039);
    a = II(a,b,c,d,x[k+12],S41,0x655B59C3); d = II(d,a,b,c,x[k+3],S42,0x8F0CCC92); c = II(c,d,a,b,x[k+10],S43,0xFFEFF47D); b = II(b,c,d,a,x[k+1],S44,0x85845DD1);
    a = II(a,b,c,d,x[k+8],S41,0x6FA87E4F); d = II(d,a,b,c,x[k+15],S42,0xFE2CE6E0); c = II(c,d,a,b,x[k+6],S43,0xA3014314); b = II(b,c,d,a,x[k+13],S44,0x4E0811A1);
    a = II(a,b,c,d,x[k+4],S41,0xF7537E82); d = II(d,a,b,c,x[k+11],S42,0xBD3AF235); c = II(c,d,a,b,x[k+2],S43,0x2AD7D2BB); b = II(b,c,d,a,x[k+9],S44,0xEB86D391);
    a = AddUnsigned(a,AA); b = AddUnsigned(b,BB); c = AddUnsigned(c,CC); d = AddUnsigned(d,DD);
  }
  return (WordToHex(a) + WordToHex(b) + WordToHex(c) + WordToHex(d)).toLowerCase();
}



const WT_SECRET = '0fOiukQq7jXZV2GRi9LGlO';

const STORE="wetalk_egern_accounts_v101";
const HOST="https://api.wetalkapp.com/app/";
const notify=(subtitle,body)=>ctx.notify({title:"WeTalk 签到",subtitle,body});
const load=()=>{try{const a=JSON.parse(ctx.storage.get(STORE)||"[]");return Array.isArray(a)?a:[];}catch(_){return [];}};
const decode=s=>{try{return decodeURIComponent(String(s||""));}catch(_){return String(s||"");}};
const parse=s=>{const out=Object.create(null);for(const part of String(s||"").split("&")){const i=part.indexOf("=");if(i>0)out[decode(part.slice(0,i))]=decode(part.slice(i+1));}return out;};
function signDate(){
  const d=new Date(),z=n=>String(n).padStart(2,"0");
  return d.getUTCFullYear()+"-"+z(d.getUTCMonth()+1)+"-"+z(d.getUTCDate())+" "+z(d.getUTCHours())+":"+z(d.getUTCMinutes())+":"+z(d.getUTCSeconds());
}
console.log("[WeTalk] Egern v1.0.3");
if(ctx.request){
  const url=String(ctx.request.url||"");
  const match=url.match(/^https:\/\/api\.wetalkapp\.com\/app\/(queryBalanceAndBonus|getProfile|getInviteCode|queryInviteInfo)(?:\?|$)/);
  if(!match)return;
  console.log("[WeTalk] 请求已触发："+match[1]+" "+ctx.request.method);
  if(match[1]==="getInviteCode"||match[1]==="queryInviteInfo"){
    console.log("[WeTalk] 邀请相关接口仅用于触发诊断，不保存或绑定邀请码");
    return;
  }
  try{
    const raw=parse(url.includes("?")?url.slice(url.indexOf("?")+1).split("#")[0]:"");
    // The request is passed through without modification.
    const email=String(raw.email||"").trim().toLowerCase();
    const phone=String(raw.phone||"").trim();
    if(!raw.callpin||!raw.uniquedeviceid||(!email&&!phone)){console.log("[WeTalk] 会话参数不完整，请在 APP 内刷新余额");return;}
    delete raw.sign;delete raw.signDate;
    const id=MD5(raw.callpin+"|"+raw.uniquedeviceid+"|"+(email||"phone:"+phone));
    const list=load();
    const matches=list.map((a,i)=>({a,i})).filter(({a})=>a.id===id||(a.raw&&a.raw.callpin===raw.callpin&&a.raw.uniquedeviceid===raw.uniquedeviceid));
    if(matches.length>1){console.log("[WeTalk] 账号归属不明确，未更新");return;}
    const i=matches.length?matches[0].i:-1;
    console.log("[WeTalk] 登录类型："+(email?"邮箱":"手机号"));
    const ua=ctx.request.headers.get("user-agent")||"";
    const item={id,raw,ua,updatedAt:Date.now()};
    if(i<0){if(list.length>=5){notify("账号数已达上限","最多保存5个本人账号。");return;}list.push(item);}
    else list[i]=item;
    ctx.storage.set(STORE,JSON.stringify(list));
    console.log("[WeTalk] 会话保存成功，当前 "+list.length+" 个账号");
    if(i<0)notify("账号会话已保存","当前 "+list.length+" 个账号");
  }catch(_){console.log("[WeTalk] 会话保存异常");}
  return;
}
async function request(account,path){
  if(!["queryBalanceAndBonus","checkIn"].includes(path))throw Error("未授权的任务");
  const p={...account.raw,signDate:signDate()};
  delete p.sign;
  p.sign=MD5(Object.keys(p).sort().map(k=>k+"="+p[k]).join("&")+WT_SECRET);
  const q=Object.keys(p).map(k=>encodeURIComponent(k)+"="+encodeURIComponent(p[k])).join("&");
  const res=await ctx.http.get(HOST+path+"?"+q,{headers:{Accept:"application/json","User-Agent":account.ua||"WeTalk/1.9.4 Alamofire/5.11.2"},timeout:15000,redirect:"error",credentials:"omit"});
  if(res.status!==200)throw Error("HTTP "+res.status);
  const obj=await res.json();
  if(obj.retcode===undefined||Number(obj.retcode)!==0)throw Error("服务端未确认成功（代码 "+String(obj.retcode??"未知")+"）");
  return obj.result??{};
}
const list=load();
console.log("[WeTalk] 定时任务启动，当前已保存 "+list.length+" 个账号");
if(!list.length){notify("尚未获取会话","请打开 WeTalk 的我的页面，刷新余额。");return;}
const output=[];
for(const [i,a] of list.entries()){
  let line="账号 "+(i+1)+"：";
  try{
    const before=await request(a,"queryBalanceAndBonus");
    if(before.isallowcheckin===true||before.isallowcheckin===1||before.isallowcheckin==="1"){
      await request(a,"checkIn");
      line+="签到请求成功";
      try{
        const after=await request(a,"queryBalanceAndBonus");
        if(after.isallowcheckin===false||after.isallowcheckin===0||after.isallowcheckin==="0")line="账号 "+(i+1)+"：签到完成";
        if(after.balance!=null)line+="｜余额 "+after.balance+" Coins";
      }catch(_){line+="｜余额复查失败";}
    }else if(before.isallowcheckin===false||before.isallowcheckin===0||before.isallowcheckin==="0"){
      line+="当前不可签到，请在 APP 确认状态";
      if(before.balance!=null)line+="｜余额 "+before.balance+" Coins";
    }else line+="签到状态未确认，已跳过";
  }catch(_){line+="接口请求失败，请在 APP 检查登录或网络状态";}
  output.push(line);
}
notify("共 "+list.length+" 个账号",output.join("\n"));
}
