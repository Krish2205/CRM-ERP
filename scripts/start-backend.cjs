const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const backendDir = path.resolve(__dirname, '..', 'backend');
const venvPython = process.platform === 'win32'
  ? path.join(backendDir, 'venv', 'Scripts', 'python.exe')
  : path.join(backendDir, 'venv', 'bin', 'python');
const python = fs.existsSync(venvPython)
  ? venvPython
  : process.platform === 'win32' ? 'python' : 'python3';

const backend = spawn(python, [
  '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8000',
], { cwd: backendDir, stdio: 'inherit' });

backend.on('error', (error) => {
  console.error('Could not start the backend. Check the Python installation and backend dependencies.', error.message);
  process.exitCode = 1;
});
backend.on('exit', (code, signal) => {
  if (signal) process.exitCode = 1;
  else process.exitCode = code ?? 1;
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => backend.kill());
}
