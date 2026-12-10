/* View logic. All remote content is validated and rendered as text, never HTML. */
"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const text = new TextDecoder("utf-8", { fatal: true });
  const canvas = $("board");
  const pen = canvas.getContext("2d");
  pen.lineCap = "round";
  const SEGMENT = /^[A-Za-z0-9_-]{1,20}$/;
  let client, topics, name, drawing = null, active = false;
  if (document.body.dataset.mode === "lan" && location.protocol !== "https:")
    $("url").value = "ws://" + (location.hostname || "localhost") + ":9001/mqtt";

  function status(state, line) {
    active = state === "ready";
    $("status").textContent = line;
    $("status").dataset.state = state;
    $("connectBtn").disabled = state !== "closed";
    $("disconnect").disabled = state === "closed";
    $("send").disabled = $("clear").disabled = !active;
    if (!active) drawing = null;
  }

  $("connect").addEventListener("submit", e => {
    e.preventDefault();
    const room = $("room").value.trim(), group = $("group").value.trim();
    name = $("name").value.trim();
    const url = $("url").value.trim();
    if (!SEGMENT.test(room) || !SEGMENT.test(group) || !name) {
      $("notice").textContent = "班級和組別只用英文、數字、底線、連字號；暱稱不能空白。";
      return;
    }
    if (document.body.dataset.mode === "cloud" && !/^wss:\/\//i.test(url)) {
      $("notice").textContent = "雲端範例只允許 wss:// 連線。";
      return;
    }
    const root = "iot10/" + room + "/" + group;
    topics = { chat: root + "/chat", board: root + "/board" };
    $("topics").textContent = topics.chat + "　｜　" + topics.board;
    $("notice").textContent = "";
    $("messages").replaceChildren();
    pen.clearRect(0, 0, canvas.width, canvas.height);
    const password = $("password").value;
    $("password").value = "";
    try {
      client = new Mqtt311({url, username: $("user").value, password,
        topics: Object.values(topics), onState: status, onMessage: receive});
    } catch (err) { status("closed", err.message); }
  });

  $("disconnect").addEventListener("click", () => client?.disconnect());

  function publish(topic, value) {
    if (!active) return false;
    if (client.publish(topic, JSON.stringify(value))) return true;
    $("notice").textContent = "訊息暫時送不出去，請確認連線。";
    return false;
  }

  $("chat").addEventListener("submit", e => {
    e.preventDefault();
    const message = $("message").value.trim();
    if (message && publish(topics?.chat, {name, message})) $("message").value = "";
  });

  function receive(topic, bytes) {
    if (bytes.length > 2048) return;
    let msg;
    try { msg = JSON.parse(text.decode(bytes)); } catch (_) { return; }
    if (!msg || typeof msg !== "object") return;
    if (topic === topics.chat && typeof msg.name === "string" && typeof msg.message === "string" &&
        msg.name.length <= 20 && msg.message.length <= 240) {
      const list = $("messages");
      const li = document.createElement("li");
      const author = document.createElement("strong");
      author.textContent = msg.name + "：";
      li.append(author, document.createTextNode(msg.message));
      list.append(li);
      while (list.childElementCount > 100) list.firstElementChild.remove();
      list.scrollTop = list.scrollHeight;
    } else if (topic === topics.board) {
      if (msg.t === "clear") {
        drawing = null;
        pen.clearRect(0, 0, canvas.width, canvas.height);
      } else if (msg.t === "line" && /^#[0-9a-f]{6}$/i.test(msg.color) &&
          [msg.x0, msg.y0, msg.x1, msg.y1].every(v => typeof v === "number" && v >= 0 && v <= 1)) {
        drawLine(msg);
      }
    }
  }

  function drawLine({x0, y0, x1, y1, color}) {
    pen.strokeStyle = pen.fillStyle = color;
    pen.lineWidth = 5;
    pen.beginPath();
    if (x0 === x1 && y0 === y1) {
      pen.arc(x0 * canvas.width, y0 * canvas.height, 2.5, 0, Math.PI * 2);
      pen.fill();
    } else {
      pen.moveTo(x0 * canvas.width, y0 * canvas.height);
      pen.lineTo(x1 * canvas.width, y1 * canvas.height);
      pen.stroke();
    }
  }

  function point(e) {
    const rect = canvas.getBoundingClientRect();
    const fix = v => Math.round(Math.max(0, Math.min(1, v)) * 10000) / 10000;
    return {x: fix((e.clientX - rect.left) / rect.width), y: fix((e.clientY - rect.top) / rect.height)};
  }

  function line(a, b, color) {
    // 不在本機先畫：包含自己，所有頁面都以 Broker 轉送回來的次序繪圖。
    publish(topics?.board, {t: "line", color, x0: a.x, y0: a.y, x1: b.x, y1: b.y});
  }

  canvas.addEventListener("pointerdown", e => {
    if (!active || drawing || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    const start = point(e);
    drawing = {id: e.pointerId, point: start, time: performance.now(), color: $("color").value};
    line(start, start, drawing.color);
  });

  canvas.addEventListener("pointermove", e => {
    if (!drawing || drawing.id !== e.pointerId || performance.now() - drawing.time < 20) return;
    move(e);
  });

  function move(e) {
    const next = point(e);
    if (next.x !== drawing.point.x || next.y !== drawing.point.y) line(drawing.point, next, drawing.color);
    drawing.point = next;
    drawing.time = performance.now();
  }

  canvas.addEventListener("pointerup", e => {
    if (drawing?.id === e.pointerId) { move(e); drawing = null; }
  });
  for (const event of ["pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(event, e => { if (drawing?.id === e.pointerId) drawing = null; });
  }

  $("clear").addEventListener("click", () => publish(topics?.board, {t: "clear"}));
})();

