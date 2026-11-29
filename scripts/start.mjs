// `npm start`: serves the app with Vite on HOST:PORT (default 127.0.0.1:5173).
// The API URL is taken from API_BASE_URL / VITE_API_BASE_URL (default http://127.0.0.1:8000).
import { spawn } from "node:child_process";

const host = process.env.HOST || "127.0.0.1";
const port = process.env.PORT || "5173";
console.log(`[start] UI on http://${host}:${port}  ->  API ${process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || "http://127.0.0.1:8000"}`);
const child = spawn("npx", ["vite", "--host", host, "--port", port, "--strictPort"], { stdio: "inherit", shell: true });
const stop = () => child.kill("SIGTERM");
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", (code) => process.exit(code ?? 0));
