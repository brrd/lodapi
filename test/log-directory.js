// Run with `npm run build && node test/log-directory.js`.
const assert = require("assert");
const { execFileSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

// A child process isolates the working directory and lets file writes finish.
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "lodapi-"));
function run(script) {
  execFileSync(process.execPath, ["-e", script, require.resolve("..")], {
    cwd,
    env: { ...process.env, NODE_ENV: "production" }
  });
}

try {
  run(`
    const assert = require("assert");
    const LodelSession = require(process.argv[1]);
    const first = new LodelSession("https://example.org", { logDirectory: "logs/first" });
    const second = new LodelSession("https://example.org", { logDirectory: "logs/second" });
    const sameDirectory = require("path").resolve("logs/first");
    const third = new LodelSession("https://example.org", { logDirectory: sameDirectory });
    assert.strictEqual(third.logger, first.logger);
    first.isLodelAdmin = false;
    assert.rejects(first.lodelAdminRequired(), /Lodeladmin access/).catch(error => {
      console.error(error);
      process.exitCode = 1;
    });
    second.logger.info("Second session");
  `);

  const read = name => fs.readFileSync(path.join(cwd, name), "utf8");
  assert.deepStrictEqual(fs.readdirSync(cwd), ["logs"]);
  assert(read("logs/first/lodapi-error.log").includes("Lodeladmin access"));
  assert(!read("logs/first/lodapi-error.log").includes("New LodelSession"));
  assert(read("logs/first/lodapi-combined.log").includes("New LodelSession"));
  assert(!read("logs/first/lodapi-combined.log").includes("Second session"));
  assert(read("logs/second/lodapi-combined.log").includes("Second session"));
  assert.strictEqual(read("logs/second/lodapi-error.log"), "");

  run(`
    const LodelSession = require(process.argv[1]);
    new LodelSession("https://example.org");
  `);
  assert(read("lodapi-combined.log").includes("New LodelSession"));
  assert.strictEqual(read("lodapi-error.log"), "");
} finally {
  fs.rmSync(cwd, { recursive: true, force: true });
}
