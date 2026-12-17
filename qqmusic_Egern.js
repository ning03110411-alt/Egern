// QQ音乐签到及已完成任务奖励 - Egern
// 原作者 ZenMoFiShi；来源 https://github.com/ZenmoFeiShi/Qx/blob/main/qqmusic.js
// 原始 blob 889aa1b03b79c39df52847fe751669d84e22accb
// 本版不模拟广告观看或未完成的任务；凭证仅本地保存。
export default async function(ctx){
const QK = "qqmusic_qx_data";
const QLOG = "qqmusic_qx_logs";
const MINI = "https://u.y.qq.com/cgi-bin/musicu.fcg";
const APP = "https://u6.y.qq.com/cgi-bin/musics.fcg";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) MicroMessenger/8.0 miniProgram";

function read(key, fallback) {
    try {
        const value = ctx.storage.get(key);
        return value ? JSON.parse(value) : fallback;
    } catch (e) {
        return fallback;
    }
}

function write(key, value) {
    return ctx.storage.set(key, JSON.stringify(value));
}

function qlog(stage, message) {
    const time = new Date().toLocaleString("zh-CN", { hour12: false });
    const line = time + " [" + stage + "] " + message;
    console.log("[QQMusic] " + line);
    const logs = read(QLOG, []);
    logs.push(line);
    write(QLOG, logs.slice(-200));
}

async function capture() {
  const bytes = new Uint8Array(await ctx.request.arrayBuffer());
  try {
    const raw = ctx.request.headers.get("cookie") || "";
    const c = {};
    for (const part of raw.split(";")) { const i=part.indexOf("="); if(i>0)c[part.slice(0,i).trim()]=part.slice(i+1).trim(); }
    const authst=c.qm_keyst || c.qqmusic_key || "";
    const uin=String(c.uin || c.wxuin || "").replace(/^o/,"");
    if (!authst || !uin) return {body:bytes};
    const old=read(QK,{});
    let parts=[];
    try { const obj=JSON.parse(new TextDecoder().decode(bytes)); parts=Object.keys(obj).filter(k=>/^req_?\d+$/.test(k)).map(k=>obj[k]).filter(Boolean); } catch(e){}
    const summary=parts.find(x=>x.method==="GetSignInSummary");
    const list=parts.find(x=>x.method==="GetSignInTaskList");
    const same=old.uin===uin;
    const data={...(same?old:{}),uin,authst,refresh_key:c.refresh_key||(same?old.refresh_key:"")||"",login_type:c.tmeLoginType||(same?old.login_type:"")||"1",act_id:summary?.param?.ActID||(same?old.act_id:"")||"Z25hHGi",scene_id:list?.param?.ScenesID||(same?old.scene_id:"")||"2",updated_at:Date.now()};
    write(QK,data);
    if(!same||old.authst!==authst)ctx.notify({title:"QQ音乐",subtitle:"登录凭证已保存",body:"可手动执行签到任务"});
  } catch(e) { console.log("[QQMusic] 凭证处理失败"); }
  return {body:bytes};
}
function errText(error) {
    let value = error;
    if (error && error.error) value = error.error;
    else if (error && error.message) value = error.message;
    if (typeof value === "string") return value.slice(0, 600);
    try {
        return JSON.stringify(value, (key, item) => /cookie|token|authst|musickey|refresh|openid|uin|sign/i.test(key) ? "<hidden>" : item).slice(0, 600);
    } catch (e) {
        return Object.prototype.toString.call(value);
    }
}

function fetchJSON(url, body, cookie, extraHeaders) {
    const headers = {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": UA,
        "Accept": "application/json"
    };
    if (extraHeaders) {
        for (const key of Object.keys(extraHeaders)) {
            if (!/^(host|content-length|accept-encoding|cookie)$/i.test(key)) headers[key] = extraHeaders[key];
        }
    }
    if (cookie) headers.Cookie = cookie;
    return ctx.http.post(url, { headers, body: typeof body === "string" ? body : JSON.stringify(body), timeout: 15000, redirect: "error", credentials: "omit" }).then(async response => {
        if (!response || response.status < 200 || response.status >= 300) throw new Error("HTTP " + (response && response.status || "未知"));
        try { return await response.json(); } catch (e) { throw new Error("接口返回非 JSON"); }
    });
}

