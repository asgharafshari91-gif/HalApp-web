import test from "node:test";
import assert from "node:assert/strict";
import { groupThreads } from "../lib/group-threads.ts";
test("same name, distinct peers, repeated conversation and missing timestamp",()=>{
 const row=(peer_id,conversation_id,last_created_at,unread_count)=>({peer_id,conversation_id,last_created_at,unread_count,peer_full_name:"Ali"});
 const old=row("one","a","2026-01-02",2);
 const latest=row("one","b","2026-01-04",3);
 const result=groupThreads([old,latest,row("two","c",null,4),latest,row("one","d",null,null)]);
 assert.equal(result.length,2);
 assert.equal(result[0].conversation_id,"b");
 assert.equal(result[0].unread_count,5);
 assert.deepEqual(result[0].threads.map(t=>t.conversation_id),["b","a","d"]);
 assert.equal(result[1].unread_count,4);
});
