// 拼多多百亿补贴会员普通打卡 - Egern
// 接口参考：ZenMoFiShi pdddk.js v1.0.0 (2026-12-19)
// https://github.com/ZenmoFeiShi/Qx/blob/main/pdddk.js
// 仅使用本人同域登录会话，不跨域合并 Cookie，不绕过风控，不抽奖。
export default async function(ctx) {
  const host="https://m.pinduoduo.net";
  const api=host+"/proxy/api/api/brand-burberry/bybt_point/";
  const key="pdd_egern_member_v1";
  const notify=(subtitle,body)=>ctx.notify({title:"拼多多打卡",subtitle,body});
  const load=()=>{try{return JSON.parse(ctx.storage.get(key)||"{}");}catch(_){return {};}};
  const save=s=>ctx.storage.set(key,JSON.stringify(s));
  if(ctx.request){
    try {
      const url=String(ctx.request.url||"");
      if(!url.startsWith(api)&&!url.startsWith(host+"/tandy_vase.html"))return;
      const headers=ctx.request.headers;
      const cookies={};
      for(const part of String(headers.get("cookie")||"").split(";")){
        const i=part.indexOf("=");
        if(i>0)cookies[part.slice(0,i).trim()]=part.slice(i+1).trim();
      }
      const token=cookies.PDDAccessToken||"";
      const uid=cookies.pdd_user_id||(url.match(/[?&]pdduid=(\d+)(?:&|$)/)||[])[1]||"";
      if(!token||!/^[1-9]\d*$/.test(uid)){console.log("[拼多多打卡] 会员页面已匹配，会话信息不完整");return;}
      const old=load();
      const state={uid,token,cookies,ua:headers.get("user-agent")||"",savedAt:Date.now()};
      save(state);
      if(old.token!==token||old.uid!==uid)notify("会员登录会话已保存","可手动运行普通打卡。会话仅保存在本机。");
    }catch(_){console.log("[拼多多打卡] 会话保存失败");}
    return;
  }
  const st=load();
  if(!st.token||!st.uid){notify("尚未获取登录会话","请打开拼多多百亿补贴会员打卡页面，再手动运行。");return;}
  const page=host+"/tandy_vase.html?__rp_name=xbrand_points_landing&access_from=home&anchor_module=point_sign_module";
  const post=async (path,data)=>{
    const cookie=Object.entries(st.cookies||{}).map(([k,v])=>k+"="+v).join("; ");
    const headers={"Accept":"application/json","Content-Type":"application/json;charset=UTF-8","Origin":host,"Referer":page,"Cookie":cookie,"p-mode":"1"};
    if(st.ua)headers["User-Agent"]=st.ua;
    const response=await ctx.http.post(api+path+"?pdduid="+encodeURIComponent(st.uid),{headers,body:JSON.stringify(data),timeout:20000,redirect:"error",credentials:"omit"});
    if(response.status===401||response.status===403)throw Error("登录失效或访问受限，请在 App 内重新登录或验证");
    if(response.status!==200)throw Error("HTTP "+response.status);
    const j=await response.json();
    const code=Number(j.error_code??j.errorCode??0);
    const msg=String(j.error_msg||j.errorMsg||j.message||"");
    if([40001,40003,43058].includes(code))throw Error("登录会话失效，请重新打开会员页面");
    if([54001,54002,54003,43042,10018].includes(code)||/风控|验证|拦截|频繁|异常|anti/i.test(msg))throw Error("平台要求验证，请在 App 内手动完成；已停止");
    if(j.success===false||code!==0)throw Error("接口未确认成功（"+code+"）");
    return j.result||j.data||{};
  };
  const status=d=>{
    const s=d.signIn||d.sign_in;
    if(!s)return {state:"unknown",points:d.point??d.userPoint,days:null};
    const items=s.sevenSignItemList||s.seven_sign_item_list||[];
    const today=Array.isArray(items)?items.find(x=>x&&(x.todayItem===true||x.today_item===true)):null;
    let state="unknown";
    if(today&&(today.isDraw===true||today.is_draw===true))state="draw";
    else if(today&&Number(today.status)===0)state="can";
    else if(today&&[1,3].includes(Number(today.status)))state="signed";
    return {state,points:d.point??d.userPoint,days:s.signInStatus??s.sign_in_status};
  };
  const summary=x=>[x.points!=null?"积分："+x.points:"",x.days!=null?"连续打卡："+x.days+" 天":""].filter(Boolean).join("\n");
  try{
    const before=status(await post("index",{access_from:"home",isPostRisk:true}));
    if(before.state==="signed"){notify("今日已打卡",summary(before)||"无需重复操作");return;}
    if(before.state==="draw"){notify("今日为抽奖日","请在 App 内手动操作");return;}
    if(before.state!=="can"){notify("打卡状态未确认","请在 App 内检查会员打卡页面");return;}
    await post("manual_sign",{is_draw:false,isPostRisk:true});
    const after=status(await post("index",{access_from:"home",isPostRisk:true}));
    notify(after.state==="signed"?"今日打卡成功":"打卡结果待确认",summary(after)||"请在 App 内查看");
  }catch(e){notify("打卡未完成",String(e.message||"请求失败").slice(0,100));}
}