function miniComm(data) {
    return {
        uin: Number(data.uin),
        authst: data.authst,
        mina: 1,
        appid: "wxada7aab80ba27074",
        ct: 29,
        cv: 0,
        format: "json"
    };
}

function appComm(data, ct, cv, mesh) {
    return {
        g_tk: hash33(data.authst),
        uin: Number(data.uin),
        format: "json",
        inCharset: "utf-8",
        outCharset: "utf-8",
        notice: 0,
        platform: "h5",
        needNewCode: 1,
        ct: ct === undefined ? 23 : ct,
        cv: cv === undefined ? 0 : cv,
        mesh_devops: mesh || "DevopsBase"
    };
}

function appPost(data, method, requests, options) {
    const list = Array.isArray(requests) ? requests : [requests];
    const opts = options || {};
    const payload = { comm: appComm(data, opts.ct, opts.cv, opts.mesh) };
    list.forEach((req, index) => payload["req_" + index] = req);
    const body = JSON.stringify(payload);
    const url = APP + "?_webcgikey=" + encodeURIComponent(method) + "&_=" + Date.now() + "&sign=" + zzcSign(body);
    return fetchJSON(url, body, "uin=o" + data.uin + "; qm_keyst=" + data.authst);
}

async function refreshKey(data) {
    if (!data.refresh_key) return { ok: false, message: "缺少 refresh_key" };
    qlog("续期", "开始刷新 musickey");
    const response = await fetchJSON(MINI, {
        comm: {
            ct: 24,
            cv: 0,
            format: "json",
            tmeAppID: "qqmusic",
            tmeLoginType: data.login_type || "1",
            uin: Number(data.uin),
            authst: data.authst
        },
        req1: {
            module: "music.login.LoginServer",
            method: "Login",
            param: {
                str_musicid: data.uin,
                musicid: Number(data.uin),
                musickey: data.authst,
                refresh_key: data.refresh_key,
                loginMode: 2
            }
        }
    });
    const req = response.req1 || response.req_0;
    const result = req && req.data;
    if (response.code === 0 && req && req.code === 0 && result && result.musickey) {
        data.authst = result.musickey;
        if (result.refresh_key) data.refresh_key = result.refresh_key;
        data.updated_at = Date.now();
        write(QK, data);
        const days = Math.round(Number(result.keyExpiresIn || 0) / 86400);
        qlog("续期", "成功，约 " + days + " 天有效");
        return { ok: true, days };
    }
    const message = "续期被拒绝 code=" + (req && req.code !== undefined ? req.code : response.code);
    qlog("续期", message);
    return { ok: false, message };
}

async function signState(data, actID) {
    const activity = actID || data.act_id || "Z25hHGi";
    const response = await appPost(data, "GetSignInSummary_GetSignInTaskList", [{
        module: "music.actCenter.ActCenterSignNewSvr",
        method: "GetSignInSummary",
        param: { ActID: activity }
    }, {
        module: "music.actCenter.ActCenterSignNewSvr",
        method: "GetSignInTaskList",
        param: { ActID: activity, ScenesID: data.scene_id || "2" }
    }]);
    const summary = response.req_0;
    const tasks = response.req_1;
    if (response.code !== 0 || !summary || summary.code !== 0 || !tasks || tasks.code !== 0) throw new Error("签到状态无效 top=" + response.code + " summary=" + (summary ? summary.code : "缺字段") + " tasks=" + (tasks ? tasks.code : "缺字段"));
    const summaryData = summary.data || {};
    const taskData = tasks.data || {};
    if (summaryData.retCode !== 0 || taskData.retCode !== 0) throw new Error("签到状态 retCode=" + (summaryData.retCode || taskData.retCode));
    const list = (taskData.TaskListInfo || {}).TaskList || {};
    return {
        info: taskData.Info || summaryData.Info || {},
        tasks: Object.assign({}, list.ContinueTaskList || {}, list.MonthTaskList || {}, list.WeekTaskList || {}, list.YearTaskList || {}, list.AccTaskList || {}, list.ByDayTaskList || {})
    };
}

