"use strict";
// Native WebSocket sockets, real WS/WSS framing, test-only Broker fixture.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const uuid = require("node:crypto");
const file = path.resolve(__dirname,"../01_LAN_Chat_Whiteboard/mqtt311.js");
const bytes = new TextEncoder(), text = new TextDecoder();
const execution = vm.createContext({window:{}, TextEncoder,TextDecoder, WebSocket,
  URL,Uint8Array,ArrayBuffer,crypto:uuid.webcrypto,Date,setTimeout,clearTimeout,setInterval,clearInterval,
  location:{protocol:"http:"}});
vm.runInContext(fs.readFileSync(file,"utf8"),execution);
const Mqtt = execution.window.Mqtt311;
const [ws,wss]=process.argv.slice(2);
const chat="iot10/mcu10/g01/chat", photo="iot10/mcu10/g01/alarm/photo/node-5";
const clients=[];
function start(url, topics, credentials={}) {
 return new Promise((resolve,reject)=>{
  let client=new Mqtt({url,topics,...credentials,
   onState:(s,msg)=>{
    if(s==="ready") resolve(client);
    if(s==="closed") reject(Error(msg));
   },
   onMessage:(topic,payload) => (client.inbox ??=[]).push({topic,payload})});
  client.inbox=[];
  clients.push(client);
 });
}
async function wait(client){
 for(let i=0;i<50;i++){
  if(client.inbox.length) return client.inbox.shift();
  await new Promise(r=>setTimeout(r,40));
 }
 throw Error("Broker fixture did not forward publication");
}
(async()=>{
 try{
  const a=await start(ws,[chat]);
  const b=await start(wss,[chat,"iot10/mcu10/g01/alarm/photo/+"], {username:"lab-test",password:"one-use-test"});
  assert(a.publish(chat,"區網發送到安全端"));
  let data=await wait(b);
  assert.equal(data.topic,chat);
  assert.equal(text.decode(data.payload),"區網發送到安全端");
  assert(b.publish(chat,"安全端回覆區網"));
  data=await wait(a);
  assert.equal(text.decode(data.payload),"區網發送到安全端");
  data=await wait(a);
  assert.equal(text.decode(data.payload),"安全端回覆區網");
  assert(a.publish(photo,bytes.encode("測試".repeat(900))));
  data=await wait(b);assert.equal(text.decode(data.payload),"安全端回覆區網");
  data=await wait(b);assert.equal(data.topic,photo);assert.equal(data.payload.length,5400);
  console.log("PASS: native WebSocket over localhost TCP and TLS; MQTT 3.1.1 authentication, both directions, wildcard subscription, multi-byte payload length and UTF-8.");
 }finally{for(const client of clients)client.disconnect();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});

