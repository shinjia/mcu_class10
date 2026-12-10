"use strict";
// 測警報頁的訊息呈現與配對，不開對外連線。
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
class Element {
  constructor(type = "div") {
    this.type = type; this.value = ""; this.dataset = {}; this.children = []; this.handlers = {};
  }
  addEventListener(name, handler) { this.handlers[name] = handler; }
  replaceChildren() { this.children = []; }
  append(...items) { this.children.push(...items); }
  prepend(item) { this.children.unshift(item); }
  remove() {}
}
const elements = new Map();
const get = id => {
  if (!elements.has(id)) elements.set(id, new Element());
  return elements.get(id);
};
let broker;
const pending = new Map();
const state = vm.createContext({
  document: { getElementById: get, createElement: type => new Element(type) },
  location: { protocol: "http:", hostname: "localhost" },
  TextDecoder, Blob, URL, Date,
  setTimeout: f => { const key = Symbol(); pending.set(key, f); return key; },
  clearTimeout: key => pending.delete(key),
  Mqtt311: class { constructor(options) { broker = options; } }
});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../05_Alarm_Web/alarm.js"), "utf8"), state);
get("room").value = "mcu10"; get("group").value = "g01";
get("connect").handlers.submit({ preventDefault() {} });
const root = "iot10/mcu10/g01/alarm/";
assert.equal(broker.topics.join(","), root + "event," + root + "photo/+");
const event = (id, cm, photo) => broker.onMessage(root + "event", Buffer.from(JSON.stringify({id, cm, photo})));
const jpeg = fs.readFileSync(path.join(__dirname, "test-card.jpg"));
event("a-1", 8.0, false);
assert.equal(get("events").children[0].children[0].textContent, "有物體靠近 · 8.0 cm");
event("a-2", 9.998, true);
const card = get("events").children[0];
assert.equal(card.children[0].textContent, "有物體靠近 · <10 cm");
broker.onMessage(root + "photo/not-a-2", jpeg);
assert.equal(card.children.length, 3);
broker.onMessage(root + "photo/a-2", jpeg);
assert.equal(card.children[3].type, "img");
assert.equal(card.children[2].textContent, "已收到本次照片。");
assert.equal(pending.size, 0);
event("a-2", 8.0, true);
assert.equal(get("events").children.length, 2);
console.log("PASS: 8.0 cm event, near-threshold display, photo ID matching and deduplication.");