async function dailySign(data, actID) {
    const activity = actID || data.act_id || "Z25hHGi";
    qlog("签到", "查询今日签到状态");
    let state = await signState(data, activity);
    let signedNow = false;
    if (!state.info.IsSignIn) {
        const response = await appPost(data, "SignIn", {
            module: "music.actCenter.ActCenterSignNewSvr",
            method: "SignIn",
            param: { ActID: activity, ScenesID: data.scene_id || "2" }
        });
        const result = response.req_0 && response.req_0.data;
        if (response.code !== 0 || !response.req_0 || response.req_0.code !== 0 || !result || result.retCode !== 0 || !result.Info || !result.Info.IsSignIn) throw new Error("签到接口未确认成功");
        signedNow = true;
        qlog("签到", "今日签到成功");
        state = await signState(data, activity);
    }
    const ready = Object.values(state.tasks).filter(x => x && x.State === 2);
    const names = [];
    for (const task of ready) {
        const response = await appPost(data, "AwardPrize", {
            module: "music.actCenter.ActCenterSignNewSvr",
            method: "AwardPrize",
            param: { ActID: activity, TaskID: task.ID }
        });
        const result = response.req_0 && response.req_0.data;
        if (response.code !== 0 || !response.req_0 || response.req_0.code !== 0 || !result || ![0, 100004].includes(result.retCode)) throw new Error("已签到，但领奖失败");
        const prize = Array.isArray(task.PrizeList) ? task.PrizeList[0] : null;
        names.push(prize && (prize.Name || prize.Value) ? prize.Name || "+" + prize.Value + "金币" : task.Name || task.ID);
        qlog("签到", "奖励领取成功：" + (task.Name || task.ID));
    }
    if (names.length) return (signedNow ? "签到成功，" : "签到奖励补领成功，") + names.join("、");
    if (!signedNow) qlog("签到", "今日已签到，无需重复操作");
    return signedNow ? "签到成功，奖励状态待刷新" : "今日已签到";
}

function excludedTask(task) {
    const text = (task.Name || "") + " " + (task.TaskActTypID || "");
    return /红包雨|集卡|RedPacket/i.test(text);
}

function taskDone(task) {
    return Number(task.State) === 3 || Number(task.TaskMaxTimes || 0) > 0 && Number(task.TaskFinishTime || 0) >= Number(task.TaskMaxTimes);
}

function collectTasks(value, actID, output) {
    if (Array.isArray(value)) {
        for (const item of value) collectTasks(item, actID, output);
        return;
    }
    if (!value || typeof value !== "object") {
        if (typeof value === "string" && value.charAt(0) === "{") {
            try { collectTasks(JSON.parse(value), actID, output); } catch (e) {}
        }
        return;
    }
    const currentAct = value.ActID || value.actID || actID;
    if (value.ID && value.Type !== undefined && value.State !== undefined && Array.isArray(value.PrizeList)) output.push(Object.assign({}, value, { _actID: currentAct || "Z1NRf2o" }));
    for (const key of Object.keys(value)) collectTasks(value[key], currentAct, output);
}

function uniqueTaskList(tasks) {
    const seen = {};
    return tasks.filter(task => {
        const key = task._actID + ":" + task.ID;
        if (!task.ID || seen[key]) return false;
        seen[key] = true;
        return true;
    });
}

