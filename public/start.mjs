import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname } from "node:path";

const host = "127.0.0.1";
const args = process.argv.slice(2);
const openBrowser = args.includes("--open");
const watchLauncher = args.includes("--watch-launcher");
const port = Number(args.find(arg => !arg.startsWith("--")) ?? 8000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error("Usage: node start.mjs [port 1–65535] [--open]");
  process.exit(1);
}

const types = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8"
};
const index = new URL("./index.html", import.meta.url);
const files = new Map([["/", index], ["/index.html", index]]);
function registerAssets(directory) {
  const base = new URL(directory + "/", import.meta.url);
  for (const entry of readdirSync(base, { withFileTypes: true })) {
    const name = encodeURIComponent(entry.name);
    const route = directory + "/" + name;
    if (entry.isDirectory()) {
      registerAssets(route);
    } else if (entry.isFile() && Object.hasOwn(types, extname(entry.name))) {
      files.set("/" + decodeURIComponent(route), new URL(name, base));
    }
  }
}

registerAssets("assets");

const server = createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  let pathname;
  try {
    pathname = decodeURIComponent(request.url.split("?", 1)[0]);
  } catch {
    response.writeHead(400).end();
    return;
  }
  const file = files.get(pathname);
  if (!file) {
    response.writeHead(404).end();
    return;
  }
  let content;
  try {
    content = readFileSync(file);
  } catch {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, {
    "Content-Type": types[extname(file.pathname)],
    "Content-Length": content.length,
    "Cache-Control": "no-cache"
  });
  response.end(request.method === "HEAD" ? undefined : content);
});

server.on("error", error => {
  if (openBrowser && error.code === "EADDRINUSE") {
    server.listen(0, host);
    return;
  }
  console.error(error.code === "EADDRINUSE"
    ? `Port ${port} is already in use. Try: node start.mjs 8080`
    : error.message);
  process.exitCode = 1;
});
server.once("listening", () => {
  const url = `http://${host}:${server.address().port}/`;
  console.log(`PaperPilot · ${url}`);
  if (!openBrowser || process.platform !== "win32") return;
  console.log("Close this window or press Ctrl+C to stop PaperPilot.");
  const browser = spawn("powershell.exe", [
    "-NoProfile", "-NonInteractive", "-Command", `Start-Process '${url}'`
  ], { windowsHide: true, stdio: "ignore" });
  const showUrl = () => console.error(`Open this address in your browser: ${url}`);
  browser.on("error", showUrl);
  browser.on("exit", code => { if (code) showUrl(); });
});
server.listen(port, host);


function stop() {
  server.close();
  server.closeAllConnections();
}
process.once("SIGINT", stop);
process.once("SIGTERM", stop);

if (watchLauncher) {
  const launcher = process.ppid;
  const timer = setInterval(() => {
    try {
      process.kill(launcher, 0);
    } catch (error) {
      if (error.code === "ESRCH") {
        clearInterval(timer);
        stop();
      }
    }
  }, 500);
  timer.unref();
}


