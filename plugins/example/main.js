// Starfold 示例插件
//
// 这是一个不需要构建工具的插件：改完本文件，在「插件」对话框里点
// 「重新加载」就能看到效果。完整说明见插件目录里的 PLUGINS.md。
//
// 插件就是一个 ES 模块，导出 activate(host)。host 提供的接口见文档；
// 这个例子只用到 host.h（React.createElement）、host.icons、host.ui、
// host.react 和 host.Dialog。

export function activate(host) {
  const React = host.react;
  const h = host.h;
  const { Puzzle } = host.icons;

  function ExampleSection({ currentPath }) {
    const [open, setOpen] = React.useState(false);

    // 对话框打开期间告诉宿主：现在有弹窗，先别触发文件快捷键。
    React.useEffect(() => {
      if (!open) return undefined;
      host.ui.pushModal();
      return () => host.ui.popModal();
    }, [open]);

    const heading = h(
      "div",
      { className: "fw-section-heading" },
      "示例插件",
    );

    const row = h(
      "button",
      {
        type: "button",
        className: "fw-sidebar-row",
        style: {
          margin: "0 8px",
          padding: "0 8px",
          width: "calc(100% - 1rem)",
          height: 28,
          display: "flex",
          alignItems: "center",
          gap: 8,
          textAlign: "left",
          fontSize: 13,
        },
        onClick: () => setOpen(true),
      },
      h(Puzzle, { size: 14, strokeWidth: 1.75, style: { opacity: 0.75, flexShrink: 0 } }),
      h(
        "span",
        { style: { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
        "打开示例对话框",
      ),
    );

    const dialog = open
      ? h(
          host.Dialog,
          {
            label: "示例插件",
            width: 460,
            onClose: () => setOpen(false),
            actions: [{ label: "关闭", kind: "primary", onClick: () => setOpen(false) }],
          },
          h("h2", { style: { fontSize: 14, fontWeight: 600 } }, "示例插件"),
          h(
            "p",
            { style: { marginTop: 6, fontSize: 12, lineHeight: 1.6, opacity: 0.72 } },
            "这个窗口是插件用自己的 React 组件画的。修改 plugins/example-hello/main.js，然后在「插件」里点「重新加载」即可生效。",
          ),
          h(
            "dl",
            {
              style: {
                marginTop: 14,
                display: "grid",
                gridTemplateColumns: "96px 1fr",
                rowGap: 6,
                fontSize: 12,
              },
            },
            h("dt", { style: { opacity: 0.6 } }, "插件 API"),
            h("dd", { style: { margin: 0 } }, "v" + host.api),
            h("dt", { style: { opacity: 0.6 } }, "当前路径"),
            h(
              "dd",
              { style: { margin: 0, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } },
              currentPath || "—",
            ),
          ),
        )
      : null;

    return h(React.Fragment, null, heading, row, dialog);
  }

  host.ui.registerSidebarSection({
    id: "example-hello",
    order: 40,
    component: ExampleSection,
  });
}
