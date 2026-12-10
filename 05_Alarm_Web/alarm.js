"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const SEGMENT = /^[A-Za-z0-9_-]{1,20}$/;
  const VALID_ID = /^[A-Za-z0-9-]{1,64}$/;
  const MAX_JPEG = 128 * 1024, PHOTO_WAIT_MS = 12000;
  const utf8 = new TextDecoder("utf-8", {fatal: true});
  const displayed = new Map(), earlyPhotos = new Map();
  let client, eventTopic, photoPrefix;
  if (location.protocol !== "https:")
    $("url").value = "ws://" + (location.hostname || "localhost") + ":9001/mqtt";

  function status(state, line) {
    $("status").textContent = line;
    $("status").dataset.state = state;
    $("connectBtn").disabled = state !== "closed";
    $("disconnect").disabled = state === "closed";
    if (state === "closed") {
      earlyPhotos.clear();
      for (const record of displayed.values()) {
        if (record.timer) record.label.textContent = "已離線，未收到照片。";
        clearTimeout(record.timer);
        record.timer = null;
      }
    }
  }

  function remove(record) {
    clearTimeout(record.timer);
    if (record.url) URL.revokeObjectURL(record.url);
    record.node.remove();
  }

  $("connect").addEventListener("submit", e => {
    e.preventDefault();
    const room = $("room").value.trim(), group = $("group").value.trim();
    if (!SEGMENT.test(room) || !SEGMENT.test(group)) return status("closed", "班級或組別格式不正確");
    const root = "iot10/" + room + "/" + group + "/alarm/";
    eventTopic = root + "event";
    photoPrefix = root + "photo/";
    $("topics").textContent = eventTopic + "　｜　" + photoPrefix + "+";
    for (const record of displayed.values()) remove(record);
    displayed.clear();
    earlyPhotos.clear();
    $("events").textContent = "目前沒有事件。";
    const password = $("password").value;
    $("password").value = "";
    try {
      client = new Mqtt311({url: $("url").value.trim(), username: $("user").value, password,
        topics: [eventTopic, photoPrefix + "+"], onState: status, onMessage: receive});
    } catch (err) { status("closed", err.message); }
  });

  $("disconnect").addEventListener("click", () => client?.disconnect());

  function receive(topic, bytes) {
    if (topic === eventTopic) {
      if (bytes.length > 1024) return;
      let event;
      try { event = JSON.parse(utf8.decode(bytes)); } catch (_) { return; }
      if (typeof event?.id !== "string" || !VALID_ID.test(event.id) || !Number.isFinite(event.cm) ||
          event.cm < 0 || typeof event.photo !== "boolean" || displayed.has(event.id)) return;
      addEvent(event);
    } else if (topic.startsWith(photoPrefix)) {
      const id = topic.slice(photoPrefix.length);
      if (!VALID_ID.test(id) || bytes.length < 5 || bytes.length > MAX_JPEG ||
          bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return;
      const record = displayed.get(id);
      if (record) {
        if (record.expected && !record.url) addPhoto(record, bytes);
      } else {
        // 小緩衝：防止照片比事件先到。舊照片只有短暫保留、不會獨立顯示。
        earlyPhotos.set(id, {bytes: bytes.slice(), until: Date.now() + PHOTO_WAIT_MS});
        if (earlyPhotos.size > 6) earlyPhotos.delete(earlyPhotos.keys().next().value);
      }
    }
  }

  function addEvent(event) {
    const out = $("events");
    if (!displayed.size) out.replaceChildren();
    const node = document.createElement("article");
    node.className = "event";
    const title = document.createElement("strong");
    title.textContent = "有物體靠近 · " + (event.cm < 10 && Number(event.cm.toFixed(1)) === 10
      ? "<10 cm" : event.cm.toFixed(1) + " cm");
    const date = document.createElement("p");
    date.className = "small";
    date.textContent = new Date().toLocaleString("zh-TW") + "　｜　" + event.id;
    const label = document.createElement("p");
    label.className = "small";
    label.textContent = event.photo ? "等候照片…" : "此事件未附照片。";
    node.append(title, date, label);
    out.prepend(node);
    const record = {node, label, expected: event.photo, url: null, timer: null};
    displayed.set(event.id, record);
    if (displayed.size > 15) {
      const oldest = displayed.keys().next().value;
      remove(displayed.get(oldest));
      displayed.delete(oldest);
    }
    const early = earlyPhotos.get(event.id);
    earlyPhotos.delete(event.id);
    if (event.photo && early && early.until > Date.now()) addPhoto(record, early.bytes);
    if (event.photo && !record.url) record.timer = setTimeout(() => {
      label.textContent = "未收到照片。請檢查相機、連線和 Broker 封包大小限制。";
      record.timer = null;
    }, PHOTO_WAIT_MS);
  }

  function addPhoto(record, bytes) {
    clearTimeout(record.timer);
    record.timer = null;
    const img = document.createElement("img");
    img.alt = "本次接近事件照片";
    img.addEventListener("error", () => {
      record.label.textContent = "收到資料，但瀏覽器無法解讀這張 JPEG。";
      img.remove();
    });
    record.url = URL.createObjectURL(new Blob([bytes], {type: "image/jpeg"}));
    img.src = record.url;
    record.node.append(img);
    record.label.textContent = "已收到本次照片。";
  }
})();

