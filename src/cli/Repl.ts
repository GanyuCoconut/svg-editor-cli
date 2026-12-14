import * as readline from "readline";
import { createApp } from "../host/createApp";

function parseArgs(argv: string[]): { configPath?: string } {
  const idx = argv.indexOf("--config");
  if (idx >= 0 && argv[idx + 1]) {
    return { configPath: argv[idx + 1] };
  }
  return {};
}

function main(): void {
  const { configPath } = parseArgs(process.argv.slice(2));
  const { commands } = createApp({ configPath });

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

main();
