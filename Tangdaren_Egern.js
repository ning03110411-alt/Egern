// 汤小嘟养成记：独立编写的 Egern 状态查询版
// 接口参考：Xhy333 的 Tangdaren.js (2026-12-13)
// https://github.com/Xhy333/QuantumultX/blob/main/ZDH/Tangdaren.js
// 只查询本人已登录账号；不执行任务上报、兑换、抽奖或登录绕过。
export default async function(ctx) {
  const origin = "https://31536475456-tangdaren-pod.app.weimobcloud.com";
  const key = "tangdaren_egern_sessions_v1";
  const read = () => { try { return JSON.parse(ctx.storage.get(key) || "[]"); } catch (_) { return []; } };
  const notice = (subtitle, body) => ctx.notify({title:"汤小嘟养成记", subtitle, body});
  const validWid = x => /^\d{4,}$/.test(String(x || ""));
  const validToken = x => typeof x === "string" && x.length >= 12 && x.length < 8192 && !/[\r\n]/.test(x);
  const save = (wid, token) => {
    if (!validWid(wid) || !validToken(token)) return false;
    wid=String(wid);
    const list=read();
    const old=list.find(x=>x.wid===wid);
    const next=list.filter(x=>x.wid!==wid);
    next.push({wid,token,savedAt:Date.now()});
    ctx.storage.set(key,JSON.stringify(next.slice(-10)));
    console.log("[汤小嘟 v2] 登录会话已保存");
    if(!old||old.token!==token)notice("登录会话已保存","可手动运行状态查询。凭证仅保存在本机。");
    return true;
  };
  const findWid = (obj, depth=0) => {
    if(!obj||typeof obj!=="object"||depth>4)return "";
    for(const k of ["wid","wxWid","userWid","wmWid","widStr"])if(validWid(obj[k]))return String(obj[k]);
    for(const v of Object.values(obj))if(v&&typeof v==="object"){const x=findWid(v,depth+1);if(x)return x;}
    return "";
  };
  if (ctx.request) {
    const url=String(ctx.request.url||"");
    if(!url.startsWith(origin+"/h5/"))return;
    const path=url.slice(origin.length).split("?")[0];
    const headers=ctx.request.headers;
    const readWid = value => (String(value||"").match(/[?&](?:wid|wxWid|userWid|wmWid)=(\d{4,})(?:&|$)/i)||[])[1]||"";
    const wid=readWid(url)||headers.get("x-wid")||headers.get("wid")||headers.get("x-wx-wid")||readWid(headers.get("referer"));
    const token=headers.get("token")||"";
    if(ctx.response){
      let bytes;
      try{
        bytes=new Uint8Array(await ctx.response.arrayBuffer());
        if(ctx.response.status>=200&&ctx.response.status<300){
          const data=JSON.parse(new TextDecoder().decode(bytes));
          const d=data.data||data;
          if(path==="/h5/open/login"){
            if(!save(findWid(d),d.token||d.accessToken||d.access_token||""))console.log("[汤小嘟 v2] 登录响应已触发，但未找到完整会话");
          }else if(path==="/h5/user/info"){
            if(!save(findWid(d)||wid,token))console.log("[汤小嘟 v2] 用户状态响应已触发，但会话字段不完整");
          }
        }else console.log("[汤小嘟 v2] 响应 HTTP "+ctx.response.status);
      }catch(_){console.log("[汤小嘟 v2] 响应处理失败");}
      return bytes?{body:bytes}:undefined;
    }
    try{
      if(!save(wid,token))console.log("[汤小嘟 v2] 请求已触发 "+path+"，会话字段不完整");
    }catch(_){console.log("[汤小嘟 v2] 会话处理失败");}
    return;
  }
  const accounts = read();
  if (!accounts.length) {
    notice("尚无登录会话","请保持 Egern 运行，打开微信汤小嘟养成记游戏主页，再手动运行。");
    return;
  }
  const query = async (account, path, extra={}) => {
    const params = Object.assign({wid:account.wid}, extra);
    const qs = Object.entries(params).map(([k,v])=>encodeURIComponent(k)+"="+encodeURIComponent(v)).join("&");
    const response = await ctx.http.get(origin+path+"?"+qs, {
      headers:{"token":account.token,"cloud-app-id":"31536475456-tangdaren-pod","Accept":"application/json","Origin":origin,"Referer":"https://servicewechat.com/wx532ecb3bdaaf92f9/306/page-frame.html"},
      timeout:15000, redirect:"error", credentials:"omit"
    });
    if (response.status !== 200) throw Error("HTTP "+response.status);
    const result = await response.json();
    const ok = typeof result.code === "object" && result.code !== null
      ? String(result.code.errcode)==="0" : String(result.code)==="200";
    if (!ok) throw Error("接口未确认成功");
    return result.data;
  };
  const report=[];
  const daily=["CLEAN","FEED","STROKE","WATER"];
  const names=["打扫","喂食","抚摸","喂水"];
  for (const [i,account] of accounts.entries()) {
    if (!validWid(account.wid) || !validToken(account.token)) continue;
    try {
      const data=await query(account,"/h5/user/info") || {};
      const pig=data.currentPig;
      const coin=Number(data.coinBalance);
      const done=Array.isArray(data.completedInteractionTypes) ? data.completedInteractionTypes.map(x=>String(x).toUpperCase()) : [];
      const pending=names.filter((_,j)=>!done.includes(daily[j]));
      report.push("账号 "+(i+1)+"："+
        (pig ? "小猪 Lv."+(pig.levelNo||"?")+(Number(pig.pigStatus)===2?"（满级）":"") : data.currentPigId!=null?"有小猪":"栏位空")+
        "｜嘟嘟币 "+(Number.isFinite(coin)?coin:"未知"));
      report.push("今日互动 "+(4-pending.length)+"/4"+(pending.length?"，待完成："+pending.join("、"):""));
      try {
        const col=await query(account,"/h5/collection/statistics");
        if(Array.isArray(col)) report.push("图鉴："+col.filter(x=>Number(x?.pigCount)>0).length+" 种，共 "+col.reduce((n,x)=>n+(Number(x?.pigCount)||0),0)+" 只");
      }catch(_){}
      try {
        const cfg=await query(account,"/h5/game-config/rarePigProbability");
        if(Number(cfg?.blindBoxCoinCost)>0) report.push("盲盒价格："+Number(cfg.blindBoxCoinCost)+" 币（仅提醒）");
      }catch(_){}
      try {
        const p=await query(account,"/h5/exchange-product/page",{page:1,pageSize:20});
        const rows=Array.isArray(p)?p:Array.isArray(p?.data)?p.data:[];
        const affordable=rows.filter(x=>x?.coinPrice!=null&&Number.isFinite(coin)&&Number(x.coinPrice)>=0&&Number(x.coinPrice)<=coin);
        report.push("当前页可兑换："+(affordable.length?affordable.slice(0,4).map(x=>String(x.productName||"商品")+" "+x.coinPrice+" 币").join("；"):"暂无"));
      }catch(_){}
    } catch (_) {report.push("账号 "+(i+1)+"：查询失败，请重新进入小程序或检查网络。");}
  }
  notice("每日状态报告",report.join("\n")||"没有可用会话");
}
