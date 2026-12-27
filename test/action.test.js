"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const {
  DEFAULT_BINARY_VERSION,
  assertCliResult,
  main,
  runAction,
} = require("../src/action");

class FakeWorkflow {
  constructor(inputs = {}) {
    this.inputs = inputs;
    this.annotations = [];
    this.outputs = new Map();
    this.summaries = [];
    this.failures = [];
    this.paths = [];
  }

  input(name, defaultValue = "") {
    return this.inputs[name] ?? defaultValue;
  }

  booleanInput(name, defaultValue = false) {
    const value = this.input(name, String(defaultValue));
    if (value !== "true" && value !== "false") {
      throw new Error(`${name} must be true or false`);
    }
    return value === "true";
  }

  annotation(level, message, properties) {
    this.annotations.push({ level, message, properties });
  }

  setOutput(name, value) {
    this.outputs.set(name, value);
  }

  addPath(value) {
    this.paths.push(value);
  }

  summary(value) {
    this.summaries.push(value);
  }

  info() {}

  fail(message, annotate = true) {
    this.failures.push({ annotate, message });
  }
}

const environment = { GITHUB_WORKSPACE: path.resolve(__dirname, "fixtures/valid") };
const executable = path.join(os.tmpdir(), "treetop-bundle-test-binary");

test("keeps the runtime and action metadata on the same default CLI release", async () => {
  const workflow = new FakeWorkflow();
  let requestedVersion;
  await runAction({
    environment,
    workflow,
    async resolveExecutable(options) {
      requestedVersion = options.version;
      return { executable, version: options.version };
    },
    async runCli() {
      return { code: 0, stderr: "", stdout: '{"valid":true,"diagnostics":[]}\n' };
    },
  });

  const metadata = fs.readFileSync(path.resolve(__dirname, "../action.yml"), "utf8");
  const binaryVersionInput = metadata.match(/^  binary-version:\n(?: {4}.+\n)+/mu)?.[0];
  assert.equal(requestedVersion, DEFAULT_BINARY_VERSION);
  assert.ok(binaryVersionInput, "action.yml must declare the binary-version input");
  assert.match(binaryVersionInput, new RegExp(`default: ${DEFAULT_BINARY_VERSION}\\n`, "u"));
  assert.equal(workflow.outputs.get("binary-version"), DEFAULT_BINARY_VERSION);
});

test("publishes valid check outputs and a successful summary", async () => {
  const workflow = new FakeWorkflow();
  const result = await runAction({
    environment,
    workflow,
    async resolveExecutable() {
      return { executable, version: "1.2.3" };
    },
    async runCli() {
      return { code: 0, stderr: "", stdout: '{"valid":true,"diagnostics":[]}\n' };
    },
  });
  assert.equal(result.valid, true);
  assert.equal(workflow.outputs.get("valid"), "true");
  assert.equal(workflow.outputs.get("diagnostics-json"), "[]");
  assert.equal(workflow.outputs.get("binary-version"), "1.2.3");
  assert.match(workflow.summaries[0], /bundle valid/u);
  assert.deepEqual(workflow.failures, []);
});

test("annotates diagnostics and fails invalid content without losing outputs", async () => {
  const workflow = new FakeWorkflow();
  const result = await runAction({
    environment,
    workflow,
    async resolveExecutable() {
      return { executable, version: "custom" };
    },
    async runCli() {
      return {
        code: 1,
        stderr: "validation failed\n",
        stdout: JSON.stringify({
          diagnostics: [
            {
              code: "policy.syntax",
              message: "unexpected token",
              module: "dns",
              path: "policy.cedar",
              severity: "error",
            },
          ],
          valid: false,
        }),
      };
    },
  });
  assert.equal(result.valid, false);
  assert.equal(workflow.outputs.get("valid"), "false");
  assert.equal(workflow.annotations[0].level, "error");
  assert.equal(workflow.annotations[0].properties.file, "policy.cedar");
  assert.equal(workflow.failures.length, 1);
  assert.equal(workflow.failures[0].annotate, false);
});

