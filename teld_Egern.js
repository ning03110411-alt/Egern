// 特来电 Egern 多账号版 v1.1.0
// 原作者 ZenMoFiShi，来源 https://github.com/ZenmoFeiShi/Qx/blob/main/teld.js
// 原始 blob e49a1fd12d36da527fdb516c41f468907fcf97c1
// 仅本人已选择的打卡挑战；会话仅存本机，不自动选奖品。
export default async function(ctx) {
const TELD_NAME = "特来电";
const TELD_STORE = "teld_egern_auth_v1";
const TELD_API = "https://sgi.teld.cc/api/invoke";
const TELD_REFRESH_APIS = ["https://sgi.teld.cc/api/invoke", "https://sgi.teld.cn/api/invoke"];
const TELD_ORIGIN = "https://c2.teld.cc";
const TELD_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x1800512c) NetType/WIFI Language/zh_CN miniProgram/wx8d32c1a71ecd965d";
const TELD_SALT = "rWoT8TDpIhHTqNG8mPtM1CDU7FCdqg3puZhVbo51JBg";
const TELD_AES_KEY = "7fb498553e3c462988c3b9573692bd5f";
const TELD_AES_IV = "98d71fe589499967";
const TELD_RSA_N_HEX = "C2D84A72668932EBE5CC2BADB5DE288E59AD587775C1E45F33F6CC9DAB376C793AFF12050C0648D5C3016F685B9F4FA2460A59B6B07793808B4E68A883CA2830FD7895C66F68F64A829DB99DEDE978EC2E04711184A872C1F43956B1B72CFA803C1D677BAE386209368B3F3ED7A8CB06BEC64B0D0369EE62A49E6B417FC55959";
const TELD_RSA_N = BigInt("0x" + TELD_RSA_N_HEX);
const TELD_RSA_E = 65537n;
const TELD_B64C = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function teldHeader(headers, name) {
    return headers && typeof headers.get === "function" ? String(headers.get(name) || "") : "";
}

const TELD_MULTI = "teld_egern_accounts_v2";
const TELD_LIMIT = 5;
function teldRead(key, fallback) {
    try { return JSON.parse(ctx.storage.get(key) || "null") || fallback; } catch (_) { return fallback; }
}
function teldIdentity(state) {
    // client_id 不一定是用户 ID；只用明确的用户标识去重。
    const a=teldJwt(state.telda), b=teldJwt(state.teldb);
    for (const k of ["sub","user_id","userId","userid","UserID","UserId","uid","member_id","memberId"]) {
        const x=a[k], y=b[k];
        const valid=v=>(typeof v==="string"||typeof v==="number")&&String(v).trim()!=="";
        if(valid(x)&&valid(y)&&String(x)!==String(y)) continue;
        const v=valid(x)?x:valid(y)?y:null;
        if(v!==null) return teldSha(k+":"+String(v));
    }
    return "";
}
function teldAccounts() {
    const stored=teldRead(TELD_MULTI,null);
    if(Array.isArray(stored))return stored;
    const old=teldRead(TELD_STORE,{});
    const list=old.telda&&old.teldb?[{...old,slot:"legacy-1",identity:teldIdentity(old)}]:[];
    ctx.storage.set(TELD_MULTI,JSON.stringify(list));
    return list;
}
function teldSave(state) {
    const list=teldAccounts();
    const i=list.findIndex(a=>a.slot===state.slot);
    if(i<0)throw Error("账号记录已变化，请重新运行");
    // 签到过程中若小程序捕获了更新的会话，不覆盖它。
    if(Number(list[i].capturedAt||0)>Number(state.capturedAt||0))throw Error("账号会话已更新，请重新运行");
    list[i]={...state,identity:teldIdentity(state)||state.identity||""};
    ctx.storage.set(TELD_MULTI,JSON.stringify(list));
}

function teldNotify(title, body) {
    ctx.notify({title: TELD_NAME, subtitle: title, body: body || ""});
}

function teldLog(text) {
    console.log("[特来电] " + text);
}

function teldError(err) {
    return (err && (err.message || err.error)) || String(err || "未知错误");
}

function teldSleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function teldPad(n) {
    return n < 10 ? "0" + n : String(n);
}

function teldCst() {
    const d = new Date(Date.now() + 8 * 3600 * 1000);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const day = d.getUTCDate();
    return { ym: y * 100 + m, today: y + "-" + teldPad(m) + "-" + teldPad(day) };
}

function teldU8(text) {
    const s = String(text);
    const out = [];
    for (let i = 0; i < s.length; i++) {
        let c = s.charCodeAt(i);
        if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) {
            const d = s.charCodeAt(i + 1);
            if (d >= 0xdc00 && d < 0xe000) { c = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00); i++; }
        }
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
        else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return new Uint8Array(out);
}

function teldUtf8(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length;) {
        const c = bytes[i++];
        let cp;
        if (c < 0x80) cp = c;
        else if (c < 0xe0) cp = ((c & 31) << 6) | (bytes[i++] & 63);
        else if (c < 0xf0) cp = ((c & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
        else cp = ((c & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
        if (cp > 0xffff) {
            cp -= 0x10000;
            s += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 1023));
        } else s += String.fromCharCode(cp);
    }
    return s;
}

function teldHex(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? "0" : "") + bytes[i].toString(16);
    return s;
}

function teldB64(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i];
        const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
        const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
        out += TELD_B64C.charAt(a >> 2);
        out += TELD_B64C.charAt(((a & 3) << 4) | (b >> 4));
        out += i + 1 < bytes.length ? TELD_B64C.charAt(((b & 15) << 2) | (c >> 6)) : "=";
        out += i + 2 < bytes.length ? TELD_B64C.charAt(c & 63) : "=";
    }
    return out;
}

