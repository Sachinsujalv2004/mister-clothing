/* APK-only adapter; injected at document start for the trusted portal origin. */
(() => {
  "use strict";
  if (window.top !== window || location.origin !== "https://mister-clothing.vercel.app" || !window.G2WNativeTransport) return;
  const transport = window.G2WNativeTransport;
  const pending = new Map();
  let busy = false, serial = 0;
  transport.onmessage = event => {
    let response;
    try { response = JSON.parse(event.data); } catch { return; }
    const handler = pending.get(response.id);
    if (!handler) return;
    pending.delete(response.id); clearTimeout(handler.timeout);
    if (response.ok) handler.resolve(response.result);
    else handler.reject(new DOMException(response.error.message, response.error.name || "Error"));
  };
  function request(command, jobId, fields = {}) {
    const id = String(++serial);
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => { pending.delete(id); reject(new Error("Android sharing timed out. Retry photo preparation.")); }, 30000);
      pending.set(id, {resolve, reject, timeout});
      try { transport.postMessage(JSON.stringify({id, command, jobId, ...fields})); }
      catch (error) { clearTimeout(timeout); pending.delete(id); reject(error); }
    });
  }
  function canShare(data) {
    if (!data || (!data.text && !data.files?.length)) return false;
    return !data.files || Array.from(data.files).every(file => file instanceof Blob && ["image/jpeg", "image/png", "image/webp"].includes(file.type));
  }
  function safeName(value) { return (value || "stock").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) || "stock"; }
  function wrapLines(context, text, width) {
    const lines = [];
    for (const paragraph of String(text || "").split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (line && context.measureText(next).width > width) { lines.push(line); line = word; }
        else line = next;
      }
      lines.push(line);
    }
    return lines;
  }
  function makeCard(name, text, kind) {
    const canvas = document.createElement("canvas"), context = canvas.getContext("2d");
    if (!context) throw new Error("This phone cannot prepare stock separator cards.");
    canvas.width = 1200; canvas.height = kind === "description" ? 1200 : 600;
    context.fillStyle = "#f8f4e8"; context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = "#c9a45c"; context.lineWidth = 8; context.strokeRect(28, 28, canvas.width - 56, canvas.height - 56);
    context.fillStyle = "#1f5537"; context.textAlign = "center"; context.font = "700 46px sans-serif";
    context.fillText(kind === "description" ? "MISTER CLOTHING" : "NEXT STOCK", canvas.width / 2, 100);
    context.textAlign = "left"; context.font = kind === "description" ? "32px sans-serif" : "700 48px sans-serif";
    const lines = wrapLines(context, text, canvas.width - 160), lineHeight = kind === "description" ? 48 : 68;
    const start = Math.max(170, (canvas.height - lines.length * lineHeight) / 2);
    lines.forEach((line, index) => context.fillText(line, 80, start + index * lineHeight));
    const encoded = canvas.toDataURL("image/jpeg", .92).split(",")[1], binary = atob(encoded), bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    canvas.width = canvas.height = 1;
    return new File([bytes], name, {type: "image/jpeg"});
  }
  async function share(data) {
    if (busy) throw new DOMException("Another share is already in progress", "InvalidStateError");
    if (!canShare(data)) throw new TypeError("Only JPEG, PNG, WebP photos and descriptions are supported");
    if (!navigator.userActivation?.isActive) throw new DOMException("Tap Share to open Android sharing", "NotAllowedError");
    busy = true;
    const groups = data.groups?.length ? Array.from(data.groups, group => ({files: Array.from(group.files || []), text: group.text || ""})) : null;
    const files = groups ? groups.flatMap(group => group.files) : Array.from(data.files || []);
    const groupManifest = groups ? groups.map((group, index) => ({
      start: groups.slice(0, index).reduce((sum, entry) => sum + entry.files.length, 0),
      count: group.files.length,
      text: group.text
    })) : undefined;
    const jobId = crypto.randomUUID();
    console.info("[G2W Android] preparing", {fileCount: files.length, totalBytes: files.reduce((sum, file) => sum + file.size, 0), textLength: (data.text || "").length});
    try {
      await request("begin", jobId, {count: files.length, bytes: files.reduce((sum, file) => sum + file.size, 0), text: data.text || "", groups: groupManifest});
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        await request("file", jobId, {index, bytes: file.size, type: file.type});
        for (let offset = 0; offset < file.size; offset += 192 * 1024) {
          const bytes = new Uint8Array(await file.slice(offset, offset + 192 * 1024).arrayBuffer());
          let binary = "";
          for (let start = 0; start < bytes.length; start += 8192) binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
          await request("chunk", jobId, {offset, data: btoa(binary)});
        }
        await request("endFile", jobId);
      }
      const result = await request("finish", jobId);
      console.info("[G2W Android] share sheet opened", {fileCount: files.length});
      return result;
    } catch (error) {
      await request("abort", jobId).catch(() => {});
      console.error("[G2W Android] failed", {name: error.name, message: error.message});
      throw error;
    } finally { busy = false; }
  }
  window.G2WAndroidShare = Object.freeze({version: "0.1", share, canShare});
  Object.defineProperty(navigator, "share", {configurable: true, value: share});
  Object.defineProperty(navigator, "canShare", {configurable: true, value: canShare});

  // Compatibility with the already deployed portal: collect its selected output
  // from the synchronous Download images action, suppressing actual downloads.
  // Future portal releases call G2WAndroidShare directly and bypass this shim.
  document.addEventListener("click", event => {
    const button = event.target.closest?.("button");
    if (!button || button.disabled || button.hasAttribute("data-native-share-adapter")
        || !button.textContent.includes("Open device share")) return;
    const modal = button.closest(".customer-share-modal");
    if (!modal) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (busy) return;
    const download = Array.from(modal.querySelectorAll("button")).find(element => element.textContent.trim() === "Download images");
    const text = modal.querySelector("#customer-share-description")?.value || "";
    const files = [], urls = new Map(), originalCreate = URL.createObjectURL, originalClick = HTMLAnchorElement.prototype.click;
    try {
      if (download && !download.disabled) {
        URL.createObjectURL = function(blob) { const url = originalCreate.call(URL, blob); urls.set(url, blob); return url; };
        HTMLAnchorElement.prototype.click = function() {
          const blob = urls.get(this.href);
          if (blob) files.push(blob instanceof File ? blob : new File([blob], this.download, {type: blob.type}));
          else originalClick.call(this);
        };
        download.click();
      }
    } finally {
      URL.createObjectURL = originalCreate; HTMLAnchorElement.prototype.click = originalClick;
      for (const url of urls.keys()) URL.revokeObjectURL(url);
    }
    const feedback = message => {
      for (const notice of modal.querySelectorAll(".share-feedback")) {
        if (/image downloads? started/.test(notice.textContent)) notice.textContent = "Photos prepared for Android sharing.";
      }
      let element = modal.querySelector(".g2w-android-feedback");
      if (!element) { element = document.createElement("p"); element.className = "g2w-android-feedback share-feedback"; element.setAttribute("role", "status"); modal.querySelector(".modal-body")?.append(element); }
      element.textContent = message;
    };
    feedback(`Preparing ${files.length} photos for Android sharing…`);
    // Invoked synchronously inside this trusted user click; preparation awaits
    // acknowledgements only after user activation has been checked.
    const mode = modal.querySelector(".customer-photo-output select")?.value;
    const stockCounts = [];
    for (const image of modal.querySelectorAll(".customer-share-photos img")) {
      const key = image.title || "Stock";
      const previous = stockCounts.at(-1);
      if (previous?.key === key) previous.count++;
      else stockCounts.push({key, count: 1});
    }
    const descriptions = text.split(/\n\n[^\n]+\n\n/);
    let offset = 0;
    const groups = mode !== "collage" && stockCounts.reduce((sum, stock) => sum + stock.count, 0) === files.length ? stockCounts.map((stock, index) => {
      const group = {files: files.slice(offset, offset + stock.count), text: descriptions.length === stockCounts.length ? descriptions[index] : stock.key};
      offset += stock.count; return group;
    }) : undefined;
    share({files, text, groups}).then(() => feedback("Stock selection ready for Android sharing."))
      .catch(error => feedback(error.name === "AbortError" ? "Photo preparation cancelled." : error.message));
  }, true);
  console.info("[G2W Android] native adapter ready", {version: "0.1"});
})();
