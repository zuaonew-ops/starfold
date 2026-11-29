#!/usr/bin/env node
/**
 * 从 src/i18n/<kód>.ts 生成一个「语言插件」：
 *   dist-lang/lang-<kód>.js          单文件插件（插件对话框里「添加插件…」直接装）
 *   dist-lang/lang-<kód>/main.js     同样内容（语言插件仓库的源码）
 *   dist-lang/lang-<kód>/plugin.json 清单（同上）
 *
 * 用法：node scripts/lang-pack.mjs cs
 *
 * 语言插件只做一件事：activate(host) 里调 host.i18n.registerLocale(...)。
 * 核心的英语和简体中文不走插件；一个插件只注册一种语言。
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const I18N = join(ROOT, "src", "i18n");
const OUT = join(ROOT, "dist-lang");

/** 插件里显示的语言名（原生写法），也是插件清单的 name。 */
const NAMES = {
  cs: "Čeština",
  en: "English",
  "zh-CN": "简体中文",
};

const CORE = new Set(["en", "zh-CN"]);

function readDictionary(file) {
  const text = readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const entries = new Map();

  function unwrap(expression) {
    while (
      ts.isAsExpression(expression) ||
      ts.isSatisfiesExpression(expression) ||
      ts.isParenthesizedExpression(expression)
    ) {
      expression = expression.expression;
    }
    return expression;
  }

  function name(node) {
    return ts.isIdentifier(node) || ts.isStringLiteral(node) ? node.text : node.getText(source);
  }

  function value(expression) {
    expression = unwrap(expression);
    if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
      return expression.text;
    }
    if (ts.isObjectLiteralExpression(expression)) {
      const forms = {};
      for (const property of expression.properties) {
        if (ts.isPropertyAssignment(property)) forms[name(property.name)] = value(property.initializer);
      }
      return forms;
    }
    throw new Error(`${file}: nerozumím hodnotě ${expression.getText(source).slice(0, 60)}`);
  }

  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      const object = declaration.initializer && unwrap(declaration.initializer);
      if (!object || !ts.isObjectLiteralExpression(object)) continue;
      for (const property of object.properties) {
        if (!ts.isPropertyAssignment(property)) {
          throw new Error(`${file}: nečekaný zápis ${property.getText(source).slice(0, 40)}`);
        }
        entries.set(name(property.name), value(property.initializer));
      }
    }
  }

  if (entries.size === 0) throw new Error(`${file}: slovník nenalezen`);
  return entries;
}

function main() {
  const code = process.argv[2] ?? "cs";
  if (!/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(code)) {
    throw new Error(`neplatný kód jazyka: ${code}`);
  }
  if (CORE.has(code)) {
    throw new Error(`${code} je součástí jádra, plugin se negeneruje`);
  }

  const dict = readDictionary(join(I18N, `${code}.ts`));
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  const id = `lang-${code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const human = NAMES[code] ?? code;
  const manifest = {
    id,
    name: human,
    version: pkg.version,
    description: `${human} — jazyk uživatelského rozhraní aplikace Starfold.`,
    author: "Starfold",
    api: 1,
  };

  const messages = {};
  for (const [key, value] of dict) messages[key] = value;

  const body = [
    `// dirwise-plugin: ${JSON.stringify(manifest)}`,
    "// Vygenerováno scripts/lang-pack.mjs — neupravuj ručně, uprav src/i18n/" + code + ".ts.",
    "",
    "export function activate(host) {",
    "  host.i18n.registerLocale({",
    `    code: ${JSON.stringify(code)},`,
    `    name: ${JSON.stringify(human)},`,
    `    messages: ${JSON.stringify(messages, null, 2).replace(/\n/g, "\n    ")},`,
    "  });",
    "}",
    "",
  ].join("\n");

  const folder = join(OUT, id);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(OUT, `${id}.js`), body);
  writeFileSync(join(folder, "main.js"), body);
  writeFileSync(join(folder, "plugin.json"), JSON.stringify(manifest, null, 2) + "\n");
  console.log(`lang:pack — ${id} (${human}), ${dict.size} klíčů → dist-lang/${id}.js`);
}

main();
