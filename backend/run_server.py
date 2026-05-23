#!/usr/bin/env python
import subprocess
import time
import sys

print("Starting server...")
sys.stdout.flush()

# Start server and log output
with open("server_output.log", "w") as f:
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"],
        stdout=f,
        stderr=subprocess.STDOUT,
        text=True
    )
    
    # Keep the process running
    try:
        proc.wait()
    except KeyboardInterrupt:
        proc.terminate()
        proc.wait()
