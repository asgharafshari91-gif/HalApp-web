import {test} from "node:test";
import assert from "node:assert/strict";
import {digest,newIntent,readIntent,signIntent} from "../lib/tv-youtube-state.ts";
const secret="separate-test-secret-not-a-real-credential";
const uid="11111111-1111-1111-1111-111111111111",id="22222222-2222-2222-2222-222222222222",video="aBcDeFgHiJ0";
test("intent is bound to user, exact content, video and PKCE",()=>{
 const i=newIntent(uid,id,video,"hello");
 const p=readIntent(signIntent(i,secret),i.state,secret);
 assert.deepEqual(p,i);assert.equal(i.bodyHash,digest("hello"));assert.notEqual(digest(i.verifier),i.verifier);
});
test("wrong state, tampered and expired cookie are rejected",()=>{
 const i=newIntent(uid,id,video,"hello"),s=signIntent(i,secret);
 assert.equal(readIntent(s,newIntent(uid,id,video,"hello").state,secret),null);
 assert.equal(readIntent(s.slice(0,-1)+(s.endsWith("a")?"b":"a"),i.state,secret),null);
 assert.equal(readIntent(s,i.state,"wrong"),null);
 assert.equal(readIntent(signIntent({...i,expiry:Date.now()-1},secret),i.state,secret),null);
 assert.equal(readIntent(signIntent({...i,videoId:"invalid"},secret),i.state,secret),null);
});
