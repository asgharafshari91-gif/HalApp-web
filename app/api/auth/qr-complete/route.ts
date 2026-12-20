import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient, type Session } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { serviceRoleClient } from "@/lib/admin";
import { bindingCookie, cookieOptions, digest, eligibleUser, json, originOk, SMS_TTL, validSecret } from "@/lib/qr-login";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  if (!originOk(req)) return json({ error: "forbidden" }, 403);
  try {
    const jar = await cookies();
    const binding = jar.get(bindingCookie)?.value;
    const body = await req.json().catch(() => null);
    const action = body?.action ?? "poll";
    if (!validSecret(binding) || !validSecret(body?.token) ||
        !["poll", "send_sms", "verify_sms"].includes(action)) return json({ error: "invalid_qr" }, 400);
    if (action === "verify_sms" && (typeof body.otp !== "string" || !/^\d{6}$/.test(body.otp))) return json({error:"wrong_sms"},400);

    const admin = serviceRoleClient();
    const tokenHash = digest(body.token), bindingHash = digest(binding);
    const criteria = () => admin.from("web_qr_login_sessions");
    const { data: row, error } = await criteria().select("id,user_id,browser,os,status,qr_auth_method,mobile_session_id,sms_requested_at,sms_sent_at,sms_attempts,expires_at")
      .eq("token",tokenHash).eq("browser_binding_hash",bindingHash).gt("expires_at",new Date().toISOString()).maybeSingle();
    if (error) return json({error:"unavailable"},503);
    if (!row) return json({error:"expired"},410);
    if (row.status === "pending" && action === "poll") return json({pending:true},202);
    if (row.status !== "approved" || !row.user_id || !row.mobile_session_id) return json({error:"expired"},410);
    const fail = async () => {
      await criteria().update({status:"revoked"}).eq("id",row.id).eq("status","approved");
      return json({error:"login_failed"},403);
    };
    const {data:active,error:activeError} = await admin.rpc("halapp_qr_mobile_session_active",{p_user:row.user_id,p_session:row.mobile_session_id});
    if (activeError) return json({error:"unavailable"},503);
    if (active !== true) return fail();
    const eligible = await eligibleUser(row.user_id);
    if (!eligible || eligible.method !== row.qr_auth_method) return fail();
    const {user,method} = eligible;
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    // No browser auth cookies are written by this independent OTP client.
    const auth = createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const expiresIn = () => Math.max(0,Math.ceil((Date.parse(row.expires_at)-Date.now())/1000));
    let verified: Session | null = null;

    if (method === "sms") {
      if (!user.phone) return fail();
      // Phone comes ONLY from the verified Auth record, never from the request.
      const phone = user.phone.startsWith("+") ? user.phone : "+"+user.phone;
      const phoneBinding = digest(binding+":"+phone);
      if (action === "poll") {
        if (row.sms_attempts >= 5) return json({error:"expired"},410);
        return json({smsRequired:true,smsSent:!!row.sms_sent_at,smsSending:!!row.sms_requested_at && !row.sms_sent_at,expiresIn:expiresIn()});
      }
      if (action === "send_sms") {
        if (row.sms_sent_at) return json({smsRequired:true,smsSent:true,expiresIn:expiresIn()});
        const {data:claimed,error:claimError} = await admin.rpc("halapp_qr_sms_claim",{p_token_hash:tokenHash,p_binding_hash:bindingHash,p_user:user.id,p_phone_binding:phoneBinding});
        if (claimError) return json({error:"unavailable"},503);
        if (claimed !== "claimed") return json({error:claimed==="rate_limited"?"sms_rate_limited":claimed==="already_requested"?"sms_sending":"expired"},claimed==="rate_limited"?429:claimed==="already_requested"?409:410);
        const {error:smsError} = await auth.auth.signInWithOtp({phone,options:{shouldCreateUser:false,channel:"sms"}});
        if (smsError) {
          await criteria().update({status:"cancelled",cancelled_at:new Date().toISOString()}).eq("id",row.id).eq("status","approved");
          return json({error:"sms_send_failed"},503);
        }
        const {data:sent,error:sentError} = await criteria().update({sms_sent_at:new Date().toISOString()}).eq("id",row.id).eq("status","approved").eq("sms_phone_binding",phoneBinding).gt("expires_at",new Date().toISOString()).select("expires_at").maybeSingle();
        if (sentError || !sent) return json({error:"expired"},410);
        const response = json({smsRequired:true,smsSent:true,expiresIn:Math.max(0,Math.ceil((Date.parse(sent.expires_at)-Date.now())/1000))});
        response.cookies.set(bindingCookie,binding,{...cookieOptions,maxAge:SMS_TTL+5});
        return response;
      }
      const {data:attempt,error:attemptError} = await admin.rpc("halapp_qr_sms_attempt",{p_token_hash:tokenHash,p_binding_hash:bindingHash,p_user:user.id,p_phone_binding:phoneBinding});
      if (attemptError) return json({error:"unavailable"},503);
      if (!attempt) return json({error:"expired"},410);
      const {data,error:otpError} = await auth.auth.verifyOtp({phone,token:body.otp,type:"sms"});
      if (otpError || data.user?.id !== user.id || !data.session) {
        if (data.session) await auth.auth.signOut({scope:"local"});
        return json({error:attempt>=5?"expired":"wrong_sms"},attempt>=5?410:400);
      }
      verified=data.session;
    } else {
      if (action !== "poll" || !user.email) return json({error:"invalid_qr"},400);
      // Single email redemption claim, before creating a magic link.
      const {data:claimed,error:claimError} = await criteria().update({status:"used",used_at:new Date().toISOString()})
        .eq("id",row.id).eq("status","approved").eq("browser_binding_hash",bindingHash).gt("expires_at",new Date().toISOString()).select("id").maybeSingle();
      if (claimError || !claimed) return json({error:"expired"},410);
      const {data:link,error:linkError} = await admin.auth.admin.generateLink({type:"magiclink",email:user.email});
      if (linkError || link.user?.id !== user.id || !link.properties.hashed_token) {
        await criteria().update({status:"revoked"}).eq("id",row.id).eq("status","used");
        return json({error:"login_failed"},403);
      }
      const {data,error:authError} = await auth.auth.verifyOtp({type:"email",token_hash:link.properties.hashed_token});
      if (authError || data.user?.id !== user.id || !data.session) {
        if (data.session) await auth.auth.signOut({scope:"local"});
        await criteria().update({status:"revoked"}).eq("id",row.id).eq("status","used");
        return json({error:"login_failed"},403);
      }
      verified=data.session;
    }

    // Recheck the mobile session and eligibility after any Auth network call.
    const {data:stillActive} = await admin.rpc("halapp_qr_mobile_session_active",{p_user:user.id,p_session:row.mobile_session_id});
    const current = await eligibleUser(user.id);
    if (stillActive !== true || !current || current.method !== method ||
        (method==="sms" ? current.user.phone !== user.phone : current.user.email !== user.email)) {
      await auth.auth.signOut({scope:"local"});
      await criteria().update({status:"revoked"}).eq("id",row.id).eq("status",method==="sms"?"approved":"used");
      return json({error:"login_failed"},403);
    }
    const sid = JSON.parse(Buffer.from(verified.access_token.split(".")[1],"base64url").toString("utf8")).session_id;
    if (typeof sid!=="string" || !/^[a-f0-9-]{36}$/i.test(sid)) { await auth.auth.signOut({scope:"local"}); return json({error:"login_failed"},403); }

    // Stage cookies until the database CAS succeeds. Never expose the OTP, phone
    // or bearer tokens in JSON or write them to the QR table.
    const staged: {name:string;value:string;options:CookieOptions}[] = [];
    const sb = createServerClient(url,anon,{cookies:{getAll:()=>jar.getAll(),setAll:items=>{staged.push(...items);}}});
    const {data:sessionData,error:setError} = await sb.auth.setSession({access_token:verified.access_token,refresh_token:verified.refresh_token});
    if (setError || !sessionData.session || sessionData.user?.id !== user.id) {
      await auth.auth.signOut({scope:"local"}); return json({error:"login_failed"},403);
    }
    const {data:saved,error:savedError} = await criteria().update({status:"used",used_at:new Date().toISOString(),last_seen_at:new Date().toISOString(),auth_session_id:sid,browser_binding_hash:null,challenge_code:null,sms_phone_binding:null})
      .eq("id",row.id).eq("user_id",user.id).eq("status",method==="sms"?"approved":"used").eq("browser_binding_hash",bindingHash).is("auth_session_id",null).gt("expires_at",new Date().toISOString()).select("id").maybeSingle();
    if (savedError || !saved) { await auth.auth.signOut({scope:"local"}); return json({error:"expired"},410); }

    const response = json({ok:true});
    staged.forEach(item=>response.cookies.set(item.name,item.value,item.options));
    response.cookies.set(bindingCookie,"",{path:"/api/auth",maxAge:0,secure:true,httpOnly:true,sameSite:"strict"});
    response.cookies.set("halapp_web_qr_session",row.id,{path:"/",maxAge:60*60*24*30,secure:true,httpOnly:true,sameSite:"lax"});
    await admin.from("notifications").insert({user_id:user.id,type:"security",title:"Yeni web oturumu",body:`HalApp Web · ${row.browser} / ${row.os}`,is_read:false,data:{kind:"web_login",session_id:row.id},metadata:{source:"qr_login"}});
    return response;
  } catch { return json({ error: "unavailable" }, 503); }
}
