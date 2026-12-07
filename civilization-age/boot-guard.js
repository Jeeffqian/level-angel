// 入口模块之外的首屏兜底（经典脚本，不经打包，需在旧内核上运行）。模块内的启动看门狗只有在入口开始执行后才存在，
// 此处负责其之前的阶段，并区分三种情况，而不是到点一律报“时间过长”：
// 1. 入口仍在下载（计时器回调不可能在模块同步求值期间运行，所以入口 load 未触发即为仍在下载）：慢网提示，可继续等待；
// 2. 入口已求值（模块脚本求值抛错时同样触发 load）却没有进入 boot()：内核不兼容或启动出错，立即说明；
// 3. 入口下载失败 / 内核不支持模块脚本：立即说明。
// 计时只累计页面可见的时间，后台标签页或被切走的 App 不会误报。结论写入 localStorage，由下次成功启动的模块上报诊断。
(function () {
  var box = null, text = null, reason = null, loaded = false, modules = 0, lastError = '';
  var visibleMs = 0, since = document.visibilityState === 'hidden' ? 0 : Date.now(), timer = 0;
  var SLOW_MS = 20000, LOST_MS = 60000;
  function started() { return !!window.__aocBootStarted; }
  function elapsed() { return visibleMs + (since ? Date.now() - since : 0); }
  function remember(why) {
    try {
      var previous = JSON.parse(localStorage.getItem('aoc-boot-guard') || 'null');
      var count = previous && previous.reason === why ? Math.min(99, (previous.count || 1) + 1) : 1;
      localStorage.setItem('aoc-boot-guard', JSON.stringify({ reason: why, count: count, at: Date.now() }));
    } catch (e) { /* 存储不可用不影响提示 */ }
  }
  function show(why, message) {
    if (started()) return;
    var loading = document.getElementById('loading');
    if (!loading) return;
    if (reason !== why) remember(why);
    reason = why;
    if (!box) {
      var retry = document.createElement('button');
      box = document.createElement('div'); text = document.createElement('p');
      box.className = 'boot-problem'; box.setAttribute('role', 'alert'); box.setAttribute('data-boot-guard', '');
      retry.type = 'button'; retry.className = 'primary'; retry.textContent = '重新加载';
      retry.onclick = function () { location.reload(); };
      box.appendChild(text); box.appendChild(retry); loading.appendChild(box);
    }
    text.textContent = message;
  }
  function clear() {
    if (timer) clearInterval(timer);
    timer = 0;
    if (box && box.parentNode) box.parentNode.removeChild(box);
    box = null;
  }
  function failed() {
    show('error', '游戏无法在当前浏览器中启动' + (lastError ? '（' + lastError + '）' : '') + '。请把浏览器或 App 更新到最新版本后重新加载；已有存档不会被删除。');
  }
  function tick() {
    if (started()) { clear(); return; }
    if (loaded) { failed(); return; }
    var ms = elapsed();
    if (ms >= LOST_MS) show('lost', '游戏下载已持续 ' + Math.round(ms / 1000) + ' 秒仍未完成，网络可能已中断。请检查网络后重新加载；已有存档不会被删除。');
    else if (ms >= SLOW_MS) show('slow', '网络较慢，游戏仍在下载（已等待 ' + Math.round(ms / 1000) + ' 秒）。可以继续等待，或重新加载；已有存档不会被删除。');
  }

  // 供入口模块调用：撤下兜底提示并取回本次等待情况，用于诊断上报。
  window.__aocBootGuard = { done: function () { var result = { reason: reason, waitMs: elapsed() }; clear(); return result; } };

  if (!('noModule' in document.createElement('script'))) {
    show('nomodule', '当前浏览器版本过旧，无法运行游戏。请把浏览器或 App 更新到最新版本后重新打开；已有存档不会被删除。');
    return;
  }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') { if (since) visibleMs += Date.now() - since; since = 0; }
    else if (!since) since = Date.now();
  });
  addEventListener('error', function (event) {
    var target = event.target;
    if (target && target.tagName === 'SCRIPT') {
      // 资源下载失败（含旧页面引用已删除的资源）：联网时自动重试一次，避免一次瞬断就要用户手动操作。
      var retried = 0;
      try { retried = Number(sessionStorage.getItem('aoc-boot-retry') || 0); } catch (e) { retried = Date.now(); }
      if (navigator.onLine !== false && Date.now() - retried > 120000) {
        try { sessionStorage.setItem('aoc-boot-retry', String(Date.now())); location.reload(); return; } catch (e) { /* 无法记录则不自动重试，避免循环 */ }
      }
      show('script', '游戏资源下载失败，请检查网络后重新加载；已有存档不会被删除。');
      return;
    }
    if (!started() && event.error && event.error.name) lastError = String(event.error.name).slice(0, 40);
    else if (!started() && event.message) lastError = String(event.message).slice(0, 40);
  }, true);
  // 元素的 load 事件不会传到 window（HTML 规范），只能在 document 上捕获。
  document.addEventListener('load', function (event) {
    var target = event.target;
    if (target && target.tagName === 'SCRIPT' && target.type === 'module') {
      // 开发环境另有 /@vite/client 等模块脚本：全部求值完成后仍未进入 boot() 才算启动失败。
      loaded = ++modules >= document.querySelectorAll('script[type="module"][src]').length;
      if (loaded && !started()) failed();
    }
  }, true);
  timer = setInterval(tick, 1000);
})();
