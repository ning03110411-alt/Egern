// 芜优停车 - Egern 原生适配
// 原作者 ZenMoFiShi；原版 2026-12-17 00:11
// https://github.com/ZenmoFeiShi/Qx/blob/main/wytc.js
// 原版 blob: bd6a9da6e478e020b7b0e122f7bfca34d01dac65
// 保留正常签到、任务领取及已完成奖励；未完成导航任务需手动完成。
// 凭证只保存在 Egern 本地。
export default async function(ctx) {
const WYTC_NAME = "芜优停车";
const WYTC_STATE_KEY = "wytc_egern_state_v1";
const WYTC_BASE = "https://parking.whcsbc.com";
const WYTC_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 27_2_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.81(0x1800512c) NetType/WIFI Language/zh_CN";
const WYTC_REFERER = "https://servicewechat.com/wxf5fd3fbd756d622e/179/page-frame.html";

function wytcHeader(headers, name) {
    return headers && typeof headers.get === "function" ? String(headers.get(name) || "") : "";
}

function wytcLoad() {
    try { return JSON.parse(ctx.storage.get(WYTC_STATE_KEY) || "{}") || {}; } catch (e) { return {}; }
}

function wytcSave(state) {
    ctx.storage.set(WYTC_STATE_KEY, JSON.stringify(state));
}

function wytcNotify(title, body) {
    ctx.notify({title: WYTC_NAME, subtitle: title, body: body || ""});
}

function wytcLog(text) {
    console.log("[芜优停车] " + text);
}

function wytcError(err) {
    return (err && (err.message || err.error)) || String(err || "未知错误");
}

function wytcSleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function wytcApplyToken(token, userCode, source) {
    token = String(token || "").trim();
    if (!/^[0-9A-Za-z_-]{16,80}$/.test(token)) return false;
    const st = wytcLoad();
    const first = !st.token;
    let changed = false;
    if (st.token !== token) {
        delete st.userCode;
        delete st.accountName;
        st.token = token;
        changed = true;
    }
    if (userCode && st.userCode !== String(userCode)) {
        st.userCode = String(userCode);
        changed = true;
    }
    if (!changed) return false;
    st.updatedAt = Date.now();
    wytcSave(st);
    wytcLog("CK 已" + (first ? "获取" : "更新") + "（" + source + "）");
    if (first) wytcNotify("CK 获取成功", "登录凭证已自动保存，每日自动签到并进行积分任务");
    return true;
}

function wytcCaptureRequest(req) {
    const headers = (req && req.headers) || {};
    let token = wytcHeader(headers, "x-token").trim();
    let userCode = "";
    if (!token) {
        const cookie = wytcHeader(headers, "cookie");
        const m = cookie.match(/(?:^|;\s*)nervsid=([^;]+)/);
        if (m) token = decodeURIComponent(m[1]).trim();
    }
    if (req && req.url) {
        const um = String(req.url).match(/[?&]userCode=([^&]+)/);
        if (um) {
            try {
                const u = JSON.parse(decodeURIComponent(um[1]));
                if (u && u.userToken && !token) token = String(u.userToken).trim();
                if (u && u.userCode) userCode = String(u.userCode);
            } catch (e) {}
        }
    }
    wytcApplyToken(token, userCode, "请求");
}

function wytcCaptureResponse(resp) {
    const body = resp;
    if (!body || typeof body !== "string") return;
    let json = null;
    try { json = JSON.parse(body); } catch (e) { return; }
    const data = json && json.data;
    if (data && data.userToken) {
        wytcApplyToken(data.userToken, data.userCode ? String(data.userCode) : "", "登录响应");
    }
}

function wytcFetch(method, path, payload, token) {
    const headers = {
        "Accept": "*/*",
        "Content-Type": "application/json",
        "X-Token": token,
        "cookie": "nervsid=" + token,
        "Referer": WYTC_REFERER,
        "User-Agent": WYTC_UA,
        "organize": "[object Null]",
        "thToken": ""
    };
    const opts = {headers, timeout: 20000, redirect: "error", credentials: "omit"};
    if (payload !== null && payload !== undefined) opts.body = JSON.stringify(payload);
    return method === "GET" ? ctx.http.get(WYTC_BASE + path, opts) : ctx.http.post(WYTC_BASE + path, opts);
}

function wytcIsOk(json) {
    return !!(json && (json.success === true || String(json.code) === "200"));
}

async function wytcApi(method, path, payload, token) {
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await wytcFetch(method, path, payload, token);
            const text = await res.text();
            let json = null;
            try { json = JSON.parse(text); } catch (e) {}
            const status = Number(res && res.status) || 0;
            const authCode = json ? String(json.code || "") : "";
            if (status === 401 || status === 403 || (json && (/NeedLogin|LoginInvalid|AccountDisable/.test(authCode) || json.errType === "AuthorizationError"))) {
                const err = new Error((json && json.msg) || "需要登录");
                err.needLogin = true;
                throw err;
            }
            if (json) return { status: status, json: json };
            if (status === 200 && !text) return { status: status, json: {} };
            throw new Error("返回内容异常（HTTP " + status + "）");
        } catch (e) {
            if (e && e.needLogin) throw e;
            lastErr = e;
            if (attempt < 2) await wytcSleep(1200 + attempt * 800);
        }
    }
    throw lastErr;
}

