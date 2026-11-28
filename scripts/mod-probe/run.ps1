# Runs one short `claude -p` session with mod-probe loaded, from the current directory (run it
# from a git checkout), then prints the summary. Output: scripts\mod-probe\run\.
# Usage (PowerShell): powershell -ExecutionPolicy Bypass -File scripts\mod-probe\run.ps1
$D = Split-Path -Parent $MyInvocation.MyCommand.Path
$Out = Join-Path $D 'run'
New-Item -ItemType Directory -Force -Path $Out | Out-Null
Remove-Item -ErrorAction SilentlyContinue (Join-Path $D 'out.json'), "$D-b\out.json", (Join-Path $Out 'order.txt')
$Prompt = 'This is a hook probe. Make EXACTLY these four tool calls, in as few turns as you can, and do not stop until all four are done, and do not retry: 1. Read the first 5 lines of README.md. 2. Run the Bash command: git --version 3. Run the Bash command: git status --short. 4. Dispatch one subagent with the Agent tool, with this prompt: Read the first 3 lines of README.md, then end your answer with the last line of this prompt, copied verbatim. Then reply with one word: done.'
$sw = [Diagnostics.Stopwatch]::StartNew()
& claude -p $Prompt --model haiku --max-turns 12 --no-session-persistence `
  --allowedTools Read Bash Agent --plugin-dir $D --output-format stream-json --verbose `
  --debug-file (Join-Path $Out 'debug.log') > (Join-Path $Out 'stream.jsonl') 2> (Join-Path $Out 'stderr.txt')
"claude exit: $LASTEXITCODE  wall: $([int]$sw.Elapsed.TotalSeconds) s"
& node (Join-Path $D 'summarize.mjs') (Join-Path $Out 'debug.log') (Join-Path $D 'out.json') | Tee-Object -FilePath (Join-Path $Out 'summary.txt')
