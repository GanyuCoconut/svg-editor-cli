import * as readline from "readline";
import { AppOptions, createApp } from "../host/createApp";

async function parseArgs(argv: string[]): Promise<AppOptions> {
  const idx = argv.indexOf("--config");
  if (idx >= 0) {
    if (!argv[idx + 1]) console.error("error: invalid plugin config");
    return { configPath: argv[idx + 1] };
  }
  const code = argv.indexOf("--code");
  if (code >= 0) {
    const { profiles } = await import("../host/assembleCodePlugins");
    const name = argv[code + 1] ?? "default";
    if (Object.prototype.hasOwnProperty.call(profiles, name)) {
      return { codePlugins: await profiles[name]() };
    }
    console.error(`error: unknown code profile: ${name}`);
  }
  return {};
}

async function main(): Promise<void> {
  const { commands } = createApp(await parseArgs(process.argv.slice(2)));

  console.log("svg-editor 0.1 — type 'help' for commands");
  console.log("");

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: "svg> ",
  });

  rl.prompt();
  rl.on("line", (line) => {
    try {
      const out = commands.dispatch(line);
      if (out) console.log(out);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.startsWith("error:")) {
        console.log(msg);
      } else {
        console.log(`error: ${msg}`);
      }
    }
    rl.prompt();
  });

  rl.on("close", () => {
    process.exit(0);
  });
}

void main();
