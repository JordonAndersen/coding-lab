// CodeLab React sandbox. Runs inside <iframe sandbox="allow-scripts"> (opaque origin):
// compiles the student's JSX, renders the preview, and runs the lesson's checks.
// It talks to CodeLab only through postMessage, and both sides verify sender and origin.
(function () {
  'use strict';
  // This frame's own origin is opaque ("null"), but its URL is still on CodeLab's site,
  // so the URL's origin is the parent page's origin.
  const PARENT_ORIGIN = new URL(location.href).origin;
  const send = (msg) => window.parent.postMessage(Object.assign({ codelab: 'react-sandbox' }, msg), PARENT_ORIGIN);
  const style = document.createElement('style');
  style.textContent = 'html,body{margin:0;background:#fff;color:#111;font-family:system-ui,-apple-system,Segoe UI,sans-serif}body{padding:14px}';
  document.head.appendChild(style);

  const R = window.React, RD = window.ReactDOM;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const helpers = {
    sleep,
    click: async (el) => { el.click(); await sleep(40); },
    type: async (el, text) => {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      let v = '';
      for (const ch of text) { v += ch; setter.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); await sleep(15); }
      await sleep(40);
    },
  };

  class Boundary extends R.Component {
    constructor(p) { super(p); this.state = { err: null }; }
    static getDerivedStateFromError(err) { return { err }; }
    componentDidCatch(err) { this.props.onErr && this.props.onErr(err); }
    render() {
      return this.state.err
        ? R.createElement('pre', { style: { color: '#b42318', whiteSpace: 'pre-wrap', margin: 0 } }, 'Render error: ' + (this.state.err.message || this.state.err))
        : this.props.children;
    }
  }
  function mount(el, App, onErr) {
    const root = RD.createRoot(el);
    RD.flushSync(() => root.render(R.createElement(Boundary, { onErr }, R.createElement(App))));
    return root;
  }

  function compile(code) {
    const src = code
      .replace(/^\s*import\s+(?:React\s*,?\s*)?(?:\{([^}]*)\})?\s*from\s*['"]react(?:-dom(?:\/client)?)?['"];?[ \t]*$/gm, (m, named) => (named ? `const {${named}} = React;` : ''))
      .replace(/^\s*export\s+default\s+(?=function|class)/gm, '')
      .replace(/^\s*export\s+default\s+\w+;?\s*$/gm, '')
      .replace(/^\s*export\s+/gm, '');
    return window.Babel.transform(src, { presets: [['react', { runtime: 'classic' }]], filename: 'App.jsx' }).code;
  }

  // Runs the compiled code from a blob: script (allowed only by this frame's own policy).
  function loadApp(compiled) {
    return new Promise((resolve) => {
      const key = '__codelabApp' + Math.random().toString(36).slice(2);
      const box = (window[key] = {});
      const src = `(function(){try{${compiled}\n;window['${key}'].App=(typeof App!=='undefined')?App:null;}catch(e){window['${key}'].error=e;}})();`;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      const s = document.createElement('script');
      const prevError = window.onerror;
      window.onerror = (msg) => { box.error = new Error(String(msg)); return true; };
      const done = () => { window.onerror = prevError; URL.revokeObjectURL(url); s.remove(); delete window[key]; resolve(box); };
      s.onload = done;
      s.onerror = () => { box.error = box.error || new Error('Your code could not be loaded.'); done(); };
      s.src = url;
      document.head.appendChild(s);
    });
  }

  let previewRoot = null;
  const rootEl = document.getElementById('root');
  function renderPreview(App) {
    if (previewRoot) { try { previewRoot.unmount(); } catch (e) {} previewRoot = null; }
    rootEl.innerHTML = '';
    let renderError = null;
    try { previewRoot = mount(rootEl, App, (e) => (renderError = e)); } catch (e) { renderError = e; }
    return renderError ? String(renderError.message || renderError) : null;
  }

  async function run(m) {
    let compiled;
    try { compiled = compile(m.code); } catch (e) { return { error: 'JSX syntax error', detail: e.message }; }
    const box = await loadApp(compiled);
    if (box.error) return { error: 'Error while running your code', detail: String(box.error.message || box.error) };
    if (!box.App) return { error: 'Define a component named App' };
    const renderError = renderPreview(box.App);
    if (!m.lessonId) return { ok: true, renderError };
    const lesson = (window.CL && CL.reactLessons || []).find((l) => l.id === m.lessonId);
    const tests = lesson && lesson.exercise ? lesson.exercise.tests : [];
    const checks = [];
    for (const t of tests) {
      const area = document.createElement('div');
      area.style.cssText = 'position:absolute;left:-10000px;top:0;width:600px';
      document.body.appendChild(area);
      let ok = false, err = null, root = null;
      try { root = mount(area, box.App, (e) => (err = e)); ok = !!(await t.fn(area, helpers)) && !err; }
      catch (e) { err = e; }
      try { root && root.unmount(); } catch (e) {}
      area.remove();
      checks.push({ ok, error: err ? String(err.message || err) : null });
    }
    return { ok: true, renderError, checks };
  }

  window.addEventListener('message', async (e) => {
    if (e.source !== window.parent || e.origin !== PARENT_ORIGIN) return;
    const m = e.data || {};
    if (m.type !== 'react-run' || typeof m.code !== 'string') return;
    let result;
    try { result = await run(m); } catch (err) { result = { error: 'Something went wrong running your code', detail: String(err && err.message || err) }; }
    send(Object.assign({ type: 'react-result', id: m.id }, result));
  });

  // Keep the frame tall enough for whatever the student's app renders.
  new ResizeObserver(() => send({ type: 'height', height: Math.ceil(document.documentElement.scrollHeight) })).observe(document.body);
  send({ type: 'ready' });
})();