test("reports bundle build outputs", async () => {
  const workflow = new FakeWorkflow({ "build-output": "dist/bundle.tar.gz" });
  await runAction({
    environment,
    workflow,
    async resolveExecutable() {
      return { executable, version: "custom" };
    },
    async runCli() {
      return {
        code: 0,
        stderr: "",
        stdout:
          '{"archive_sha256":"abc123","built":true,"output":"dist/bundle.tar.gz"}\n',
      };
    },
  });
  assert.equal(
    workflow.outputs.get("archive-path"),
    path.join(environment.GITHUB_WORKSPACE, "dist/bundle.tar.gz"),
  );
  assert.equal(workflow.outputs.get("archive-sha256"), "abc123");
});

test("contradictory diagnostics cannot publish a successful archive", async () => {
  for (const [severity, deny, valid] of [
    ["warning", false, true],
    ["warning", true, false],
    ["error", false, false],
  ]) {
    const workflow = new FakeWorkflow({
      "deny-warnings": String(deny),
      "build-output": "dist/bundle.tar.gz",
    });
    const diagnostics = [{ severity, message: "review this input" }];
    const result = await runAction({
      environment,
      workflow,
      async resolveExecutable() {
        return { executable, version: "custom" };
      },
      async runCli() {
        return { code: 0, stderr: "", stdout: JSON.stringify({ built: true, diagnostics }) };
      },
    });
    assert.equal(result.valid, valid);
    assert.equal(workflow.outputs.get("valid"), String(valid));
    assert.equal(workflow.outputs.has("archive-path"), valid);
    assert.equal(workflow.outputs.has("archive-sha256"), valid);
    assert.equal(workflow.outputs.get("diagnostics-json"), JSON.stringify(diagnostics));
    assert.equal(workflow.failures.length, valid ? 0 : 1);
  }
});

test("turns operational CLI errors into one action failure", async () => {
  const workflow = new FakeWorkflow();
  const result = await main({
    environment,
    workflow,
    async resolveExecutable() {
      return { executable, version: "custom" };
    },
    async runCli() {
      return { code: 2, stderr: "filesystem error: missing", stdout: "" };
    },
  });
  assert.equal(result, undefined);
  assert.deepEqual(workflow.failures, [
    { annotate: true, message: "treetop-bundle could not run: filesystem error: missing" },
  ]);
});

test("turns malformed CLI output into an action failure", async () => {
  const workflow = new FakeWorkflow();
  await main({
    environment,
    workflow,
    async resolveExecutable() {
      return { executable, version: "custom" };
    },
    async runCli() {
      return { code: 0, stderr: "", stdout: "not JSON" };
    },
  });
  assert.match(workflow.failures[0].message, /did not emit structured JSON/u);
});

test("rejects incomplete structured CLI results", () => {
  assert.throws(() => assertCliResult({}, false, 0), /boolean valid field/u);
  assert.throws(() => assertCliResult({}, true, 0), /confirm.*archive was built/u);
  assert.throws(() => assertCliResult({ valid: true }, false, 1), /valid=false/u);
});

test("keeps download credentials out of subprocess environments", async () => {
  const parent = { ...environment, "INPUT_GITHUB-TOKEN": "sample", GITHUB_TOKEN: "sample", GH_TOKEN: "sample" };
  await runAction({
    environment: parent,
    workflow: new FakeWorkflow({ "github-token": "sample" }),
    async resolveExecutable(options) {
      assert.equal(options.token, "sample");
      assert.deepEqual(options.environment, environment);
      return { executable, version: options.version };
    },
    async runCli(_binary, _args, _cwd, env) {
      assert.deepEqual(env, environment);
      return { code: 0, stderr: "", stdout: '{"valid":true,"diagnostics":[]}\n' };
    },
  });
  assert.equal(parent.GITHUB_TOKEN, "sample");
});