function teldB64Dec(text) {
    let s = String(text || "").replace(/[^A-Za-z0-9+/=_-]/g, "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const out = [];
    for (let i = 0; i < s.length; i += 4) {
        const a = TELD_B64C.indexOf(s.charAt(i));
        const b = TELD_B64C.indexOf(s.charAt(i + 1));
        const c = s.charAt(i + 2) === "=" ? -1 : TELD_B64C.indexOf(s.charAt(i + 2));
        const d = s.charAt(i + 3) === "=" ? -1 : TELD_B64C.indexOf(s.charAt(i + 3));
        if (a < 0 || b < 0) continue;
        out.push(((a << 2) | (b >> 4)) & 255);
        if (c >= 0) out.push(((b << 4) | (c >> 2)) & 255);
        if (c >= 0 && d >= 0) out.push(((c << 6) | d) & 255);
    }
    return new Uint8Array(out);
}

function teldSha256(input) {
    const msg = input instanceof Uint8Array ? input : teldU8(input);
    const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    let H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const ml = msg.length;
    const bl = ml * 8;
    const total = ((ml + 8) >> 6) + 1;
    const buf = new Uint8Array(total * 64);
    buf.set(msg);
    buf[ml] = 0x80;
    const dv = new DataView(buf.buffer);
    dv.setUint32(buf.length - 8, Math.floor(bl / 4294967296));
    dv.setUint32(buf.length - 4, bl >>> 0);
    const w = new Array(64);
    const rot = (x, n) => ((x << n) | (x >>> (32 - n))) >>> 0;
    for (let off = 0; off < buf.length; off += 64) {
        for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
        for (let i = 16; i < 64; i++) {
            const s0 = rot(w[i - 15], 25) ^ rot(w[i - 15], 14) ^ (w[i - 15] >>> 3);
            const s1 = rot(w[i - 2], 15) ^ rot(w[i - 2], 13) ^ (w[i - 2] >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
        for (let i = 0; i < 64; i++) {
            const S1 = rot(e, 26) ^ rot(e, 21) ^ rot(e, 7);
            const ch = (e & f) ^ ((~e >>> 0) & g);
            const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
            const S0 = rot(a, 30) ^ rot(a, 19) ^ rot(a, 10);
            const maj = (a & b) ^ (a & c) ^ (b & c);
            const t2 = (S0 + maj) >>> 0;
            h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
        }
        H = [(H[0] + a) >>> 0, (H[1] + b) >>> 0, (H[2] + c) >>> 0, (H[3] + d) >>> 0, (H[4] + e) >>> 0, (H[5] + f) >>> 0, (H[6] + g) >>> 0, (H[7] + h) >>> 0];
    }
    const out = new Uint8Array(32);
    const ov = new DataView(out.buffer);
    for (let i = 0; i < 8; i++) ov.setUint32(i * 4, H[i]);
    return out;
}

function teldSha(text) {
    return teldHex(teldSha256(text));
}

function teldGmul(a, b) {
    let p = 0;
    for (let i = 0; i < 8; i++) {
        if (b & 1) p ^= a;
        const hi = a & 0x80;
        a = (a << 1) & 0xff;
        if (hi) a ^= 0x1b;
        b >>= 1;
    }
    return p & 0xff;
}

const TELD_SBOX = (() => {
    const s = new Array(256);
    for (let i = 0; i < 256; i++) {
        let x = 0;
        if (i) {
            let r = 1, a = i, e = 254;
            while (e) {
                if (e & 1) r = teldGmul(r, a);
                a = teldGmul(a, a);
                e >>= 1;
            }
            x = r;
        }
        s[i] = (x ^ ((x << 1) | (x >> 7)) ^ ((x << 2) | (x >> 6)) ^ ((x << 3) | (x >> 5)) ^ ((x << 4) | (x >> 4)) ^ 0x63) & 0xff;
    }
    return s;
})();

const TELD_RSBOX = (() => {
    const s = new Array(256);
    for (let i = 0; i < 256; i++) s[TELD_SBOX[i]] = i;
    return s;
})();

function teldAesExpand(keyBytes) {
    const nk = keyBytes.length / 4;
    const nr = nk + 6;
    const w = new Array(4 * (nr + 1));
    for (let i = 0; i < nk; i++) {
        w[i] = ((keyBytes[4 * i] << 24) | (keyBytes[4 * i + 1] << 16) | (keyBytes[4 * i + 2] << 8) | keyBytes[4 * i + 3]) >>> 0;
    }
    let rcon = 1;
    for (let i = nk; i < w.length; i++) {
        let t = w[i - 1];
        if (i % nk === 0) {
            t = ((TELD_SBOX[(t >>> 16) & 255] << 24) | (TELD_SBOX[(t >>> 8) & 255] << 16) | (TELD_SBOX[t & 255] << 8) | TELD_SBOX[(t >>> 24) & 255]) >>> 0;
            t = (t ^ (rcon << 24)) >>> 0;
            rcon = ((rcon << 1) & 0xff) ^ (rcon & 0x80 ? 0x1b : 0);
        } else if (nk > 6 && i % nk === 4) {
            t = ((TELD_SBOX[(t >>> 24) & 255] << 24) | (TELD_SBOX[(t >>> 16) & 255] << 16) | (TELD_SBOX[(t >>> 8) & 255] << 8) | TELD_SBOX[t & 255]) >>> 0;
        }
        w[i] = (w[i - nk] ^ t) >>> 0;
    }
    return { w: w, nr: nr };
}

function teldAesAddKey(s, r, w) {
    for (let c = 0; c < 4; c++) {
        const v = w[4 * r + c];
        s[4 * c] ^= (v >>> 24) & 255;
        s[4 * c + 1] ^= (v >>> 16) & 255;
        s[4 * c + 2] ^= (v >>> 8) & 255;
        s[4 * c + 3] ^= v & 255;
    }
}

function teldAesShift(s, inv) {
    const t = s.slice();
    for (let r = 1; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
            const src = inv ? (c - r + 4) % 4 : (c + r) % 4;
            s[4 * c + r] = t[4 * src + r];
        }
    }
}

function teldAesMix(s, inv) {
    for (let c = 0; c < 4; c++) {
        const a0 = s[4 * c], a1 = s[4 * c + 1], a2 = s[4 * c + 2], a3 = s[4 * c + 3];
        if (!inv) {
            s[4 * c] = teldGmul(a0, 2) ^ teldGmul(a1, 3) ^ a2 ^ a3;
            s[4 * c + 1] = a0 ^ teldGmul(a1, 2) ^ teldGmul(a2, 3) ^ a3;
            s[4 * c + 2] = a0 ^ a1 ^ teldGmul(a2, 2) ^ teldGmul(a3, 3);
            s[4 * c + 3] = teldGmul(a0, 3) ^ a1 ^ a2 ^ teldGmul(a3, 2);
        } else {
            s[4 * c] = teldGmul(a0, 14) ^ teldGmul(a1, 11) ^ teldGmul(a2, 13) ^ teldGmul(a3, 9);
            s[4 * c + 1] = teldGmul(a0, 9) ^ teldGmul(a1, 14) ^ teldGmul(a2, 11) ^ teldGmul(a3, 13);
            s[4 * c + 2] = teldGmul(a0, 13) ^ teldGmul(a1, 9) ^ teldGmul(a2, 14) ^ teldGmul(a3, 11);
            s[4 * c + 3] = teldGmul(a0, 11) ^ teldGmul(a1, 13) ^ teldGmul(a2, 9) ^ teldGmul(a3, 14);
        }
    }
}

function teldAesBlock(block, exp, decrypt) {
    const s = block.slice();
    const nr = exp.nr;
    if (!decrypt) {
        teldAesAddKey(s, 0, exp.w);
        for (let r = 1; r <= nr; r++) {
            for (let i = 0; i < 16; i++) s[i] = TELD_SBOX[s[i]];
            teldAesShift(s, false);
            if (r < nr) teldAesMix(s, false);
            teldAesAddKey(s, r, exp.w);
        }
    } else {
        teldAesAddKey(s, nr, exp.w);
        for (let r = nr - 1; r >= 0; r--) {
            teldAesShift(s, true);
            for (let i = 0; i < 16; i++) s[i] = TELD_RSBOX[s[i]];
            teldAesAddKey(s, r, exp.w);
            if (r > 0) teldAesMix(s, true);
        }
    }
    return s;
}

function teldAesEncrypt(plain, key, iv) {
    const exp = teldAesExpand(teldU8(key));
    const pad = 16 - (plain.length % 16);
    const data = new Uint8Array(plain.length + pad);
    data.set(plain);
    data.fill(pad, plain.length);
    const out = new Uint8Array(data.length);
    let prev = teldU8(iv);
    for (let off = 0; off < data.length; off += 16) {
        const blk = new Uint8Array(16);
        for (let i = 0; i < 16; i++) blk[i] = data[off + i] ^ prev[i];
        const enc = teldAesBlock(blk, exp, false);
        out.set(enc, off);
        prev = enc;
    }
    return out;
}

function teldAesDecrypt(cipher, key, iv) {
    const exp = teldAesExpand(teldU8(key));
    const out = new Uint8Array(cipher.length);
    let prev = teldU8(iv);
    for (let off = 0; off < cipher.length; off += 16) {
        const blk = cipher.subarray(off, off + 16);
        const dec = teldAesBlock(blk, exp, true);
        for (let i = 0; i < 16; i++) out[off + i] = dec[i] ^ prev[i];
        prev = blk;
    }
    const pad = out.length ? out[out.length - 1] : 0;
    return out.subarray(0, out.length - (pad >= 1 && pad <= 16 ? pad : 0));
}

function teldAesEncText(text, key, iv) {
    return teldB64(teldAesEncrypt(teldU8(text), key, iv));
}

function teldAesDecText(b64, key, iv) {
    return teldUtf8(teldAesDecrypt(teldB64Dec(b64), key, iv));
}

function teldModPow(base, exp, mod) {
    let r = 1n;
    base %= mod;
    while (exp > 0n) {
        if (exp & 1n) r = (r * base) % mod;
        exp >>= 1n;
        base = (base * base) % mod;
    }
    return r;
}

function teldRsaEncrypt(text) {
    const msg = teldU8(text);
    const k = 128;
    const ps = k - 3 - msg.length;
    const em = new Uint8Array(k);
    em[0] = 0;
    em[1] = 2;
    for (let i = 0; i < ps; i++) {
        let r = 0;
        while (r === 0) r = Math.floor(Math.random() * 255) + 1;
        em[2 + i] = r;
    }
    em[2 + ps] = 0;
    em.set(msg, 3 + ps);
    let hex = "";
    for (let i = 0; i < em.length; i++) hex += (em[i] < 16 ? "0" : "") + em[i].toString(16);
    const c = teldModPow(BigInt("0x" + hex), TELD_RSA_E, TELD_RSA_N);
    let out = c.toString(16);
    while (out.length < 256) out = "0" + out;
    return out;
}

function teldJwt(token) {
    try {
        const parts = String(token || "").split(".");
        if (parts.length < 2) return {};
        const text = teldUtf8(teldB64Dec(parts[1]));
        return JSON.parse(text) || {};
    } catch (e) {
        return {};
    }
}

function teldExp(token) {
    const exp = Number(teldJwt(token).exp || 0);
    return exp > 0 ? exp : 0;
}

function teldClientId(state) {
    const a = teldJwt(state.teldb);
    if (a && a.client_id) return String(a.client_id);
    const b = teldJwt(state.telda);
    return b && b.client_id ? String(b.client_id) : "";
}

function teldReward(info) {
    const r = info && info.RewardInfo;
    if (!r) return "";
    return String(r.RewardName || r.RewardDesc || r.RewardRemark || r.RewardStandard || "").trim();
}

function teldProgressText(info) {
    const days = Number(info && info.ContinuousDays) || 0;
    const target = Number(info && info.TargetDays) || 0;
    return "连续签到 " + days + " 天" + (target > 0 ? " / 目标 " + target + " 天" : "");
}

function teldActName(act) {
    return String((act && (act.RewardName || act.ActivityName)) || "").trim();
}

function teldChosenSave(state, id, name, days) {
    if (!id) return;
    state.chosenId = String(id);
    state.chosenName = String(name || "");
    state.chosenDays = Number(days) || 0;
}

function teldChosenName(state) {
    return String((state && state.chosenName) || "");
}

function teldCityOf() {
    const url = String((ctx.request && ctx.request.url) || "");
    let m = url.match(/[?&]cityCode=(\d{2,6})/i);
    if (m) return m[1];
    const ck = teldHeader(ctx.request && ctx.request.headers, "Cookie");
    m = ck.match(/ta_cityCode=(\d{2,6})/i);
    return m ? m[1] : "";
}

function teldCapture() {
    const url=String(ctx.request.url||"");
    if(!/^https:\/\/sgi\.teld\.(?:cn|cc)\/api\/[Ii]nvoke(?:\?|$)/.test(url))return;
    const ck=teldHeader(ctx.request.headers,"Cookie");
    const map={};
    for(const pair of ck.split(";")) {
        const i=pair.indexOf("=");
        if(i>0)map[pair.slice(0,i).trim()]=pair.slice(i+1).trim();
    }
    // 只接收同一请求内完整的登录会话，不拼接不同账号的凭证。
    if(!map.telda||!map.teldb){teldLog("本次请求未携带完整会话");return;}
    const state={telda:map.telda,teldb:map.teldb,teldc:map.teldc||"",teldz:map.teldz||"",
        teldaExp:teldExp(map.telda),teldbExp:teldExp(map.teldb),cityCode:teldCityOf(),capturedAt:Date.now()};
    if(!teldClientId(state)){teldLog("登录会话格式未识别");return;}
    const a=teldJwt(state.telda),b=teldJwt(state.teldb);
    if(a.client_id&&b.client_id&&String(a.client_id)!==String(b.client_id)){teldLog("同一请求的会话标识不一致，跳过");return;}
    state.identity=teldIdentity(state);
    const list=teldAccounts();
    const matches=list.map((x,i)=>({x,i})).filter(({x})=>
        (state.identity&&x.identity===state.identity)||x.teldb===state.teldb||x.telda===state.telda);
    if(matches.length>1){teldNotify("账号归属不明确","请先确认已有账号记录，未合并会话");return;}
    const idx=matches.length?matches[0].i:-1;
    if(idx>=0){
        const old=list[idx];
        if(old.identity&&state.identity&&old.identity!==state.identity){teldLog("账号标识冲突，未覆盖");return;}
        if(old.telda===state.telda&&old.teldb===state.teldb&&(!state.cityCode||old.cityCode===state.cityCode)&&old.teldz===state.teldz)return;
        if(old.teldaExp>state.teldaExp&&old.teldb===state.teldb)return;
        list[idx]={...old,...state,identity:state.identity||old.identity||"",cityCode:state.cityCode||old.cityCode||"",slot:old.slot};
    }else{
        // 没有稳定用户标识时，不把不同会话当成已确认的不同账号。
        if(!state.identity&&list.some(x=>!x.identity)){
            teldNotify("无法确认新账号","登录会话没有稳定用户标识，暂未新增，避免重复账号或串号");return;
        }
        if(list.length>=TELD_LIMIT){teldNotify("账号数已达上限","当前版本最多保存 "+TELD_LIMIT+" 个账号");return;}
        list.push({...state,slot:"slot-"+Date.now()+"-"+list.length});
    }
    ctx.storage.set(TELD_MULTI,JSON.stringify(list));
    teldLog("已保存账号会话，共 "+list.length+" 个账号");
    teldNotify(idx<0?"新增账号成功":"账号会话已更新","当前保存 "+list.length+" 个账号；请在各自小程序内选择奖品并开始打卡。");
}

async function teldRequest(url, body) {
    const headers = {
        "Accept": "application/json, text/plain, */*",
        "Content-Type": "application/x-www-form-urlencoded",
        "Origin": TELD_ORIGIN,
        "Referer": TELD_ORIGIN + "/",
        "User-Agent": TELD_UA
    };
    let lastErr = null;
    for (let attempt = 0; attempt < 1; attempt++) {
        try {
            const res = await ctx.http.post(url, {headers, body, timeout: 20000, redirect: "error", credentials: "omit"});
            if (res.status < 200 || res.status >= 300) throw new Error("HTTP " + res.status);
            let json;
            try { json = await res.json(); } catch (e) { throw new Error("返回内容无法解析"); }
            return json;
        } catch (e) {
            lastErr = e;
            // 不自动重试可能已被服务端处理的 POST。
        }
    }
    throw new Error(teldError(lastErr));
}

async function teldCall(state, base, sid, fields, clientId, rpc) {
    const wts = String(Math.floor(Date.now() / 1000));
    const wver = teldRsaEncrypt(wts);
    const token = String(state.telda || "");
    const sign = [teldSha(token), teldSha(clientId), teldSha(wver), teldSha(wts), "2"].join("_");
    const reqId = clientId + "_" + Date.now() + "_WRF";
    const all = [];
    fields.forEach(item => all.push([item[0], String(item[1])]));
    all.push(["X-Token", token]);
    all.push(["WTS", wts]);
    all.push(["WVER", wver]);
    all.push(["WSDI", String(state.teldz || "")]);
    all.push(["WRS", "WEB"]);
    all.push(["WCOI", ""]);
    all.push(["WCOL", ""]);
    all.push(["Sign", sign]);
    all.push(["Teld-RequestID", reqId]);
    all.push(["Teld-RpcID", "0." + rpc]);
    const obj = {};
    all.forEach(item => { obj[item[0]] = item[1]; });
    const sig = teldSha(token + TELD_SALT + "SID=" + sid + JSON.stringify(obj));
    const body = all.map(item => encodeURIComponent(item[0]) + "=" + encodeURIComponent(item[1])).join("&") + "&t=" + encodeURIComponent(sig);
    return teldRequest(base + "?SID=" + encodeURIComponent(sid), body);
}

function teldIsAuthError(text) {
    return /BIZ-User-0043|TTP-SG-2003|token|登录|登陆|过期|失效|未授权|unauth/i.test(String(text || ""));
}

async function teldRefresh(state) {
    if (!state.teldb) throw new Error("缺少刷新凭证，请重新打开特来电签到页");
    const clientId = teldClientId(state);
    if (!clientId) throw new Error("登录凭证格式异常");
    const uts = String(Math.floor(Date.now() / 1000));
    const uver = teldAesEncText(uts, TELD_AES_KEY, TELD_AES_IV).slice(0, 16);
    const param = JSON.stringify({
        DeviceType: "WEB",
        ReqSource: 100,
        RefreshToken: String(state.teldb).split(".").reverse().join("."),
        ClientIP: String(state.teldz || "")
    });
    const data = teldAesEncText(param, uts + "000000", uver);
    let rand = "";
    for (let i = 0; i < 10; i++) rand += Math.floor(Math.random() * 10);
    const rt = JSON.stringify({ Data: data, UTS: uts, UVER: uver, UUID: String(Date.now()) + rand });
    let json = null;
    let lastMsg = "";
    for (let i = 0; i < TELD_REFRESH_APIS.length; i++) {
        try {
            json = await teldCall(state, TELD_REFRESH_APIS[i], "UserAPI-WEBUI-SRefreshToken", [["refreshToken", rt]], clientId, "2");
        } catch (e) {
            lastMsg = teldError(e);
            continue;
        }
        if (String(json.state) === "1" && json.data) break;
        lastMsg = json.errmsg || json.errcode || json.ErrorInfo || lastMsg;
        if (String(json.state) === "1") break;
    }
    if (!json || String(json.state) !== "1" || !json.data) {
        throw new Error(lastMsg || "凭证刷新失败");
    }
    const outer = JSON.parse(teldAesDecText(String(json.data), TELD_AES_KEY, TELD_AES_IV));
    const real = JSON.parse(teldAesDecText(String(outer.Data), String(outer.UTS) + "000000", String(outer.UVER)));
    if (!real.AccessToken) throw new Error("刷新结果缺少令牌");
    state.telda = String(real.AccessToken);
    state.teldaExp = teldExp(state.telda);
    if (real.RefreshToken) {
        state.teldb = String(real.RefreshToken);
        state.teldbExp = teldExp(state.teldb);
    }
    state.teldc = "0";
    state.refreshedAt = Date.now();
    teldSave(state);
    teldLog("CK 已刷新，有效期至 " + new Date(state.teldaExp * 1000 + 8 * 3600 * 1000).toISOString().slice(11, 19).replace("T", " ") + " (UTC+8)");
}

async function teldActivityList(state, clientId) {
    const city = String(state.cityCode || "");
    if (!city) return null;
    const json = await teldCall(state, TELD_API, "ProSrv-GetCheckInActivityList", [["request", JSON.stringify({ CityCode: city })]], clientId, "1");
    if (String(json.state) !== "1" || !Array.isArray(json.data)) return null;
    return json.data.filter(function (act) { return act && act.ActivityId; });
}

async function teldTask(state, report) {
    if (!state.telda || !state.teldb) {
        report("尚未获取 CK", "请打开特来电小程序 → 我的 → 签到，进入签到页一次后自动获取");
        return;
    }
    let clientId = teldClientId(state);
    if (!clientId) throw new Error("登录凭证格式异常，请重新打开签到页");
    let authRetried = false;
    async function ensureToken(force) {
        const exp = state.teldaExp || teldExp(state.telda);
        if (force || !exp || exp * 1000 < Date.now() + 60000) {
            teldLog(force ? "令牌失效，尝试刷新" : "令牌将过期，自动刷新");
            await teldRefresh(state);
            clientId = teldClientId(state);
            if (!clientId) throw new Error("刷新后登录凭证格式异常");
        }
    }
    async function pro(sid, params) {
        let json = await teldCall(state, TELD_API, sid, [["request", JSON.stringify(params || {})]], clientId, "1");
        if (String(json.state) !== "1" && teldIsAuthError(json.errcode || json.errmsg || json.ErrorInfo) && !authRetried) {
            authRetried = true;
            await ensureToken(true);
            json = await teldCall(state, TELD_API, sid, [["request", JSON.stringify(params || {})]], clientId, "1");
        }
        return json;
    }
    await ensureToken(false);
    const day = teldCst();
    let json = await pro("ProSrv-GetCheckInStatus", { YearMonth: day.ym });
    const noChallenge = String(json.state) !== "1" && String(json.errcode) === "12904";
    if (String(json.state) !== "1" && !noChallenge) {
        throw new Error(json.errmsg || json.errcode || json.ErrorInfo || "签到状态查询失败");
    }
    let info = json.data || {};
    if (noChallenge || !info.ChallengeID) {
        const acts = await teldActivityList(state, clientId);
        const options = (acts || []).slice(0, 6).map(function (act, i) {
            const name = teldActName(act);
            const days = Number(act.TargetDays) || 0;
            return (i + 1) + "." + (name || "活动") + (days ? "(" + days + "天)" : "");
        }).join(" ");
        teldLog("当前没有进行中的打卡挑战，等待用户在小程序里选择奖品");
        report("请先在小程序选择打卡奖品", "特来电 →「我的」→「签到」→ 选一个奖品并点开始打卡，之后每天自动签这一个" + (options ? "\n可选：" + options : ""));
        return;
    }
    const matched = await teldActivityList(state, clientId);
    let name = teldReward(info);
    if (!name && matched) {
        for (let i = 0; i < matched.length; i++) {
            if (String(matched[i].ActivityId || "") === String(info.ActivityID || "")) {
                name = teldActName(matched[i]);
                break;
            }
        }
    }
    if (!name) name = String(info.ActivityName || "");
    if (String(info.ActivityID || "")) {
        teldChosenSave(state, info.ActivityID, name, info.TargetDays);
        teldSave(state);
    }
    const calendar = Array.isArray(info.CheckInCalendar) ? info.CheckInCalendar : [];
    const todayRec = calendar.find(function (item) { return String(item.Date || "").slice(0, 10) === day.today; });
    const signed = todayRec ? !!todayRec.IsSuccess : info.CompleteDailyTask === 2;
    if (signed) {
        teldLog("今日已签到，" + teldProgressText(info) + (name ? "，奖品：" + name : ""));
        report("今日已签到", teldProgressText(info) + (name ? "\n奖品：" + name : ""));
        return;
    }
    const result = await pro("ProSrv-CompleteCheckInTask", {});
    if (String(result.state) !== "1") {
        if (/已签到|已打卡|已完成/.test(String(result.errmsg || ""))) {
            report("今日已签到", String(result.errmsg));
            return;
        }
        throw new Error(result.errmsg || result.errcode || "签到失败");
    }
    const r = result.data || {};
    if (!r.IsCheckInSuccess) throw new Error("签到未成功");
    const progress = "连续签到 " + (r.ContinuousDays || 0) + " 天 · 累计 " + (r.TotalDays || 0) + " 天";
    const reward = teldReward(r) || name;
    teldLog("签到成功，" + progress + (reward ? "，奖品：" + reward : ""));
    report("签到成功", progress + (reward ? "\n奖品：" + reward : ""));
}


console.log("[特来电] Egern v1.1.0");
if (ctx.request) {
    try { teldCapture(); } catch (_) { teldLog("会话保存失败"); }
    return;
}
const accounts=teldAccounts().slice(0,TELD_LIMIT);
if(!accounts.length){
    teldNotify("尚未获取 CK","请登录特来电小程序，在我的 → 签到选择奖品并进入签到页面。");
    return;
}
const reports=[];
let success=0;
for(const [i,a] of accounts.entries()){
    let result="";
    try{
        await teldTask({...a},(title,body)=>{
            result=title+(body?"｜"+String(body).replace(/\n/g,"；"):"");
            if(title==="签到成功"||title==="今日已签到")success++;
        });
    }catch(err){
        result=teldIsAuthError(teldError(err))||/缺少刷新凭证|登录凭证格式异常/.test(teldError(err))
            ?"登录失效，请重新进入签到页":"签到未完成，请检查网络或小程序状态";
    }
    reports.push("账号"+(i+1)+"："+(result||"状态未确认"));
}
teldNotify("共 "+accounts.length+" 个账号，"+success+" 个已签到",reports.join("\n\n"));
}
