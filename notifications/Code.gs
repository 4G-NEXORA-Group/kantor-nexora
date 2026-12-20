/** 4G NEXORA GROUP — Founder Gmail relay. Store token and recipient in Script Properties. */
function doPost(e) {
  try {
    const props=PropertiesService.getScriptProperties(), expected=props.getProperty('NEXORA_WEBHOOK_TOKEN'), founderEmail=props.getProperty('FOUNDER_EMAIL');
    const payload=JSON.parse((e&&e.postData&&e.postData.contents)||'{}');
    if(!expected||!founderEmail||payload.token!==expected)return json_({ok:false,error:'unauthorized'});
    if(String(payload.to||'').trim().toLowerCase()!==founderEmail.trim().toLowerCase())return json_({ok:false,error:'recipient_not_allowed'});
    const subject=String(payload.subject||'[4G NEXORA] Pesan baru').slice(0,180),body=String(payload.body||'').slice(0,12000);
    if(!body)return json_({ok:false,error:'empty_body'});
    if(MailApp.getRemainingDailyQuota()<1)return json_({ok:false,error:'gmail_daily_quota_reached'});
    MailApp.sendEmail({to:founderEmail,subject,body,name:'4G NEXORA Group'});
    return json_({ok:true});
  }catch(err){console.error(err);return json_({ok:false,error:'delivery_failed'})}
}
function generateNexoraWebhookToken(){
  const token=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'');
  PropertiesService.getScriptProperties().setProperty('NEXORA_WEBHOOK_TOKEN',token);
  console.log('NEXORA_WEBHOOK_TOKEN='+token);
}
function setFounderEmail(){
  // Replace with the exact email used to sign in to the Founder workspace.
  PropertiesService.getScriptProperties().setProperty('FOUNDER_EMAIL','FOUNDER_GMAIL_ADDRESS');
}
function json_(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON)}
