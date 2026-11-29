const A = window.__dirwiseHost.jsxRuntime, G = A.Fragment, r = A.jsx, o = A.jsxs;
A.jsx;
const Q = window.__dirwiseHost.react, {
  Children: oe,
  Component: ie,
  Fragment: ce,
  PureComponent: de,
  StrictMode: pe,
  Suspense: ue,
  cloneElement: me,
  createContext: xe,
  createElement: fe,
  createRef: he,
  forwardRef: ye,
  isValidElement: be,
  lazy: ve,
  memo: ge,
  startTransition: we,
  use: Ne,
  useCallback: ke,
  useContext: Ce,
  useDebugValue: _e,
  useDeferredValue: Se,
  useEffect: H,
  useId: De,
  useImperativeHandle: Ee,
  useInsertionEffect: Te,
  useLayoutEffect: ze,
  useMemo: Ie,
  useOptimistic: Le,
  useReducer: Pe,
  useRef: O,
  useState: m,
  useSyncExternalStore: Re,
  useTransition: Fe
} = Q, e = window.__dirwiseHost, V = "fw-sidebar-row mx-2 flex h-[28px] items-center gap-2 rounded-[6px] px-2 text-left text-[13px] text-primary", J = "finder-remote-connections", K = "finder-remote-connections-collapsed";
function Z(s, c) {
  return s ? c ? "is-active" : "is-active-dim" : "";
}
function ee() {
  try {
    const s = localStorage.getItem(J);
    if (s === null) return [];
    const c = JSON.parse(s);
    if (!Array.isArray(c)) return [];
    const l = /* @__PURE__ */ new Set(), p = [];
    for (const i of c) {
      if (typeof i != "object" || i === null) continue;
      const x = typeof i.id == "string" ? i.id.trim() : "";
      x === "" || l.has(x.toLowerCase()) || (l.add(x.toLowerCase()), p.push({
        id: x,
        name: typeof i.name == "string" && i.name.trim() !== "" ? i.name : x,
        scope: typeof i.scope == "string" && e.remote.isRemote(i.scope) ? i.scope : null
      }));
    }
    return p;
  } catch {
    return [];
  }
}
function te(s) {
  try {
    localStorage.setItem(J, JSON.stringify(s));
  } catch {
  }
}
function X() {
  H(() => (e.ui.pushModal(), () => e.ui.popModal()), []);
}
function re({ entry: s, active: c, windowFocused: l, onNavigate: p }) {
  const i = s.total_bytes != null && s.free_bytes != null && s.total_bytes > 0 ? {
    free: s.free_bytes,
    total: s.total_bytes,
    usedPercent: Math.min(
      100,
      Math.max(0, Math.round((s.total_bytes - s.free_bytes) / s.total_bytes * 100))
    )
  } : null, x = i === null ? null : e.t("drive.capacity", {
    free: e.formatSize(i.free, !1),
    total: e.formatSize(i.total, !1)
  }), b = i !== null || /^[A-Za-z]:$/.test(s.name) ? e.icons.HardDrive : e.icons.Folder, w = i === null ? { paddingLeft: 34 } : {
    paddingLeft: 34,
    height: "auto",
    alignItems: "flex-start",
    paddingTop: 6,
    paddingBottom: 6
  };
  return /* @__PURE__ */ o(
    "button",
    {
      type: "button",
      "data-tooltip": s.path,
      onClick: () => p(s.path),
      className: V + " w-[calc(100%-1rem)] " + Z(c, l),
      style: w,
      children: [
        /* @__PURE__ */ r(
          b,
          {
            size: 15,
            strokeWidth: 1.75,
            className: "fw-sidebar-icon shrink-0",
            color: c ? "var(--accent)" : "var(--text-secondary)",
            style: i === null ? void 0 : { marginTop: 1 }
          }
        ),
        /* @__PURE__ */ o("span", { className: "flex min-w-0 flex-1 flex-col gap-1", children: [
          /* @__PURE__ */ r("span", { className: "truncate", children: s.name }),
          i !== null && x !== null && /* @__PURE__ */ o(G, { children: [
            /* @__PURE__ */ r(
              "span",
              {
                role: "progressbar",
                "aria-label": x,
                "aria-valuemin": 0,
                "aria-valuemax": 100,
                "aria-valuenow": i.usedPercent,
                className: "block h-[5px] w-full overflow-hidden rounded-full",
                style: { backgroundColor: "var(--border)" },
                children: /* @__PURE__ */ r(
                  "span",
                  {
                    className: "block h-full rounded-full",
                    style: {
                      width: i.usedPercent + "%",
                      backgroundColor: "var(--accent)"
                    }
                  }
                )
              }
            ),
            /* @__PURE__ */ r("span", { className: "truncate text-[11px] leading-none text-secondary", children: x })
          ] })
        ] })
      ]
    }
  );
}
function Y({ tone: s }) {
  return /* @__PURE__ */ r("span", { className: "h-1.5 w-1.5 shrink-0 rounded-full", style: { backgroundColor: s === "on" ? "var(--accent)" : s === "wait" ? "#d5a021" : "var(--border)" } });
}
function U({ children: s, onClick: c, disabled: l }) {
  return /* @__PURE__ */ r(
    "button",
    {
      type: "button",
      onClick: c,
      disabled: l,
      className: "shrink-0 rounded-md border border-line px-2 py-1 text-[11px] text-primary transition-colors hover:border-accent hover:text-accent disabled:opacity-40",
      children: s
    }
  );
}
const ne = "10499";
function B(s) {
  let c = String(s || "").trim();
  if (c === "") return "";
  /^https?:\/\//i.test(c) || (c = "http://" + c);
  const l = c.match(/^(https?:\/\/)([^/?#]+)(.*)$/i);
  if (l === null) return c;
  const [, p, i, x] = l, b = /:\d+$/.test(i) || /^\[[^\]]+\]$/.test(i) ? i : i + ":" + ne;
  return (p + b + x).replace(/\/+$/, "");
}
function ae({ onClose: s, onConnect: c }) {
  X();
  const [l, p] = m(null), [i, x] = m([]), [_, b] = m(null), [w, S] = m(""), [D, T] = m(""), [N, I] = m(""), [k, d] = m(null), [f, h] = m(!1), [v, L] = m(!1), z = O(!1), C = O(!1), E = O(!1), g = O(!0);
  function P(t) {
    p(t), z.current || S(t.device_name), C.current || T(t.relay_url), E.current || I(t.password === void 0 ? "" : t.password);
  }
  async function R() {
    let t = null;
    try {
      if (t = await e.invoke("relay_status"), !g.current) return;
      P(t);
    } catch (a) {
      g.current && d(e.errorText(a));
    }
    if (!(C.current || t === null)) {
      if (t.relay_url.trim() === "") {
        x([]), b(null);
        return;
      }
      try {
        const a = await e.invoke("relay_devices");
        if (!g.current) return;
        x(a), b(null);
      } catch (a) {
        g.current && b(e.errorText(a));
      }
    }
  }
  H(() => {
    g.current = !0, R();
    const t = window.setInterval(() => {
      R();
    }, 4e3);
    return () => {
      g.current = !1, window.clearInterval(t);
    };
  }, []);
  async function W(t) {
    if (f) return;
    const a = B(D);
    if (t) {
      if (a === "") {
        d(e.t("relay.needServer"));
        return;
      }
      if (!/^https?:\/\/\S+$/i.test(a)) {
        d(e.t("relay.addressInvalid"));
        return;
      }
    }
    h(!0), d(null);
    try {
      if (t && l !== null && (a !== l.relay_url || N !== l.password)) {
        const y = await e.invoke("relay_set_relay_url", { url: a, password: N });
        C.current = !1, E.current = !1, P(y);
      }
      const u = await e.invoke("relay_set_enabled", { enabled: t });
      P(u), window.setTimeout(() => {
        R();
      }, 700);
    } catch (u) {
      d(e.errorText(u));
    } finally {
      h(!1);
    }
  }
  async function M() {
    const t = w.trim();
    if (t === "") {
      d(e.t("relay.nameInvalid"));
      return;
    }
    h(!0), d(null);
    try {
      const a = await e.invoke("relay_set_device_name", { name: t });
      z.current = !1, P(a);
    } catch (a) {
      d(e.errorText(a));
    } finally {
      h(!1);
    }
  }
  async function F() {
    if (f || v) return;
    const t = B(D);
    if (t === "") {
      d(e.t("relay.needServer"));
      return;
    }
    if (!/^https?:\/\/\S+$/i.test(t)) {
      d(e.t("relay.addressInvalid"));
      return;
    }
    L(!0), d(null);
    try {
      if (l === null || t !== l.relay_url || N !== l.password) {
        const u = await e.invoke("relay_set_relay_url", { url: t, password: N });
        if (!g.current) return;
        C.current = !1, E.current = !1, P(u);
      }
      const a = await e.invoke("relay_devices");
      if (!g.current) return;
      x(a), b(null), C.current = !1, E.current = !1;
    } catch (a) {
      g.current && d(e.errorText(a));
    } finally {
      g.current && L(!1);
    }
  }
  const j = i.filter((t) => t.id !== (l === null ? void 0 : l.device_id)), $ = l === null || !l.enabled ? "off" : l.connected ? "on" : "wait", n = l === null ? e.t("relay.checking") : l.enabled ? l.connected ? e.t("relay.connected") : e.t("relay.connecting") : e.t("relay.off");
  return /* @__PURE__ */ o(
    e.Dialog,
    {
      label: e.t("relay.title"),
      width: 720,
      onClose: s,
      actions: [
        { label: e.t("relay.refreshNow"), onClick: () => {
          R();
        }, disabled: f },
        { label: e.t("common.close"), onClick: s }
      ],
      children: [
        /* @__PURE__ */ o("div", { children: [
          /* @__PURE__ */ r("h2", { className: "text-[14px] font-semibold text-primary", children: e.t("relay.title") }),
          /* @__PURE__ */ r("p", { className: "mt-1 text-[12px] leading-relaxed text-secondary", children: e.t("relay.subtitle") })
        ] }),
        l === null ? /* @__PURE__ */ r("p", { className: "border-t border-line pt-3 text-[12px] text-secondary", children: k === null ? e.t("relay.checking") : k }) : /* @__PURE__ */ o("div", { className: "flex max-h-[62vh] flex-col gap-3 overflow-y-auto pr-0.5", children: [
          /* @__PURE__ */ o(
            "div",
            {
              className: "flex items-center justify-between gap-4 rounded-lg border border-line px-3 py-2",
              style: { backgroundColor: "var(--bg-window)" },
              children: [
                /* @__PURE__ */ o("span", { className: "flex min-w-0 items-center gap-2 text-[12px] text-primary", children: [
                  /* @__PURE__ */ r(Y, { tone: $ }),
                  /* @__PURE__ */ r("span", { className: "truncate", children: e.t("relay.thisPc") }),
                  /* @__PURE__ */ r("span", { className: "truncate text-[11px] text-secondary", children: l.device_name })
                ] }),
                /* @__PURE__ */ r("span", { className: "shrink-0 text-[11px] text-secondary", children: n })
              ]
            }
          ),
          (k !== null || l.last_error !== null) && /* @__PURE__ */ o(
            "p",
            {
              className: "rounded-lg border border-line p-2.5 text-[11px] leading-relaxed",
              style: { color: "var(--danger)" },
              children: [
                e.t("relay.error"),
                " ",
                k === null ? l.last_error : k
              ]
            }
          ),
          /* @__PURE__ */ o("section", { className: "flex flex-col gap-2 border-t border-line pt-3", children: [
            /* @__PURE__ */ o("label", { className: "flex items-start gap-2 text-[12px] text-primary", children: [
              /* @__PURE__ */ r(
                "input",
                {
                  type: "checkbox",
                  checked: l.enabled,
                  disabled: f,
                  onChange: (t) => {
                    W(t.target.checked);
                  },
                  className: "mt-0.5"
                }
              ),
              /* @__PURE__ */ o("span", { className: "flex flex-col gap-1", children: [
                /* @__PURE__ */ r("span", { children: e.t("relay.enable") }),
                /* @__PURE__ */ r("span", { className: "text-[10px] leading-relaxed text-secondary", children: e.t("relay.enableHint") })
              ] })
            ] }),
            !l.enabled && /* @__PURE__ */ r("p", { className: "pl-[24px] text-[10px] leading-relaxed text-secondary", children: e.t("relay.disabledHint") }),
            /* @__PURE__ */ o("div", { className: "mt-1 flex items-center gap-2", children: [
              /* @__PURE__ */ r("span", { className: "w-[112px] shrink-0 text-[11px] text-secondary", children: e.t("relay.deviceName") }),
              /* @__PURE__ */ r(
                "input",
                {
                  type: "text",
                  value: w,
                  maxLength: 40,
                  disabled: f,
                  spellCheck: !1,
                  onChange: (t) => {
                    z.current = !0, S(t.target.value);
                  },
                  onKeyDown: (t) => {
                    t.key === "Enter" && (t.preventDefault(), M());
                  },
                  className: "min-w-0 flex-1 rounded-md border border-line bg-transparent px-2 py-1 text-[11px] text-primary outline-none focus:border-accent"
                }
              ),
              /* @__PURE__ */ r(U, { onClick: () => {
                M();
              }, disabled: f || w.trim() === l.device_name, children: e.t("relay.saveName") })
            ] }),
            /* @__PURE__ */ o("div", { className: "flex items-center gap-2", children: [
              /* @__PURE__ */ r("span", { className: "w-[112px] shrink-0 text-[11px] text-secondary", children: e.t("relay.server") }),
              /* @__PURE__ */ r(
                "input",
                {
                  type: "text",
                  value: D,
                  placeholder: e.t("relay.serverPlaceholder"),
                  disabled: f || v,
                  spellCheck: !1,
                  onChange: (t) => {
                    C.current = !0, T(t.target.value);
                  },
                  onKeyDown: (t) => {
                    t.key === "Enter" && (t.preventDefault(), F());
                  },
                  className: "min-w-0 flex-1 rounded-md border border-line bg-transparent px-2 py-1 font-mono text-[11px] text-primary outline-none focus:border-accent",
                  style: { backgroundColor: "var(--bg-window)" }
                }
              )
            ] }),
            /* @__PURE__ */ o("div", { className: "flex items-center gap-2", children: [
              /* @__PURE__ */ r("span", { className: "w-[112px] shrink-0 text-[11px] text-secondary", children: e.t("relay.password") }),
              /* @__PURE__ */ r(
                "input",
                {
                  type: "password",
                  value: N,
                  placeholder: e.t("relay.passwordPlaceholder"),
                  disabled: f || v,
                  spellCheck: !1,
                  autoComplete: "off",
                  onChange: (t) => {
                    E.current = !0, I(t.target.value);
                  },
                  onKeyDown: (t) => {
                    t.key === "Enter" && (t.preventDefault(), F());
                  },
                  className: "min-w-0 flex-1 rounded-md border border-line bg-transparent px-2 py-1 text-[11px] text-primary outline-none focus:border-accent",
                  style: { backgroundColor: "var(--bg-window)" }
                }
              ),
              /* @__PURE__ */ r(U, { onClick: () => {
                F();
              }, disabled: f || v, children: v ? e.t("relay.fetching") : e.t("relay.fetch") })
            ] })
          ] }),
          /* @__PURE__ */ o("section", { className: "flex flex-col gap-2 border-t border-line pt-3", children: [
            /* @__PURE__ */ o("div", { className: "flex items-baseline justify-between gap-3", children: [
              /* @__PURE__ */ r("h3", { className: "text-[12px] font-semibold text-primary", children: e.t("relay.devices") }),
              /* @__PURE__ */ r("span", { className: "text-[10px] text-secondary", children: e.t("relay.found", { count: j.length }) })
            ] }),
            /* @__PURE__ */ r("p", { className: "text-[10px] leading-relaxed text-secondary", children: e.t("relay.devicesHint") }),
            _ !== null && /* @__PURE__ */ o("p", { className: "text-[10px] leading-relaxed", style: { color: "var(--danger)" }, children: [
              e.t("relay.devicesError"),
              " ",
              _
            ] }),
            j.length > 0 && /* @__PURE__ */ r("div", { className: "flex flex-col overflow-hidden rounded-lg border border-line", children: j.map((t, a) => /* @__PURE__ */ o(
              "div",
              {
                className: a === 0 ? "flex items-center gap-2 px-2.5 py-2" : "flex items-center gap-2 border-t border-line px-2.5 py-2",
                children: [
                  /* @__PURE__ */ r(Y, { tone: "on" }),
                  /* @__PURE__ */ o("span", { className: "flex min-w-0 flex-1 flex-col", children: [
                    /* @__PURE__ */ r("span", { className: "truncate text-[11px] text-primary", children: t.name }),
                    /* @__PURE__ */ o("span", { className: "truncate font-mono text-[10px] text-secondary", children: [
                      t.id,
                      " · v",
                      t.version === "" ? "?" : t.version
                    ] })
                  ] }),
                  /* @__PURE__ */ r(U, { onClick: () => c(t), children: e.t("relay.connect") })
                ]
              },
              t.id
            )) }),
            j.length === 0 && /* @__PURE__ */ r(
              "p",
              {
                className: "rounded-lg border border-line px-2.5 py-2 text-[11px] leading-relaxed text-secondary",
                style: { backgroundColor: "var(--bg-window)" },
                children: e.t("relay.noDevices")
              }
            )
          ] }),
          /* @__PURE__ */ r(
            "p",
            {
              className: "rounded-lg border border-line p-2.5 text-[10px] leading-relaxed text-secondary",
              style: { backgroundColor: "var(--bg-window)" },
              children: e.t("relay.warning")
            }
          )
        ] })
      ]
    }
  );
}
function le({ connection: s, onClose: c, onSave: l }) {
  X();
  const [p, i] = m(() => e.remote.home(s.id)), [x, _] = m([]), [b, w] = m(!0), [S, D] = m(null);
  H(() => {
    let d = !0;
    return w(!0), D(null), _([]), e.remote.list(p, !1, !0).then((f) => {
      d && _(
        f.filter((h) => h.is_dir).sort((h, v) => h.name.localeCompare(v.name, "zh-CN", { sensitivity: "base" }))
      );
    }).catch((f) => {
      d && D(e.errorText(f));
    }).finally(() => {
      d && w(!1);
    }), () => {
      d = !1;
    };
  }, [p]);
  const T = e.remote.parse(p), N = e.remote.parentPath(p), I = T === null || T.inner === "", k = I ? e.t("remote.allDisks") : T.inner.replace(/\//g, "\\");
  return /* @__PURE__ */ o(
    e.Dialog,
    {
      label: e.t("remote.scopeTitle"),
      width: 560,
      onClose: c,
      closeOnOverlay: !1,
      leftAction: { label: e.t("remote.scopeAll"), onClick: () => l(null) },
      actions: [
        { label: e.t("common.cancel"), onClick: c },
        {
          label: e.t("remote.scopeUse"),
          kind: "primary",
          disabled: I,
          onClick: () => l(p)
        }
      ],
      children: [
        /* @__PURE__ */ o("div", { children: [
          /* @__PURE__ */ r("h2", { className: "text-[14px] font-semibold text-primary", children: e.t("remote.scopeTitle") }),
          /* @__PURE__ */ r("p", { className: "mt-1 text-[12px] leading-relaxed text-secondary", children: e.t("remote.scopeHint", { device: s.name }) })
        ] }),
        /* @__PURE__ */ o(
          "div",
          {
            className: "flex items-center gap-2 rounded-lg border border-line px-2.5 py-2",
            style: { backgroundColor: "var(--bg-window)" },
            children: [
              /* @__PURE__ */ r(
                "button",
                {
                  type: "button",
                  "aria-label": e.t("remote.scopeUp"),
                  "data-tooltip": e.t("remote.scopeUp"),
                  disabled: N === null,
                  onClick: () => {
                    N !== null && i(N);
                  },
                  className: "flex h-6 w-6 shrink-0 items-center justify-center rounded border border-line text-secondary transition-colors hover:border-accent hover:text-accent disabled:opacity-35",
                  children: /* @__PURE__ */ r(e.icons.ArrowUp, { size: 13, strokeWidth: 2 })
                }
              ),
              /* @__PURE__ */ r(e.icons.Folder, { size: 15, strokeWidth: 1.75, className: "shrink-0 text-secondary" }),
              /* @__PURE__ */ r("code", { className: "min-w-0 flex-1 select-all truncate font-mono text-[11px] text-primary", title: p, children: k })
            ]
          }
        ),
        /* @__PURE__ */ r("div", { className: "flex max-h-[44vh] min-h-[150px] flex-col overflow-y-auto rounded-lg border border-line", children: b ? /* @__PURE__ */ r("p", { className: "px-3 py-3 text-[12px] text-secondary", children: e.t("remote.scopeLoading") }) : S !== null ? /* @__PURE__ */ r("p", { className: "px-3 py-3 text-[12px]", style: { color: "var(--danger)" }, children: S }) : x.length === 0 ? /* @__PURE__ */ r("p", { className: "px-3 py-3 text-[12px] text-secondary", children: e.t("remote.scopeEmpty") }) : x.map((d, f) => {
          const v = /^[A-Za-z]:$/.test(d.name) ? e.icons.HardDrive : e.icons.Folder, L = e.remote.join(p, d.name);
          return /* @__PURE__ */ o(
            "div",
            {
              className: "flex items-center gap-1.5 px-2 py-1.5" + (f > 0 ? " border-t border-line" : ""),
              children: [
                /* @__PURE__ */ o(
                  "button",
                  {
                    type: "button",
                    onClick: () => i(L),
                    className: "flex min-w-0 flex-1 items-center gap-2 rounded px-1 py-0.5 text-left text-[12px] text-primary hover:bg-hover",
                    children: [
                      /* @__PURE__ */ r(v, { size: 15, strokeWidth: 1.75, className: "shrink-0 text-secondary" }),
                      /* @__PURE__ */ r("span", { className: "truncate", children: d.name }),
                      /* @__PURE__ */ r(e.icons.ChevronRight, { size: 13, strokeWidth: 2, className: "ml-auto shrink-0 text-secondary" })
                    ]
                  }
                ),
                /* @__PURE__ */ r(
                  "button",
                  {
                    type: "button",
                    onClick: () => l(L),
                    className: "shrink-0 rounded border border-line px-2 py-1 text-[10px] text-secondary transition-colors hover:border-accent hover:text-accent",
                    children: e.t("remote.scopePick")
                  }
                )
              ]
            },
            d.path
          );
        }) }),
        /* @__PURE__ */ r("p", { className: "text-[10px] leading-relaxed text-secondary", children: e.t("remote.scopeFooter") })
      ]
    }
  );
}
function se({ currentPath: s, windowFocused: c, navigate: l }) {
  const [p, i] = m(ee), [x, _] = m(() => {
    try {
      return localStorage.getItem(K) === "1";
    } catch {
      return !1;
    }
  }), [b, w] = m(() => /* @__PURE__ */ new Set()), [S, D] = m({}), [T, N] = m({}), [I, k] = m(null), [d, f] = m(null), [h, v] = m(null), [L, z] = m(!1), [C, E] = m(null);
  H(() => {
    te(p);
    for (const n of p)
      e.remote.setName(n.id, n.name), e.remote.applyScope(n.id, n.scope);
  }, [p]);
  function g() {
    _((n) => {
      const t = !n;
      try {
        localStorage.setItem(K, t ? "1" : "0");
      } catch {
      }
      return t;
    });
  }
  async function P(n) {
    const t = e.remote.home(n.id);
    if (!(T[n.id] === t && S[n.id] !== void 0)) {
      k(n.id), f(null);
      try {
        const a = await e.remote.list(t, !1);
        D((u) => ({
          ...u,
          [n.id]: a.filter((y) => y.is_dir).sort((y, q) => y.name.localeCompare(q.name, "zh-CN", { sensitivity: "base" }))
        })), N((u) => ({ ...u, [n.id]: t }));
      } catch (a) {
        f(e.errorText(a)), D((u) => ({ ...u, [n.id]: [] }));
      } finally {
        k((a) => a === n.id ? null : a);
      }
    }
  }
  async function R(n) {
    if (b.has(n.id)) {
      w((t) => {
        const a = new Set(t);
        return a.delete(n.id), a;
      });
      return;
    }
    w((t) => new Set(t).add(n.id)), await P(n);
  }
  function W(n) {
    const t = s === null ? null : e.remote.parse(s);
    return t !== null && t.device.toLowerCase() === n.toLowerCase();
  }
  function M(n) {
    const t = p.find((a) => a.id === n.id);
    i(
      (a) => a.some((u) => u.id === n.id) ? a.map((u) => u.id === n.id ? { ...u, name: n.name } : u) : [...a, { id: n.id, name: n.name, scope: null }]
    ), e.remote.setName(n.id, n.name), z(!1), l(t !== void 0 && t.scope !== null ? t.scope : e.remote.root(n.id));
  }
  function F(n, t) {
    i((a) => a.map((u) => u.id === n ? { ...u, scope: t } : u)), e.remote.changeScope(n, t), E(null);
  }
  function j(n) {
    i((t) => t.filter((a) => a.id !== n));
  }
  function $(n) {
    return [
      { type: "item", label: e.t("remote.open"), onSelect: () => l(e.remote.home(n.id)) },
      { type: "separator" },
      {
        type: "submenu",
        label: e.t("remote.scopeMenu"),
        items: [
          {
            type: "item",
            label: e.t("remote.allDisks"),
            checked: n.scope === null,
            onSelect: () => F(n.id, null)
          },
          {
            type: "item",
            label: e.t("remote.chooseFolder"),
            onSelect: () => E(n)
          }
        ]
      },
      { type: "separator" },
      {
        type: "item",
        label: e.t("remote.remove"),
        danger: !0,
        onSelect: () => j(n.id)
      }
    ];
  }
  return /* @__PURE__ */ o("div", { children: [
    /* @__PURE__ */ o("div", { className: "fw-section-heading group flex items-center", children: [
      /* @__PURE__ */ o(
        "button",
        {
          type: "button",
          onClick: g,
          "aria-expanded": !x,
          className: "flex min-w-0 flex-1 items-center gap-1 text-left",
          children: [
            /* @__PURE__ */ r(
              e.icons.ChevronDown,
              {
                size: 12,
                strokeWidth: 2.5,
                className: "fw-t-reveal shrink-0 opacity-0 group-hover:opacity-100" + (x ? " -rotate-90" : "")
              }
            ),
            /* @__PURE__ */ r("span", { className: "truncate", children: e.t("sidebar.remoteConnections") })
          ]
        }
      ),
      /* @__PURE__ */ r(
        "button",
        {
          type: "button",
          "data-tooltip": e.t("remote.add"),
          "aria-label": e.t("remote.add"),
          onClick: () => z(!0),
          className: "fw-sidebar-icon flex h-4 w-4 shrink-0 items-center justify-center rounded text-secondary hover:text-primary",
          children: /* @__PURE__ */ r(e.icons.Plus, { size: 13, strokeWidth: 2 })
        }
      )
    ] }),
    !x && /* @__PURE__ */ o("nav", { className: "flex flex-col pb-0.5", children: [
      p.length === 0 && /* @__PURE__ */ o(
        "button",
        {
          type: "button",
          onClick: () => z(!0),
          className: "mx-2 flex flex-col gap-0.5 rounded-[6px] px-2 py-1.5 text-left text-[12px] text-secondary hover:bg-hover",
          children: [
            /* @__PURE__ */ r("span", { children: e.t("remote.empty") }),
            /* @__PURE__ */ r("span", { className: "text-[11px] text-accent", children: e.t("remote.add") })
          ]
        }
      ),
      p.map((n) => {
        const t = b.has(n.id), a = W(n.id), u = S[n.id] === void 0 ? [] : S[n.id];
        return /* @__PURE__ */ o("div", { children: [
          /* @__PURE__ */ o(
            "div",
            {
              className: V + " " + Z(a, c),
              onContextMenu: (y) => {
                y.preventDefault(), y.stopPropagation(), v({ connection: n, x: y.clientX, y: y.clientY });
              },
              children: [
                /* @__PURE__ */ r(
                  "button",
                  {
                    type: "button",
                    "data-tooltip": t ? e.t("remote.collapse") : e.t("remote.expand"),
                    "aria-label": t ? e.t("remote.collapse") : e.t("remote.expand"),
                    "aria-expanded": t,
                    onClick: () => {
                      R(n);
                    },
                    className: "flex h-4 w-4 shrink-0 items-center justify-center text-secondary hover:text-primary",
                    children: /* @__PURE__ */ r(
                      e.icons.ChevronRight,
                      {
                        size: 13,
                        strokeWidth: 2,
                        className: t ? "rotate-90" : ""
                      }
                    )
                  }
                ),
                /* @__PURE__ */ o(
                  "button",
                  {
                    type: "button",
                    "data-tooltip": n.scope === null ? e.t("remote.allDisks") : n.scope,
                    onClick: () => l(e.remote.home(n.id)),
                    className: "flex min-w-0 flex-1 items-center gap-2 text-left",
                    children: [
                      /* @__PURE__ */ r(
                        e.icons.Monitor,
                        {
                          size: 16,
                          strokeWidth: 1.75,
                          className: "fw-sidebar-icon shrink-0",
                          color: a ? "var(--accent)" : "var(--text-secondary)"
                        }
                      ),
                      /* @__PURE__ */ r("span", { className: "truncate", children: n.name })
                    ]
                  }
                )
              ]
            }
          ),
          t && I === n.id && /* @__PURE__ */ r("p", { className: "mx-2 pl-[42px] text-[11px] text-secondary", children: e.t("remote.loading") }),
          t && u.map((y) => /* @__PURE__ */ r(
            re,
            {
              entry: y,
              active: s !== null && e.remote.samePath(y.path, s),
              windowFocused: c,
              onNavigate: l
            },
            y.path
          )),
          t && d !== null && /* @__PURE__ */ o("p", { className: "mx-2 pl-[42px] text-[11px]", style: { color: "var(--danger)" }, children: [
            e.t("remote.error"),
            " ",
            d
          ] })
        ] }, n.id);
      })
    ] }),
    h !== null && /* @__PURE__ */ r(e.ContextMenu, { x: h.x, y: h.y, items: $(h.connection), onClose: () => v(null) }),
    L && /* @__PURE__ */ r(ae, { onClose: () => z(!1), onConnect: M }),
    C !== null && /* @__PURE__ */ r(
      le,
      {
        connection: C,
        onClose: () => E(null),
        onSave: (n) => F(C.id, n)
      }
    )
  ] });
}
function je(s) {
  s.ui.registerSidebarSection({ id: "remote", order: 10, component: se });
}
export {
  je as activate
};
