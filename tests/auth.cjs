// Exercise the Worker with synthetic requests and an offline Auth endpoint.
const fs=require('node:fs'), ts=require('typescript'), assert=require('node:assert/strict');
const source=ts.transpile(fs.readFileSync('worker/index.ts','utf8'),{
 target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true
});
const config={SUPABASE_URL:'https://example.supabase.co/',SUPABASE_PUBLISHABLE_KEY:' sb_publishable_test '};
const origin='https://shop.invalid', email='test@example.invalid',password='test-only-123';
let respond, calls=0;
const worker={};
new Function('exports','require','fetch','console',source)(worker,
 ()=>(req)=>new Response(req.headers.get('oai-authenticated-user-id')),
 async(url,opts)=>{
  calls++;
  assert.equal(opts.redirect,'manual');
  assert.equal(opts.headers.apikey,'sb_publishable_test');
  assert.ok(url.startsWith('https://example.supabase.co/auth/v1/'));
  return respond(url,opts);
 },{warn(){},error(){}});
const request=(path,options={},env=config)=>worker.default.fetch(new Request(origin+path,options),env,{});
const signup='/signup',login='/login';
const send=(mode,confirm=password,from=origin)=>request(mode==='signup'?signup:login,{
 method:'POST',headers:{origin:from},body:new URLSearchParams({mode,email,password,confirm})
});
(async()=>{
 for (const [oldPath,target] of [['?mode=signup','/signup'],['?return_to=/admin','/login?return_to=/admin'],['?return_to=https://example.invalid','/login']]){
  const response=await request('/signin-with-chatgpt'+oldPath);
  assert.equal(response.status,302);
  assert.equal(response.headers.get('location'),target);
  assert.equal(response.headers.get('set-cookie'),null);
 }
 for(const key of ['SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY']){
  assert.equal((await request(signup,{},{...config,[key]:''})).status,503);
 }
 assert.match(await (await request(signup)).text(),/action="\/signup"/);
 assert.doesNotMatch(await (await request(login)).text(),/chatgpt/);
 assert.match(await (await request(signup)).text(),/name="confirm"/);
 assert.equal((await send('signup','different')).status,400);
 assert.equal((await send('signup',password,'https://other.invalid')).status,403);
 assert.equal(calls,0);
 respond=(url,opts)=>{
  assert.match(url,/signup\?redirect_to=/);
  assert.deepEqual(JSON.parse(opts.body),{email,password});
  return Response.json({id:'example'});
 };
 const screen=await (await send('signup')).text();
 assert.match(screen,/โปรดตรวจอีเมล/);
 assert.match(screen,/autocomplete="one-time-code"/);
 assert.match(screen,/action="\/verify-email"/);
 assert.ok(!screen.includes(password));
 const otpPage='/verify-email';
 const verify=(otp,mode='verify',address=email,from=origin)=>request(otpPage,{
  method:'POST',headers:{origin:from},body:new URLSearchParams({email:address,mode,otp})
 });
 const before=calls;
 assert.equal((await request(otpPage)).status,200);
 for(const otp of ['12345','1234567','12345x',''])assert.equal((await verify(otp)).status,400);
 assert.equal((await verify('012345','verify',email,'https://other.invalid')).status,403);
 assert.equal((await verify('012345','unknown')).status,400);
 assert.doesNotMatch(await (await verify('1','verify','"><script>@example.com')).text(),/<script>/);
 assert.equal(calls,before);
 respond=(url,opts)=>{
  assert.ok(url.endsWith('/resend'));
  assert.deepEqual(JSON.parse(opts.body),{email,type:'signup'});
  return Response.json({});
 };
 assert.equal((await verify('','resend')).status,200);
 respond=()=>new Response('',{status:429});
 assert.equal((await verify('','resend')).status,429);
 assert.equal((await verify('012345')).status,429);
 respond=()=>Response.json({code:'otp_expired'},{status:403});
 const expired=await verify('012345');
 assert.equal(expired.status,400);
 assert.equal(expired.headers.get('set-cookie'),null);
 assert.doesNotMatch(await expired.text(),/012345/);
 respond=()=>Response.json({access_token:'example',user:{email:'other@example.invalid',email_confirmed_at:'yes'}});
 assert.equal((await verify('012345')).status,400);
 respond=(url,opts)=>{
  assert.ok(url.endsWith('/verify'));
  assert.deepEqual(JSON.parse(opts.body),{type:'email',email,token:'012345'});
  return Response.json({access_token:'example',expires_in:3600,user:{email,email_confirmed_at:'yes'}});
 };
 const confirmed=await verify('012345');
 assert.equal(confirmed.status,303);
 assert.equal(confirmed.headers.get('location'),'/account');
 assert.match(confirmed.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Lax/);
 console.log('PASS: email OTP, resend, invalid/expired codes, rate limits, verified account redirect');

 respond=()=>{throw new DOMException('timeout','TimeoutError')};
 const timeout=await send('signup');
 assert.equal(timeout.status,504);
 assert.match(await timeout.text(),/name="confirm"/);
 respond=()=>new Response('',{status:429});
 assert.equal((await send('signup')).status,429);
 respond=()=>Response.json({access_token:'example',user:{email,email_confirmed_at:'yes'}});
 const result=await send('login');
 assert.equal(result.status,303);
 assert.match(result.headers.get('set-cookie'),/Secure; HttpOnly/);
 console.log('PASS: signup, validation, origin, timeout, throttling, login');
})().catch(e=>{console.error(e);process.exitCode=1});
