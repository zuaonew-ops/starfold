# Starfold 插件开发

插件是 Starfold 的功能扩展：应用启动时把一个 `.js` 文件当成 ES 模块加载，调用它导出的 `activate(host)`，并把 `host` 这套接口交给插件。远程连接就是一个内置插件。

一个插件最少只有两个文件：

```
plugins/<id>/
  plugin.json   清单：ID、名称、版本
  main.js       代码：export function activate(host) { ... }
```

## 五分钟上手（不需要构建工具）

1. 打开 **更多 → 插件 → 打开插件目录**（一般是 `%APPDATA%\com.krystof2ops.finderwin\plugins`）。
2. 新建文件夹 `hello`，在里面放两个文件。
3. 回到插件对话框，点 **重新加载**，列表里出现 Hello，点 **启用**。
4. 侧栏出现「Hello」分组，点它打开一个对话框。

`hello/plugin.json`：

```json
{
  "id": "hello",
  "name": "Hello",
  "version": "1.0.0",
  "description": "最小的 Starfold 插件。",
  "author": "你的名字",
  "api": 1
}
```

`hello/main.js`：

```js
export function activate(host) {
  const h = host.h;

  function HelloSection({ currentPath }) {
    const [open, setOpen] = host.react.useState(false);

    // 对话框打开时告诉宿主：现在有弹窗，别触发文件操作快捷键。
    host.react.useEffect(() => {
      if (!open) return undefined;
      host.ui.pushModal();
      return () => host.ui.popModal();
    }, [open]);

    const row = h(
      "button",
      {
        type: "button",
        className: "fw-sidebar-row",
        style: { margin: "0 8px", padding: "0 8px", height: 28, textAlign: "left" },
        onClick: () => setOpen(true),
      },
      "Hello",
    );

    const dialog = open
      ? h(
          host.Dialog,
          {
            label: "Hello",
            width: 420,
            onClose: () => setOpen(false),
            actions: [{ label: "关闭", onClick: () => setOpen(false) }],
          },
          h("h2", { style: { fontSize: 14, fontWeight: 600 } }, "你好，插件"),
          h("p", { style: { marginTop: 6, fontSize: 12, opacity: 0.7 } }, "当前路径：" + (currentPath || "—")),
        )
      : null;

    return h(host.react.Fragment, null, row, dialog);
  }

  host.ui.registerSidebarSection({ id: "hello", order: 30, component: HelloSection });
}
```

插件管理里还有一个 **创建示例插件** 按钮，会生成一份带注释的 `example-hello`，可以直接改它。

## 清单 plugin.json

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 同时是目录名。字母或数字开头，只能包含 `A-Z a-z 0-9 _ -`，最多 64 个字符。 |
| `name` | 否 | 显示名，留空时用 `id`。 |
| `version` | 否 | 显示用，建议语义化版本。 |
| `description` | 否 | 插件管理页显示的一行说明。 |
| `author` | 否 | 作者。 |
| `api` | 否 | 需要的宿主 API 版本，默认 1。比当前应用高时插件不会加载。 |

## 安装方式

- **文件夹**（开发时）：把目录放进插件目录，点 **重新加载**。应用会扫描所有带有效 `plugin.json` 的目录。
- **单文件 `.js`**（分发）：在文件第一行写清单，然后在插件管理里点 **添加插件…**：

  ```js
  // dirwise-plugin: {"id":"hello","name":"Hello","version":"1.0.0","api":1}
  export function activate(host) { /* ... */ }
  ```

  应用会把它复制成 `plugins/hello/main.js`，并自动生成 `plugin.json`。清单行留在文件里没有影响。

只有一个入口文件：**没有资源目录**。图片、字体请内联成 data URI；需要多个模块时先打包成一个文件。

## activate(host)

`main.js` 必须是 ES 模块，导出 `activate`，可以返回 Promise：

```js
export async function activate(host) {
  // 读设置、拉数据……
}
```

`host.api` 是当前 API 版本（现在是 1）。插件被重新加载时整个模块会重新求值，模块级变量、注册过的界面都会重建——需要持久化的设置放 `localStorage`（建议键名带插件 ID 前缀）。

## API 参考

### host.react、host.h、host.jsxRuntime

