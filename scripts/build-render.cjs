const fs = require("node:fs");
const path = require("node:path");
const { execSync } = require("node:child_process");

const root = process.cwd();
console.log("=== RENDER STANDALONE SERVER BUILD ===");
console.log("cwd:", root);
console.log("node:", process.version);

execSync("npx tsc -p tsconfig.server.json", { stdio: "inherit" });

const distDir = path.join(root, "dist");
const entryPath = path.join(distDir, "server", "index.js");
const dbServicesPath = path.join(distDir, "src", "server", "db-services.js");

if (!fs.existsSync(entryPath)) {
  console.error("ERROR: Expected Render entrypoint missing:", entryPath);
  process.exit(1);
}

// Mark dist/ as CommonJS so Node.js 24 loads compiled .js files cleanly
fs.writeFileSync(
  path.join(distDir, "package.json"),
  JSON.stringify({ type: "commonjs" }, null, 2) + "\n",
);

// Stub unused @tanstack/react-start createServerFn wrappers in the standalone Node build
if (fs.existsSync(dbServicesPath)) {
  let code = fs.readFileSync(dbServicesPath, "utf8");
  const stub = `const react_start_1 = { createServerFn: () => { const b = { validator: () => b, inputValidator: () => b, middleware: () => b, handler: (fn) => fn }; return b; } };`;
  code = code.replace(/const react_start_1 = require\("@tanstack\/react-start"\);/, stub);
  fs.writeFileSync(dbServicesPath, code, "utf8");
}

const stat = fs.statSync(entryPath);
console.log("Top-level build dirs:", fs.readdirSync(root).filter((f) => ["dist", ".output", ".vercel"].includes(f)));
console.log("Verified Render entrypoint:", entryPath, `(${stat.size} bytes)`);
console.log("Start command: node dist/server/index.js");