async function wytcTask() {
    const state = wytcLoad();
    const token = String(state.token || "");
    if (!token) {
        wytcNotify("尚未获取 CK", "请打开芜优停车小程序并进入一次，Egern 会自动捕获登录凭证");
        return;
    }

    const me = await wytcApi("GET", "/app/api/objs/CurrentUser", null, token);
    if (!wytcIsOk(me.json)) throw new Error(me.json.msg || "登录状态校验失败");
    const accountName = String((me.json.data || {}).accountName || "");
    if (accountName && accountName !== state.accountName) {
        state.accountName = accountName;
        wytcSave(state);
    }

    const lines = [];
    let progress = 0;
    let pointsBefore = null;
    let pointsAfter = null;

    try {
        const pd = await wytcApi("GET", "/app/api/objs/user_point/detail", null, token);
        if (wytcIsOk(pd.json)) pointsBefore = Number((pd.json.data || {}).point);
    } catch (e) {
        if (e && e.needLogin) throw e;
    }

    const listRes = await wytcApi("GET", "/app/api/objs/user_task/user_task_list", null, token);
    if (!wytcIsOk(listRes.json)) throw new Error(listRes.json.msg || "任务列表获取失败");
    let tasks = Array.isArray(listRes.json.data) ? listRes.json.data : [];

    const signTask = tasks.find(t => t && t.taskKey === "sign_in");
    if (!signTask || Number(signTask.taskStatus) !== 3) {
        try {
            const r = await wytcApi("GET", "/app/api/objs/user_task/sign_in", null, token);
            if (wytcIsOk(r.json)) {
                const p = Number((r.json.data || {}).point) || 0;
                lines.push("签到：成功" + (p > 0 ? " +" + p + " 积分" : ""));
                progress++;
            } else if (/已签到/.test(String(r.json.msg || ""))) {
                lines.push("签到：今日已签到");
            } else {
                lines.push("签到：失败（" + (r.json.msg || r.json.code || "未知") + "）");
            }
        } catch (e) {
            if (e && e.needLogin) throw e;
            lines.push("签到：失败（" + wytcError(e) + "）");
        }
    } else {
        lines.push("签到：今日已签到");
    }

    const tried = {};
    const manual = [];
    for (let pass = 0; pass < 4; pass++) {
        const tr = await wytcApi("GET", "/app/api/objs/user_task/user_task_list", null, token);
        if (!wytcIsOk(tr.json)) break;
        tasks = Array.isArray(tr.json.data) ? tr.json.data : [];
        let did = false;
        for (let i = 0; i < tasks.length; i++) {
            const t = tasks[i];
            if (!t || !t.taskKey || t.taskKey === "sign_in") continue;
            if (t.taskStatus === undefined || t.taskStatus === null) continue;
            const st = Number(t.taskStatus);
            const name = t.taskName || t.taskKey;
            const mark = t.taskKey + ":" + st;
            if (tried[mark]) continue;

            if (st === 0) {
                tried[mark] = 1;
                try {
                    const r = await wytcApi("POST", "/app/api/objs/user_task/receive_task", { taskKey: t.taskKey }, token);
                    if (wytcIsOk(r.json)) {
                        wytcLog("领取任务：" + name);
                        did = true;
                    } else {
                        lines.push(name + "：领取任务失败（" + (r.json.msg || r.json.code || "未知") + "）");
                    }
                } catch (e) {
                    if (e && e.needLogin) throw e;
                    lines.push(name + "：领取任务失败（" + wytcError(e) + "）");
                }
            } else if (st === 2) {
                tried[mark] = 1;
                try {
                    const r = await wytcApi("POST", "/app/api/objs/user_task/receive_task_reward", { taskKey: t.taskKey }, token);
                    if (wytcIsOk(r.json)) {
                        const p = Number((r.json.data || {}).point) || 0;
                        lines.push(name + "：领取成功" + (p > 0 ? " +" + p + " 积分" : ""));
                        progress++;
                        did = true;
                    } else {
                        lines.push(name + "：领取失败（" + (r.json.msg || r.json.code || "未知") + "）");
                    }
                } catch (e) {
                    if (e && e.needLogin) throw e;
                    lines.push(name + "：领取失败（" + wytcError(e) + "）");
                }
            } else if (st === 1) {
                if (manual.indexOf(name) < 0) manual.push(name);
            }
        }
        if (!did) break;
    }

    try {
        const pd2 = await wytcApi("GET", "/app/api/objs/user_point/detail", null, token);
        if (wytcIsOk(pd2.json)) pointsAfter = Number((pd2.json.data || {}).point);
    } catch (e) {
        if (e && e.needLogin) throw e;
    }

    let diff = 0;
    if (pointsBefore !== null && pointsAfter !== null) {
        diff = pointsAfter - pointsBefore;
        lines.push("积分：" + pointsBefore + " → " + pointsAfter + (diff ? "（" + (diff > 0 ? "+" : "") + diff + "）" : ""));
    } else if (pointsAfter !== null) {
        lines.push("当前积分：" + pointsAfter);
    }
    if (manual.length) lines.push("需手动：" + manual.join("、"));

    let title;
    if (diff > 0) title = "今日任务 +" + diff + " 积分";
    else if (progress > 0) title = "任务执行完成";
    else title = manual.length ? "签到检查完成，部分任务需手动" : "本轮检查完成";

    const body = lines.join("\n");
    wytcLog(body.replace(/\n/g, " | "));
    wytcNotify(title, body);
}

if (ctx.response) {
    const bytes = new Uint8Array(await ctx.response.arrayBuffer());
    try { wytcCaptureResponse(new TextDecoder().decode(bytes)); } catch(e) { wytcLog("登录响应处理失败"); }
    return {body: bytes};
}
if (ctx.request) {
    try { wytcCaptureRequest(ctx.request); } catch(e) { wytcLog("凭证处理失败"); }
    return;
}
try {
    await wytcTask();
} catch(err) {
    wytcLog("任务执行失败");
    if (err && err.needLogin) wytcNotify("CK 已失效", "请打开芜优停车小程序重新登录");
    else wytcNotify("任务失败", "请检查网络或登录状态后重试");
}

}
