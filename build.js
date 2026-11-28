const fs = require("node:fs");
const path = require("node:path");
const uglify = require("uglify-js");
const esbuild = require("esbuild");

const root = __dirname;
const source = path.join(root, "src");
const dist = path.join(root, "dist");
const vendors = [
  ["flvjs", "flv.js", "dist/flv.min.js"],
  ["GIF", "gif.js", "dist/gif.js"],
  ["THREE", "three"],
  ["XLSX", "xlsx", "dist/xlsx.mini.min.js"],
  ["DOMPurify", "dompurify", "dist/purify.min.js"],
];

function read(file) {
  return fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
}

function sourceFiles(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
    .flatMap(entry => {
      const file = path.join(folder, entry.name);
      return entry.isDirectory() ? sourceFiles(file) : [file];
    });
}

function packageFile(packageName, file) {
  return path.join(root, "node_modules", packageName, file);
}

function withoutSourceMap(code) {
  return code.replace(/^\/\/[#@]\s*sourceMappingURL=.*$/gm, "");
}

function vendorBundle() {
  return vendors.map(([name, packageName, file]) => {
    if (name === "THREE") {
      const code = 'export { PerspectiveCamera, Vector3, Scene, SphereGeometry, VideoTexture, LinearFilter, MeshBasicMaterial, Mesh, WebGLRenderer, MathUtils } from "three";';
      return esbuild.buildSync({
        stdin: { contents: code, resolveDir: root },
        bundle: true,
        format: "iife",
        globalName: name,
        minify: true,
        write: false,
      }).outputFiles[0].text;
    }
    const code = withoutSourceMap(read(packageFile(packageName, file)));
    // The browser bundles select their CommonJS export without adding page globals.
    // SheetJS also attempts to publish window.XLSX, so keep that assignment local.
    const localWindow = name === "XLSX" ? "const window = {};" : "";
    return `const ${name} = (() => {
  const module = { exports: {} };
  const exports = module.exports;
  const define = undefined;
  ${localWindow}
${code}
  return module.exports;
})();`;
  }).join("\n");
}

function vendorNotices() {
  return vendors.map(([, packageName]) => {
    const pkg = JSON.parse(read(packageFile(packageName, "package.json")));
    const license = packageName === "gif.js"
      ? read(packageFile(packageName, "README.md")).split("## License\n")[1].trim()
      : read(packageFile(packageName, "LICENSE")).trim();
    const notices = ["NOTICE", "LICENSE-MPL"].filter(file => fs.existsSync(packageFile(packageName, file)))
      .map(file => read(packageFile(packageName, file)).trim());
    return [`${pkg.name} ${pkg.version}`, license, ...notices].join("\n\n");
  }).join("\n\n");
}

function minify(body, options) {
  const result = uglify.minify(body, options);
  if (result.error) throw result.error;
  return result.code;
}

const template = read(path.join(source, "main.js"));
const metadata = template.match(/^\/\/ ==UserScript==\n[\s\S]+?^\/\/ ==\/UserScript==$/m)?.[0];
const version = metadata?.match(/^\/\/ @version\s+(\S+)$/m)?.[1];
if (!version || !template.includes("// 编译器标记 勿删")) {
  throw new Error("Userscript metadata or source marker missing");
}

const files = sourceFiles(source);
const css = files.filter(file => file.endsWith(".css")).map(read).join("\n");
const modules = files.filter(file => file.endsWith(".js") && file !== path.join(source, "main.js")).map(read);
const worker = withoutSourceMap(read(packageFile("gif.js", "dist/gif.worker.js")));
const body = template.replace(metadata, "")
  .replace('/*编译器标记 勿删*/ ""', () => JSON.stringify(`body{position:relative;}\n${css}`))
  .replace("// 编译器标记 勿删", () => [
    `const curVersion = ${JSON.stringify(version)};`,
    `const gifWorkerSource = ${JSON.stringify(worker)};`,
    ...modules,
  ].join("\n"));
const readable = minify(body, {
  compress: { toplevel: true, unused: true, side_effects: false, passes: 2 },
  mangle: false,
  output: { beautify: true },
});
const compact = minify(readable, { toplevel: true });
const notes = vendorNotices();
const vendorsJs = vendorBundle();

fs.mkdirSync(dist, { recursive: true });
const license = `/*!\n${notes.replaceAll("*/", "* /")}\n*/`;
const output = (script) => `${metadata}\n"use strict";\n${license}\n(() => {\n${vendorsJs}\n${script}\n})();\n`;
fs.writeFileSync(path.join(dist, "fkdouyu.js"), output(readable));
fs.writeFileSync(path.join(dist, "fkdouyu.user.js"), output(compact));