`host.react` 是应用自己的 React 19（含 `useState`、`useEffect`、`Fragment` 等全部导出），**不要另装一份 React**，否则 Hooks 会失效。`host.h` 就是 `React.createElement`，写纯 JS 时用它。`host.jsxRuntime` 是 `{ jsx, jsxs, Fragment }`，给预编译过的 JSX 用。

### host.icons

一组 lucide 图标组件，可直接渲染，例如 `h(host.icons.Folder, { size: 14 })`：

`Monitor`、`HardDrive`、`Folder`、`FolderOpen`、`ChevronDown`、`ChevronRight`、`Plus`、`ArrowUp`、`Server`、`Puzzle`、`RefreshCw`、`Trash2`、`Check`。

### host.t(key, params?)、host.errorText(err)、host.formatSize(bytes, isDir)

`host.t` 查的是**应用自己的**词典，插件不能往里加词条；插件自己的文案直接写字符串。`host.errorText` 把后端错误对象转成当前语言的句子。`host.formatSize` 按应用的规则格式化字节数（第二个参数传 `false`）。

### host.invoke(command, args?)

直接调用应用的 Tauri 命令，例如 `host.invoke("plugins_open_dir")`。命令表随应用变化，插件应自己 `try/catch`。

### host.Dialog、host.ContextMenu

应用自带的对话框和右键菜单组件。

`Dialog` 的 props：

| prop | 说明 |
| --- | --- |
| `label` | 无障碍名称（没有可见标题时必填）。 |
| `width` | 宽度，默认 360。 |
| `onClose` | 关闭回调（Esc、点背景、关闭按钮都会走它）。 |
| `actions` | 右下角按钮数组：`{ label, onClick, kind?: "primary" \| "danger" \| "secondary", disabled?, autoFocus? }`。 |
| `leftAction` | 左下角单个按钮，同上。 |
| `closeOnOverlay` | 点背景是否关闭，默认 true。 |
| `children` | 内容。 |

打开对话框期间请调用 `host.ui.pushModal()`，关闭时 `popModal()`（见上面的例子），这样宿主会暂停会干扰的快捷键。

### host.ui

| 方法 | 说明 |
| --- | --- |
| `registerSidebarSection({ id, order, component })` | 在侧栏注册一个分组。`order` 越小越靠上（内置远程连接是 10）。 |

### host.i18n

语言插件用这一个方法注册语言，界面会立刻出现在 **更多 → 语言** 里：

```js
// dirwise-plugin: {"id":"lang-cs","name":"Čeština","version":"1.0.0","api":1}
export function activate(host) {
  host.i18n.registerLocale({
    code: "cs",              // BCP 47 标签：2–3 个字母 + 可选子标签
    name: "Čeština",         // 菜单里显示的名字，用该语言自己的写法
    messages: {              // 扁平键，和 src/i18n/en.ts 的键一一对应
      "common.close": "Zavřít",
      "items.count": { one: "{count} položka", few: "{count} položky", other: "{count} položek" },
    },
  });
}
```

