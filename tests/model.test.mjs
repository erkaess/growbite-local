import {test} from "node:test";
import assert from "node:assert/strict";
import {empty,mutate,encodeBackup,decodeBackup,validate} from "../src/model.ts";
function sample(){
 let s=mutate(empty(),"/workspaces","POST",{name:"Fixture",timezone:"Asia/Jakarta"});
 const workspaceId=s.workspaces[0].id;
 s=mutate(s,"/accounts","POST",{workspaceId,platform:"LinkedIn",name:"Fixture profile"});
 return {s,workspaceId,accountId:s.accounts[0].id};
}
test("empty state, local profiles, posts and manual publishing",()=>{
 let {s,workspaceId,accountId}=sample();
 assert.equal(s.accounts[0].status,"Manual");
 s=mutate(s,"/posts","POST",{workspaceId,title:"Test post",action:"Publish",variants:[{accountId,caption:"Test"}]});
 assert.equal(s.posts[0].status,"Ready");
 s=mutate(s,"/posts/"+s.posts[0].id+"/published","POST",{remoteId:"https://example.com/post"});
 assert.equal(s.posts[0].status,"Published");
 assert.deepEqual(decodeBackup(encodeBackup(s)),s);
});
test("metrics and UTM links",()=>{
 let {s,workspaceId,accountId}=sample();
 s=mutate(s,"/accounts/"+accountId+"/metrics","POST",{date:"2026-12-22",followers:"123",reach:"456"});
 assert.equal(s.accounts[0].reach,456);
 s=mutate(s,"/links","POST",{workspaceId,name:"Landing",source:"LinkedIn",destination:"https://example.com"});
 assert.match(s.links[0].destination,/utm_source=LinkedIn/);
 assert.equal(s.links[0].clicks,null);
 s=mutate(s,"/links/"+s.links[0].id+"/clicks","POST",{clicks:"10"});
 assert.equal(s.links[0].clicks,10);
});
test("reject unsafe URLs, broken references, duplicate IDs and unknown formats",()=>{
 let {s,workspaceId}=sample();
 assert.throws(()=>mutate(structuredClone(s),"/links","POST",{workspaceId,name:"Bad",source:"LinkedIn",destination:"javascript:alert(1)"}));
 assert.throws(()=>validate({...s,accounts:[...s.accounts,...s.accounts]}));
 assert.throws(()=>validate({...s,workspaces:[]}));
 assert.throws(()=>decodeBackup('{"version":2}'));
});
test("backup includes images, rejects arbitrary data URL, does not retain tokens",()=>{
 let {s,workspaceId}=sample();
 s=mutate(s,"/records","POST",{workspaceId,name:"Image",kind:"asset",value:"data:image/png;base64,AAAA"});
 assert.equal(decodeBackup(encodeBackup(s)).records[0].value,s.records[0].value);
 assert.throws(()=>validate({...s,records:[{...s.records[0],value:"data:text/html;base64,AAAA"}]}));
 s.accounts[0].token="secret";
 assert.ok(!encodeBackup(s).includes("secret"));
});