async function queryTasks(data) {
    const tasks = [];
    for (const floorID of [161, 71, 193, 123, 144, 104, 347, 77]) {
        const response = await appPost(data, "GetFloors", {
            module: "music.activeCenter.FloorManagerSvr",
            method: "GetFloors",
            param: { Release: 1, PageID: "18NtBy", PersonalityMode: 1, FloorIDs: [floorID] }
        }, { ct: 1, cv: 200305, mesh: "DevopsCoinCenter3" });
        if (response.req_0 && response.req_0.code === 0) collectTasks(response.req_0.data, "Z1NRf2o", tasks);
    }
    const moduleQueries = [
        ["Z1NRf2o", "ZGp4ja"],
        ["1nsAQf", "Z1jtHy7"],
        ["BwSXf", "Z2nBCLV"],
        ["VdPm8", "Z2nBCLV"]
    ];
    for (const query of moduleQueries) {
        const response = await appPost(data, "GetTaskModules", {
            module: "music.activeCenter.ActTaskNewSvr",
            method: "GetTaskModules",
            param: { actID: query[0], taskModuleIDs: [query[1]] }
        });
        if (response.req_0 && response.req_0.code === 0) collectTasks(response.req_0.data, query[0], tasks);
    }
    for (const method of ["EatMainPage", "SleepMainPage"]) {
        const response = await appPost(data, method, { module: "music.actCenter.CoinsActiveSvr", method, param: { PageID: "" } });
        if (response.req_0 && response.req_0.code === 0) collectTasks(response.req_0.data, "GHs5y", tasks);
    }
    const result = uniqueTaskList(tasks);
    qlog("任务", "查询到 " + result.length + " 项任务");
    return result;
}

function taskResult(response) {
    const req = response && response.req_0;
    const result = req && req.data;
    if (!response || response.code !== 0 || !req || req.code !== 0 || !result || result.retCode !== 0) throw new Error("任务接口 code=" + (req ? req.code : response && response.code) + " ret=" + (result && result.retCode));
    return result;
}

function mergeTask(task, result) {
    if (result.taskStatusInfo) Object.assign(task, result.taskStatusInfo);
    return Array.isArray(result.adTaskList) ? result.adTaskList : [];
}

async function awardTask(data, task) {
    qlog("领奖", "开始领取：" + (task.Name || task.ID));
    const result = taskResult(await appPost(data, "AwardTaskPrize", {
        module: "music.activeCenter.ActTaskNewSvr",
        method: "AwardTaskPrize",
        param: { actID: task._actID || "Z1NRf2o", TaskID: task.ID }
    }));
    qlog("领奖", (task.Name || task.ID) + " 领取成功，+" + Number(result.awardValue || 0));
    return { result, chained: mergeTask(task, result) };
}

async function coinBalance(data) {
    try {
        const response = await appPost(data, "QueryWithdrawTierInfo", {
            module: "music.adsEarning.PointWithdrawSvr",
            method: "QueryWithdrawTierInfo",
            param: { placeholder: "" }
        });
        const balance = response.req_0 && response.req_0.data && response.req_0.data.pointBalance;
        if (typeof balance === "number") return balance;
    } catch (e) {
        qlog("余额", "查询失败：" + errText(e));
    }
    return null;
}

function hash33(text) {
    let hash = 5381;
    for (let i = 0; i < text.length; i++) hash = (hash + (hash << 5) + text.charCodeAt(i)) & 0x7fffffff;
    return hash;
}

function rotateLeft(value, bits) {
    return value << bits | value >>> (32 - bits);
}