- **一个插件只注册一种语言**，语言插件也只有这一个作用。
- 英语（`en`）和简体中文（`zh-CN`）是核心语言，不能被插件覆盖，`registerLocale` 返回 `false`。
- 语法和 `en.ts` 一致：键是扁平的点号字符串；复数写成 `{ one, few, other }`（英语是 `{ one, other }`），参数用 `{name}`，数字由宿主按该语言的规则格式化。
- 缺的键回退到英语；插件被停用或删除后语言自动从菜单消失。
- 本仓库的捷克语插件由 `npm run lang:pack` 从 `src/i18n/cs.ts` 生成到 `dist-lang/lang-cs.js`，单独发布在 [starfold-lang-cs](https://github.com/zuaonew-ops/starfold-lang-cs)。

### 侧栏分组组件

`component` 会收到这些 props：

| prop | 说明 |
| --- | --- |
| `currentPath` | 当前打开的路径，可能是 `null`、本地路径或 `rw://...`。 |
| `windowFocused` | 窗口是否有焦点。 |
| `navigate(path)` | 打开一个路径。 |

### host.app

| 方法 | 说明 |
| --- | --- |
| `navigate(path)` | 主区域打开路径。 |
| `refresh()` | 重新读当前目录。 |
| `path()` | 当前路径，可能为 `null`。 |

### host.remote

远程路径的辅助函数。远程路径形如 `rw://<设备 ID>/<内部路径>`。

| 方法 | 说明 |
| --- | --- |
| `isRemote(path)` | 是否远程路径。 |
| `parse(path)` | 解析成 `{ device, inner, ... }` 或 `null`。 |
| `root(device)` | 设备根 `rw://device`。 |
| `home(device)` | 设备首页。 |
| `join(device, inner)` | 拼出远程路径。 |
| `list(path, showHidden?, ignoreScope?)` | 列目录，返回 `FileEntry[]`。`ignoreScope` 为 true 时不受“允许访问的文件夹”限制（给范围选择器用）。 |
| `parentPath(path)` | 上级路径。 |
| `samePath(a, b)` | 路径比较。 |
| `setName(device, name)` | 给连接起显示名。 |
| `applyScope(device, scopeOrNull)` | 设置允许访问的范围。 |
| `changeScope(device, scopeOrNull)` | 设置范围并在需要时把主区域切回根目录。 |

`FileEntry` 字段：`name`、`path`、`is_dir`、`size`、`modified`（Unix 秒）、`created`、`extension`、`hidden`、`is_symlink`，远程磁盘还有 `total_bytes`、`free_bytes`。

## 样式

- 优先内联样式，或注入自己的 `<style>`（插件可以 `document.head.appendChild`）。
- 应用提供 CSS 变量：`--bg-window`、`--border`、`--accent`、`--text-primary`、`--text-secondary`、`--danger`。
- 可以复用 `.fw-sidebar-row` 这类应用已有的类。
- **Tailwind 限制**：应用在构建时只扫描自身源码，插件里写的 Tailwind 类不会生成 CSS。只有应用中已存在的类名才有效，其余请用内联样式。

## 用 JSX 打包（可选）

纯 JS 已经能写完整插件；想要 JSX/TSX 时，自己用 Vite 打包成一个 ES 模块。关键只有两点：把 `react` 和 `react/jsx-runtime` 指向读取 `window.__dirwiseHost` 的垫片，并输出单文件。

垫片 `shim/react.js`：

```js
const host = window.__dirwiseHost;
export const {
  useState, useEffect, useMemo, useCallback, useRef, useReducer,
  createContext, useContext, useLayoutEffect, useId, useTransition,
  startTransition, memo, forwardRef, lazy, Suspense, StrictMode,
  createElement, Fragment, Children, cloneElement, isValidElement,
} = host.react;
export default host.react;
```

垫片 `shim/jsx-runtime.js`：

```js
const { jsxRuntime } = window.__dirwiseHost;
export const { jsx, jsxs, Fragment } = jsxRuntime;
export const jsxDEV = jsx;
```

`vite.config.mjs` 摘要：

```js
import { fileURLToPath } from "node:url";

// Windows 上不能直接取 new URL(...).pathname（会得到 /C:/...），必须用 fileURLToPath。
const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default {
  build: {
    lib: { entry: "main.jsx", formats: ["es"], fileName: () => "main.js" },
    minify: "esbuild",
    target: "esnext",
    outDir: "dist",
  },
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      react: here("./shim/react.js"),
      "react/jsx-runtime": here("./shim/jsx-runtime.js"),
    },
  },
};
```

打包出来的 `dist/main.js` 首行加上 `// dirwise-plugin: {...}`，就是一个可安装的单文件插件。

前缀 `dirwise-plugin` 是历史名称，为兼容已有插件而保留；新插件继续使用这个前缀。

## 调试

- 插件管理页的列表会显示加载失败的插件和浏览器给出的错误文本（例如 `plugin has no activate()`、语法错误）。
- 改完文件点 **重新加载** 即可生效，不必重启应用。
- 在 `activate` 里用 `try/catch` 包住初始化逻辑，把错误 `console.error` 出来，比整个插件消失好排查。
- 发布版没有开发者工具；先用最小插件跑通，再逐步加功能。

## 安全模型

插件代码和应用页面运行在同一个 WebView 里，能调用 `host.invoke` 暴露的应用命令，也能读写页面的 `localStorage`。CSP 禁止插件直接访问外部网络（`connect-src 'self'`），但这不等于沙箱——**只安装你信任的插件**。插件不能常驻后台，关闭插件或重载后它的界面会被清空。

## 兼容与边界

- `api` 字段用于将来不兼容的改动：应用会拒绝加载 `api` 高于自身支持的插件。
- 目前插件能加的是**侧栏分组**，以及分组里的对话框/右键菜单；工具栏按钮、文件类型处理器、自定义命令还没有开放。
