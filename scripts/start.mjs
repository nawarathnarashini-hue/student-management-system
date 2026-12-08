import { spawn } from "node:child_process";

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", shell: true });
    child.on("exit", (code) => code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`)));
  });
}

await run("npx", ["prisma", "migrate", "deploy"]);
await run("node", ["prisma/seed.mjs"]);
await run("npm", ["run", "start"]);
