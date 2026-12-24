import app from "vinext/server/fetch-handler";

type Config = { SUPABASE_URL?: string; SUPABASE_PUBLISHABLE_KEY?: string; SHOP_OWNER?: string; SHOP_OWNER_ID?: string };
const cookie = "__Host-beka";
const secure = { "Cache-Control":"private, no-store", "Referrer-Policy":"same-origin", "X-Content-Type-Options":"nosniff" };
function session(value:string, seconds:number) {
  return cookie+"="+value+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age="+seconds;
}
function redirect(location:string, token="", ttl=0) {
  return new Response(null,{status:303,headers:{...secure,Location:location,"Set-Cookie":session(token,ttl)}});
}
function standaloneForm(next:string, message="",code=200, show=true, register=false) {
  return page(`<h1>${next==='/admin'?'เข้าสู่ระบบหลังร้าน':register?'สมัครสมาชิกใหม่':'เข้าสู่ระบบสมาชิก'}</h1><p role="status">${message}</p>
${show?`<form method="post" action="${register?"/signup":"/login?return_to="+next}">
<label>อีเมล<input name="email" type="email" autocomplete="email" maxlength="254" required></label>
<label>รหัสผ่าน<input name="password" type="password" autocomplete="${register?'new-password':'current-password'}" maxlength="128" required></label>
${register?'<label>ยืนยันรหัสผ่าน<input type="password" name="confirm" autocomplete="new-password" minlength="10" maxlength="128" required></label><p>ใช้รหัสผ่านอย่างน้อย 10 ตัวอักษร จากนั้นกรอกรหัส 6 หลักที่ส่งไปทางอีเมล</p>':''}
<button name="mode" value="${register?'signup':'login'}">${register?'สมัครและรับรหัสทางอีเมล':'เข้าสู่ระบบ'}</button></form>`:""}
<p>${next==='/admin'?'<a href="/account">ไปหน้าสมาชิก</a>':register?'<a href="/login">มีบัญชีแล้ว เข้าสู่ระบบ</a>':'<a href="/signup">สมัครสมาชิกใหม่</a>'}</p>
${next==='/admin'?'':'<p><a href="/verify-email">มีรหัสยืนยันแล้ว หรือขอรหัสใหม่</a></p>'}`,code);
}
function page(content:string,code:number) {
  return new Response(`<!doctype html><html lang="th"><meta charset="utf-8"><meta name="referrer" content="same-origin"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>บัญชีสมาชิก | BEKA SHOP</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff7eb;color:#392421;font:16px/1.6 system-ui,sans-serif;display:grid;min-height:100svh;place-items:center;padding:16px}
main{width:min(420px,100%);padding:30px;background:white;border:1px solid #f1ddcf;border-radius:24px;box-shadow:0 12px 45px #76370910}
a{color:#92411a}strong{font-size:22px;color:#c64c09}h1{font-size:25px;margin:10px 0}input,button{display:block;width:100%;padding:12px;border:1px solid #d9c8bc;border-radius:12px;margin:4px 0 14px;font:inherit}
button{background:#993612;color:white;font-weight:bold;cursor:pointer;border:none}button+button{color:#81300c;background:#fff0da}p{color:#81401f}.otp{font-size:24px;text-align:center;letter-spacing:.35em;padding-left:calc(12px + .35em);font-variant-numeric:tabular-nums}
.secondary{background:#fff0da;color:#81300c}small{display:block;margin-bottom:12px;color:#754322}
input:focus-visible,button:focus-visible,a:focus-visible{outline:3px solid #176882;outline-offset:3px}
@media(max-width:400px){main{padding:20px}input{min-width:0}}</style>
<main><strong>BEKA SHOP</strong>${content}
<a href="/">กลับหน้าร้าน</a></main></html>`,{status:code,headers:{...secure,"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
function standaloneVerification(email="",message="กรอกรหัส 6 หลักจากอีเมลของ BEKA SHOP",status=200) {
  const address=email.replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  return page(`<h1>ยืนยันอีเมล</h1><p role="status">${message}</p>
<form method="post" action="/verify-email">
<label>อีเมลที่ใช้สมัคร<input name="email" type="email" autocomplete="email" maxlength="254" required value="${address}"></label>
<label>รหัสยืนยัน 6 หลัก<input class="otp" name="otp" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" minlength="6" placeholder="000000" required></label>
<button name="mode" value="verify">ยืนยันการสมัคร</button>
<small>หากยังไม่ได้รับรหัส ให้ตรวจโฟลเดอร์สแปมและที่อยู่อีเมลก่อนขอรหัสใหม่</small>
<button class="secondary" name="mode" value="resend" formnovalidate>ส่งรหัสใหม่</button>
</form><p><a href="/login">เข้าสู่ระบบ</a> · <a href="/signup">กลับไปสมัครใหม่</a></p>`,status);
}

async function handle(req:Request, config:Config, forward:(request:Request)=>Promise<Response>) {
  const u=new URL(req.url), legacy=u.pathname==="/signin-with-chatgpt";
  const verify=u.pathname==="/verify-email";
  const sign=verify||legacy||u.pathname==="/signup"||u.pathname==="/login";
  const next=u.pathname!=="/signup"&&u.searchParams.get("return_to")==="/admin"?"/admin":"/account";
  const host=(config.SUPABASE_URL||"").trim().replace(/\/$/,""), key=config.SUPABASE_PUBLISHABLE_KEY?.trim()||"";
  const ready=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(host)&&key.startsWith("sb_publishable_");
  const token=req.headers.get("cookie")?.split(/;\s*/).find(x=>x.startsWith(cookie+"="))?.slice(cookie.length+1)||"";
  async function auth(path:string, data?:object, jwt?:string){
    return fetch(host+"/auth/v1/"+path,{method:data?"POST":"GET",headers:{apikey:key,"Content-Type":"application/json",...(jwt?{Authorization:"Bearer "+jwt}:{})},body:data?JSON.stringify(data):undefined,redirect:"manual",signal:AbortSignal.timeout(15000)});
  }
  if(u.pathname==="/logout"||u.pathname==="/signout-with-chatgpt"){
    if(ready&&token)await auth("logout?scope=local",{},token).catch(()=>null);
    return redirect("/");
  }
  if(sign){
    const reg=u.pathname==="/signup"||(legacy&&next!=="/admin"&&u.searchParams.get("mode")==="signup");
    if(req.method==="GET"){
      const location=verify?"/?auth=verify":reg?"/?auth=signup":next==="/admin"?"/admin?auth=login":"/?auth=login";
      return new Response(null,{status:302,headers:{...secure,Location:location}});
    }
    const modal=req.headers.get('x-beka-modal')==='1';
    function form(target:string,message='',status=200,show=true,register=false){
      return modal?Response.json({step:register?'signup':'login',message},{status,headers:secure}):standaloneForm(target,message,status,show,register);
    }
    function verification(email='',message='กรอกรหัส 6 หลักจากอีเมลของ BEKA SHOP',status=200){
      return modal?Response.json({step:'verify',message},{status,headers:secure}):standaloneVerification(email,message,status);
    }
    function signedIn(target:string,value:string,ttl:number){
      return modal?Response.json({signed:true},{headers:{...secure,'Set-Cookie':session(value,ttl)}}):redirect(target,value,ttl);
    }
    if(!ready){
      console.error("auth.config",{
        url:!host?"missing":/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(host)?"ok":"invalid",
        key:!key?"missing":key.startsWith("sb_publishable_")?"ok":"invalid"
      });
      return form(next,"ระบบสมาชิกยังไม่พร้อม กรุณาติดต่อร้าน",503,false,reg);
    }
    if(req.method!=="POST"||req.headers.get("origin")!==u.origin||!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))return form(next,"ตรวจสอบที่มาของแบบฟอร์มไม่ได้ กรุณาเปิดหน้านี้ใหม่จากเว็บไซต์ BEKA SHOP",403,false,reg);
    if(Number(req.headers.get("content-length")||0)>4096)return form(next,"ข้อมูลยาวเกินกำหนด",413,true,reg);
    let stage="form", pendingEmail="";
    try{
      const body=await req.text();
      if(body.length>4096)return form(next,"ข้อมูลยาวเกินกำหนด",413,true,reg);
      const fields=new URLSearchParams(body),email=(fields.get("email")||"").trim(),password=fields.get("password")||"",signup=fields.get("mode")==="signup";
      if(verify){
        const mode=fields.get("mode");
        if(fields.getAll("email").length!==1||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          return verification("","กรุณากรอกอีเมลที่ใช้สมัครให้ถูกต้อง",400);
        pendingEmail=email;
        if(fields.getAll("mode").length!==1||!["verify","resend"].includes(mode||""))
          return verification(email,"กรุณาเลือกยืนยันหรือส่งรหัสใหม่",400);
        const resend=mode==="resend";
        const otp=fields.get("otp")||"";
        if(!resend&&(fields.getAll("otp").length!==1||!/^[0-9]{6}$/.test(otp)))
          return verification(email,"กรุณากรอกรหัสตัวเลขให้ครบ 6 หลัก",400);
        stage=resend?"resend":"verify";
        const result=resend
          ?await auth("resend",{type:"signup",email})
          :await auth("verify",{type:"email",email,token:otp});
        if(result.status===429)return verification(email,"ส่งคำขอบ่อยเกินไป กรุณารอสักครู่ก่อนลองอีกครั้ง",429);
        if(result.status>=500||result.status<400&&!result.ok||result.status===401)
          return verification(email,"ระบบยืนยันอีเมลไม่พร้อม กรุณาลองอีกครั้ง",503);
        if(resend){
          if(!result.ok)return verification(email,"ส่งรหัสใหม่ไม่ได้ กรุณาตรวจอีเมลหรือติดต่อร้าน",400);
          return verification(email,"หากบัญชียังรอยืนยัน โปรดใช้รหัสล่าสุดที่ส่งไปทางอีเมล");
        }
        if(!result.ok)return verification(email,"รหัสไม่ถูกต้องหรือหมดอายุ กรุณาลองอีกครั้งหรือขอรหัสใหม่",400);
        const verified=await result.json() as {user?:{email?:string;email_confirmed_at?:string};access_token?:string;expires_in?:number};
        if(!verified.user?.email_confirmed_at||verified.user.email?.toLowerCase()!==email.toLowerCase())
          return verification(email,"ยังยืนยันอีเมลไม่ได้ กรุณาตรวจสอบอีกครั้ง",400);
        if(!verified.access_token)return form("/account","ยืนยันอีเมลสำเร็จ กรุณาเข้าสู่ระบบ");
        return signedIn("/account",verified.access_token,Math.min(verified.expires_in||3600,3600));
      }
      if(signup!==reg)return form(next,"กรุณาเลือกวิธีเข้าสู่ระบบอีกครั้ง",400,true,reg);
      if(signup&&password!==fields.get("confirm"))return form(next,"รหัสผ่านทั้งสองช่องไม่ตรงกัน",400,true,true);
      if(!email||email.length>254||!password||password.length>128||(signup&&password.length<10))return form(next,"กรุณาตรวจอีเมลและความยาวรหัสผ่าน",400,true,reg);
      stage="request";
      const res=await auth(signup?"signup?redirect_to="+encodeURIComponent("https://beka-shop.nakamuralove24.workers.dev/account"):"token?grant_type=password",{email,password});
      stage="response";
      if(!res.ok){
        console.warn("auth.rejected",{flow:reg?"signup":"login",status:res.status});
        if(res.status>=500 || res.status<400 || res.status===401 && signup)
          return form(next,"ระบบยืนยันตัวตนไม่พร้อม กรุณาติดต่อร้าน",503,true,reg);
      }
      if(res.status===429)return form(next,"กรุณารอสักครู่แล้วลองอีกครั้ง",429,true,reg);
      if(!res.ok)return form(next,signup?"สมัครไม่ได้ กรุณาตรวจอีเมลและรหัสผ่าน หรือติดต่อร้าน":"เข้าสู่ระบบไม่ได้ กรุณาตรวจข้อมูลและยืนยันอีเมลก่อน",400,true,reg);
      const data=await res.json() as any;
      if(signup){
        if(data.access_token)return form(next,"บัญชีได้รับการยืนยันแล้ว กรุณาเข้าสู่ระบบ");
        return verification(email,"โปรดตรวจอีเมลแล้วกรอกรหัส 6 หลักเพื่อยืนยันการสมัคร");
      }
      if(!data.user?.email_confirmed_at||!data.access_token)return form(next,"กรุณายืนยันอีเมลก่อน",401);
      if(next==="/admin"&&(!config.SHOP_OWNER_ID||data.user.id!==config.SHOP_OWNER_ID||!config.SHOP_OWNER||data.user.email?.toLowerCase()!==config.SHOP_OWNER.toLowerCase()))return form(next,"บัญชีนี้ยังไม่มีสิทธิ์เข้าหลังร้าน",403);
      return signedIn(next,data.access_token,Math.min(data.expires_in||3600,3600));
    }catch(error){
      const timeout=error instanceof Error && error.name==="TimeoutError";
      console.error("auth.failure",{flow:verify?"verify":reg?"signup":"login",stage,timeout});
      if(verify)return verification(pendingEmail,"ยังตรวจสอบผลไม่ได้ กรุณาลองเข้าสู่ระบบหรือลองอีกครั้ง",timeout?504:503);
      const message=reg?"ยังยืนยันผลการสมัครไม่ได้ กรุณาตรวจอีเมลก่อนลองอีกครั้ง":"เชื่อมต่อระบบสมาชิกไม่ได้ กรุณาลองอีกครั้ง";
      return form(next,message,timeout?504:503,true,reg);
    }
  }
  const headers=new Headers(req.headers);
  headers.delete("oai-authenticated-user-id");
  headers.delete("oai-authenticated-user-email");
  headers.delete("cookie");
  if(ready&&token){
    try{
      const res=await auth("user",undefined,token);
      if(res.ok){
        const user=await res.json() as any;
        if(user.id&&user.email_confirmed_at&&user.email&&!user.is_anonymous){
          headers.set("oai-authenticated-user-id",user.id);
          const ownerEmail=config.SHOP_OWNER?.toLowerCase();
          if(!ownerEmail||user.email.toLowerCase()!==ownerEmail||user.id===config.SHOP_OWNER_ID)
            headers.set("oai-authenticated-user-email",user.email);
        }
      }
    }catch{return Response.json({error:"ระบบสมาชิกไม่พร้อม"},{status:503,headers:secure})}
  }
  return forward(new Request(req,{headers}));
}
export default {
  async fetch(request:Request, bindings:unknown, ctx:unknown){
    return handle(request,bindings as Config,req=>typeof (app as any)==='function'?(app as any)(req,bindings,ctx):(app as any).fetch(req,bindings,ctx));
  }
};
