import { platforms } from "./navigation.js";
export type Item = Record<string, any>;
export type State = {workspaces:Item[];accounts:Item[];posts:Item[];campaigns:Item[];links:Item[];metrics:Item[];records:Item[]};
export const empty=():State=>({workspaces:[],accounts:[],posts:[],campaigns:[],links:[],metrics:[],records:[]});
export const MAX_BACKUP=25*1024*1024;
export const MAX_IMAGE=3*1024*1024;
const uid=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
const fail=(message:string):never=>{throw new Error(message);};
const str=(v:unknown,max=250,required=false):string=>{
  if(v===undefined||v===null){if(!required)return "";return fail("Required field is missing.");}
  if(typeof v!=="string"||v.length>max||(required&&!v.trim()))return fail("Invalid text field.");
  return v;
};
const n=(v:unknown,nullable=false):number|null=>{
  if(nullable&&(v===""||v===null||v===undefined))return null;
  if(v===""||v===null||v===undefined||!["number","string"].includes(typeof v))return fail("Enter a non-negative whole number.");
  const x=Number(v);if(!Number.isSafeInteger(x)||x<0)return fail("Enter a non-negative whole number.");return x;
};
const choice=(v:unknown,options:string[])=>{const s=str(v,50,true);if(!options.includes(s))fail("Invalid option.");return s;};
export function safeUrl(v:unknown,required=false){
  const s=str(v,2048,required);if(!s)return "";
  try{const u=new URL(s);if(u.protocol==="https:"&&!u.username&&!u.password)return u.href;}catch{}
  return fail("Use a valid HTTPS URL.");
}
export function media(v:unknown){
  const s=str(v,MAX_IMAGE*1.4+100);
  if(!s)return "";
  if(/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(s)&&s.length<=MAX_IMAGE*4/3+100)return s;
  return safeUrl(s);
}
const date=(v:unknown,required=false)=>{const s=str(v,64,required);if(!s)return "";if(!Number.isFinite(Date.parse(s)))fail("Invalid date.");return new Date(s).toISOString();};
const day=(v:unknown,required=false)=>{const s=str(v,10,required);if(!s)return "";if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)fail("Invalid date.");return s;};
const ref=(v:unknown)=>{const value=str(v,100,true);if(!/^[A-Za-z0-9_-]+$/.test(value))fail("Invalid record ID.");return value;};
const workspace=(s:State,id:string)=>{if(!s.workspaces.some(x=>x.id===id))fail("Workspace not found.");};
const scoped=(rows:Item[],id:string,ws:string)=>rows.find(x=>x.id===id&&x.workspaceId===ws);
const campaign=(s:State,id:string,ws:string)=>{if(id&&!scoped(s.campaigns,id,ws))fail("Campaign not found.");};
function save(rows:Item[],item:Item,old:string){if(old){const i=rows.findIndex(x=>x.id===old);if(i<0)fail("Record not found.");rows[i]=item;}else rows.push(item);}
function remove(rows:Item[],id:string){const i=rows.findIndex(x=>x.id===id);if(i<0)fail("Record not found.");rows.splice(i,1);}
function normalized(type:keyof State,b:Item):Item {
  if(!b||typeof b!=="object"||Array.isArray(b))return fail("Invalid record.");
  const id=type==="metrics"?"":ref(b.id);
  if(type==="workspaces"){
    const timezone=str(b.timezone,100)||"Asia/Jakarta";try{new Intl.DateTimeFormat("en",{timeZone:timezone});}catch{fail("Invalid timezone.");}
    return {id,name:str(b.name,100,true),industry:str(b.industry,100),brandVoice:str(b.brandVoice,2000),timezone};
  }
  if(type==="metrics")return {accountId:ref(b.accountId),date:day(b.date,true),followers:n(b.followers),reach:n(b.reach,true),engagement:n(b.engagement,true)};
  const workspaceId=ref(b.workspaceId),base={id,workspaceId};
  if(type==="accounts")return {...base,platform:choice(b.platform,platforms),name:str(b.name,150,true),profileUrl:safeUrl(b.profileUrl),status:"Manual",followers:n(b.followers,true),reach:n(b.reach,true),engagement:n(b.engagement,true),syncedAt:date(b.syncedAt)};
  if(type==="posts"){
    const status=choice(b.status,["Draft","Scheduled","Ready","Published","Cancelled","Failed"]);
    const scheduledAt=date(b.scheduledAt,status==="Scheduled"),publishedAt=date(b.publishedAt,status==="Published");
    return {...base,title:str(b.title,200,true),accountId:ref(b.accountId),campaignId:str(b.campaignId,100),caption:str(b.caption,12000,true),mediaUrl:media(b.mediaUrl),status,scheduledAt,publishedAt,remoteId:safeUrl(b.remoteId),error:str(b.error,1000),updatedAt:date(b.updatedAt)||now()};
  }
  if(type==="campaigns"){
    const start=day(b.start),end=day(b.end);if(start&&end&&start>end)fail("End date must follow start date.");
    return {...base,name:str(b.name,150,true),objective:str(b.objective,1000),start,end,status:choice(b.status,["Draft","Active","Completed","Paused"])};
  }
  if(type==="links")return {...base,name:str(b.name,150,true),source:choice(b.source,platforms),campaignId:str(b.campaignId,100),destination:safeUrl(b.destination,true),clicks:n(b.clicks,true)};
  const kind=choice(b.kind,["asset","competitor","note"]);
  return {...base,name:str(b.name,200,true),kind,value:kind==="asset"?media(str(b.value,MAX_IMAGE*1.4+100,true)):str(b.value,4000,true),createdAt:date(b.createdAt,true)};
}
export function validate(input:any):State{
  if(!input||typeof input!=="object")return fail("Invalid backup.");
  const s=empty();
  for(const key of Object.keys(s) as (keyof State)[]){
    if(!Array.isArray(input[key])||input[key].length>5000)fail("Invalid or oversized "+key+" collection.");
    s[key]=input[key].map((x:Item)=>normalized(key,x));
    const ids=s[key].map(x=>key==="metrics"?x.accountId+"|"+x.date:x.id);
    if(new Set(ids).size!==ids.length)fail("Duplicate record IDs.");
  }
  for(const key of ["accounts","posts","campaigns","links","records"] as const)for(const x of s[key])workspace(s,x.workspaceId);
  for(const p of s.posts){if(!scoped(s.accounts,p.accountId,p.workspaceId))fail("Post account is missing.");campaign(s,p.campaignId,p.workspaceId);}
  for(const l of s.links)campaign(s,l.campaignId,l.workspaceId);
  for(const m of s.metrics)if(!s.accounts.some(x=>x.id===m.accountId))fail("Metric account is missing.");
  if(new TextEncoder().encode(JSON.stringify(s)).length>MAX_BACKUP-1024)fail("Storage limit reached. Remove unused media or records.");
  return s;
}
export function decodeBackup(raw:string){
  if(new TextEncoder().encode(raw).length>MAX_BACKUP)fail("Backup exceeds 25 MB.");
  const b=JSON.parse(raw);
  if(b.format!=="growbite-local"||b.version!==1)fail("Unsupported backup format.");
  return validate(b.data);
}
export function encodeBackup(s:State){return JSON.stringify({format:"growbite-local",version:1,exportedAt:now(),data:validate(s)});}
export function mutate(s:State,path:string,method:string,b:Item={}){
  const old=str(b.id,100);
  if(method==="POST"&&path==="/workspaces")save(s.workspaces,normalized("workspaces",{...b,id:old||uid()}),old);
  else if(method==="POST"&&path==="/accounts"){
    workspace(s,b.workspaceId);const account=normalized("accounts",{...b,id:old||uid()});
    if(old&&!scoped(s.accounts,old,b.workspaceId))fail("Account not found.");
    if(s.accounts.some(x=>x.id!==old&&x.workspaceId===account.workspaceId&&x.platform===account.platform&&x.name.toLowerCase()===account.name.toLowerCase()))fail("Account already exists.");
    save(s.accounts,account,old);
  }else if(method==="POST"&&path==="/posts"){
    const ws=ref(b.workspaceId);workspace(s,ws);campaign(s,b.campaignId,ws);
    const action=choice(b.action,["Draft","Schedule","Publish"]);
    if(!Array.isArray(b.variants)||!b.variants.length||b.variants.length>20)fail("Select at least one account.");
    const existing=old&&scoped(s.posts,old,ws);
    if(old&&(!existing||!["Draft","Scheduled","Ready"].includes(existing.status)||b.variants.length!==1))fail("Only editable posts may be changed.");
    if(new Set(b.variants.map((x:Item)=>x.accountId)).size!==b.variants.length)fail("Duplicate account.");
    const schedule=action==="Schedule"?date(b.scheduledAt,true):"";
    if(schedule&&Date.parse(schedule)<=Date.now())fail("Choose a future schedule.");
    for(const v of b.variants){
      if(!scoped(s.accounts,v.accountId,ws))fail("Account not found.");
      save(s.posts,normalized("posts",{...v,id:old||uid(),workspaceId:ws,title:b.title,campaignId:b.campaignId,status:action==="Schedule"?"Scheduled":action==="Publish"?"Ready":"Draft",scheduledAt:schedule,updatedAt:now()}),old);
    }
  }else if(method==="POST"&&path==="/campaigns"){
    workspace(s,b.workspaceId);if(old&&!scoped(s.campaigns,old,b.workspaceId))fail("Campaign not found.");
    save(s.campaigns,normalized("campaigns",{...b,id:old||uid()}),old);
  }else if(method==="POST"&&path==="/links"){
    workspace(s,b.workspaceId);campaign(s,b.campaignId,b.workspaceId);
    const url=new URL(safeUrl(b.destination,true));url.searchParams.set("utm_source",b.source);url.searchParams.set("utm_medium","social");if(b.campaignId)url.searchParams.set("utm_campaign",b.campaignId);
    s.links.push(normalized("links",{...b,destination:url.href,id:uid(),clicks:null}));
  }else if(method==="POST"&&path==="/records"){
    workspace(s,b.workspaceId);s.records.push(normalized("records",{...b,id:uid(),createdAt:now()}));
  }else{
    const [,group,id,op]=path.split("/");
    const rows=({accounts:s.accounts,posts:s.posts,links:s.links,records:s.records} as Record<string,Item[]>)[group];
    if(!rows||!id)fail("Unknown action.");
    const item=rows.find(x=>x.id===id);if(!item)return fail("Record not found.");
    if(method==="DELETE"&&!op){
      if(group==="accounts"){if(s.posts.some(p=>p.accountId===id))fail("Remove this account's content before removing the account.");s.metrics=s.metrics.filter(x=>x.accountId!==id);}
      remove(rows,id);
    }else if(method==="POST"&&group==="accounts"&&op==="metrics"){
      const snapshot=normalized("metrics",{...b,accountId:id});
      const i=s.metrics.findIndex(x=>x.accountId===id&&x.date===snapshot.date);
      if(i<0)s.metrics.push(snapshot);else s.metrics[i]=snapshot;
      const newest=s.metrics.filter(x=>x.accountId===id).sort((a,b)=>b.date.localeCompare(a.date))[0];
      Object.assign(item,{followers:newest.followers,reach:newest.reach,engagement:newest.engagement,syncedAt:newest.date});
    }else if(method==="POST"&&group==="posts"&&op==="cancel"&&["Ready","Scheduled"].includes(item.status)){item.status="Cancelled";item.updatedAt=now();}
    else if(method==="POST"&&group==="posts"&&op==="published"&&["Ready","Scheduled","Draft","Failed"].includes(item.status)){item.status="Published";item.remoteId=safeUrl(b.remoteId);item.publishedAt=date(b.publishedAt)||now();item.updatedAt=now();}
    else if(method==="POST"&&group==="links"&&op==="clicks"){item.clicks=n(b.clicks);}
    else fail("Unknown or invalid action.");
  }
  return validate(s);
}