function sha1Hex(text) {
    const input = unescape(encodeURIComponent(text));
    const words = [];
    for (let i = 0; i < input.length; i++) words[i >> 2] = (words[i >> 2] || 0) | input.charCodeAt(i) << (24 - i % 4 * 8);
    words[input.length >> 2] = (words[input.length >> 2] || 0) | 0x80 << (24 - input.length % 4 * 8);
    words[((input.length + 8 >> 6) + 1) * 16 - 1] = input.length * 8;
    let h0 = 0x67452301;
    let h1 = 0xefcdab89;
    let h2 = 0x98badcfe;
    let h3 = 0x10325476;
    let h4 = 0xc3d2e1f0;
    const w = new Array(80);
    for (let offset = 0; offset < words.length; offset += 16) {
        for (let i = 0; i < 80; i++) w[i] = i < 16 ? words[offset + i] || 0 : rotateLeft(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
        let a = h0, b = h1, c = h2, d = h3, e = h4;
        for (let i = 0; i < 80; i++) {
            let f, k;
            if (i < 20) {
                f = b & c | ~b & d;
                k = 0x5a827999;
            } else if (i < 40) {
                f = b ^ c ^ d;
                k = 0x6ed9eba1;
            } else if (i < 60) {
                f = b & c | b & d | c & d;
                k = 0x8f1bbcdc;
            } else {
                f = b ^ c ^ d;
                k = 0xca62c1d6;
            }
            const temp = (rotateLeft(a, 5) + f + e + k + w[i]) | 0;
            e = d;
            d = c;
            c = rotateLeft(b, 30);
            b = a;
            a = temp;
        }
        h0 = h0 + a | 0;
        h1 = h1 + b | 0;
        h2 = h2 + c | 0;
        h3 = h3 + d | 0;
        h4 = h4 + e | 0;
    }
    return [h0, h1, h2, h3, h4].map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
}

function bytesToBase64(bytes) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let output = "";
    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i], b = i + 1 < bytes.length ? bytes[i + 1] : 0, c = i + 2 < bytes.length ? bytes[i + 2] : 0;
        const value = a << 16 | b << 8 | c;
        output += chars[value >>> 18 & 63] + chars[value >>> 12 & 63];
        output += i + 1 < bytes.length ? chars[value >>> 6 & 63] : "=";
        output += i + 2 < bytes.length ? chars[value & 63] : "=";
    }
    return output;
}

function zzcSign(payload) {
    const hash = sha1Hex(payload).toUpperCase();
    const one = [23, 14, 6, 36, 16, 7, 19].map(i => hash[i]).join("");
    const two = [16, 1, 32, 12, 19, 27, 8, 5].map(i => hash[i]).join("");
    const scramble = [89, 39, 179, 150, 218, 82, 58, 252, 177, 52, 186, 123, 120, 64, 242, 133, 143, 161, 121, 179];
    const bytes = scramble.map((value, i) => value ^ parseInt(hash.slice(i * 2, i * 2 + 2), 16));
    return ("zzc" + one + bytesToBase64(bytes).replace(/[\\/+=]/g, "") + two).toLowerCase();
}

async function run() {
  const data=read(QK,null);
  if(!data||!data.uin||!data.authst){console.log("[QQMusic] 尚未获取登录凭证，请打开金币签到页");return;}
  const lockKey="qqmusic_egern_lock";
  if(Date.now()-Number(ctx.storage.get(lockKey)||0)<25*60000)return;
  ctx.storage.set(lockKey,String(Date.now()));
  try {
    const today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
    const first=data.last_daily!==today;
    const messages=[];
    if(first){
      if(data.refresh_key){try{const renewal=await refreshKey(data);messages.push(renewal.ok?"凭证续期成功":"凭证续期未完成");}catch(e){messages.push("凭证续期检查失败");}}
      messages.push(await dailySign(data));
      data.last_daily=today;write(QK,data);
    }
    // Cron 每五分钟触发；奖励查询最多每30分钟一次，避免过度请求。
    if(!first && Date.now()-Number(data.last_check||0)<30*60000)return;
    const tasks=await queryTasks(data);
    let coins=0,awards=0,failed=0;
    for(const task of tasks){
      if(excludedTask(task)||Number(task.State)!==2)continue;
      try{const result=await awardTask(data,task);coins+=Number(result.result.awardValue||0);awards++;}catch(e){failed++;}
    }
    const current=await coinBalance(data);
    data.last_check=Date.now();write(QK,data);
    if(first||awards||failed)ctx.notify({title:"QQ音乐",subtitle:"签到及已完成任务奖励",body:messages.concat(["领奖 "+awards+" 次，+"+coins+" 金币","余额："+(current===null?"未知":current+" 金币"),...(failed?["领奖失败 "+failed+" 项"]:[])]).join("\n")});
  }catch(e){console.log("[QQMusic] 执行失败");ctx.notify({title:"QQ音乐",subtitle:"执行失败",body:"请查看账号登录状态或稍后重试"});}
  finally{ctx.storage.delete(lockKey);}
}

if(ctx.request)return await capture();
await run();
}
