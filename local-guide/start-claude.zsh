#!/bin/zsh
# Local draft preview only. No inbox, database or bot credentials.
emulate -L zsh
unsetopt XTRACE
set -eu
cd "${0:A:h}"
if [[ "${1:-}" != --check && "${1:-}" != --check-speech ]] && /usr/sbin/lsof -nP -iTCP:8013 -sTCP:LISTEN >/dev/null; then
  print -u2 'Port 8013 is occupied. Check the local Satis process first.'
  exit 1
fi
if [[ ! -t 0 && "${1:-}" != --check && "${1:-}" != --check-speech ]]; then
  print -u2 'Run in an interactive Terminal window.'
  exit 1
fi
ulimit -c 0
umask 077
folder="$HOME/.config/sayt-aysel"
file="$folder/.env"
if [[ -L "$folder" || -L "$file" ]]; then
  print -u2 'Expected a private, non-symlinked settings file.'
  exit 1
fi
unset AYSEL_TEST_ANTHROPIC_API_KEY
unset OPENAI_API_KEY
unset ELEVENLABS_API_KEY ELEVENLABS_VOICE_ID_AZ
if [[ ! -e "$file" ]]; then
  if [[ "${1:-}" == --check ]]; then print -u2 'Test key not configured.'; exit 1; fi
  read -rs 'AYSEL_TEST_ANTHROPIC_API_KEY?Paste the Anthropic test key (hidden), then press Return: '
  print
  if [[ "$AYSEL_TEST_ANTHROPIC_API_KEY" != sk-ant-* || "$AYSEL_TEST_ANTHROPIC_API_KEY" == *[[:space:]]* ]]; then
    print -u2 'Expected an Anthropic key. Nothing saved.'
    exit 1
  fi
  mkdir -p "$folder"
  [[ -O "$folder" ]] || exit 1
  setopt NO_CLOBBER
  builtin print -r -- "AYSEL_TEST_ANTHROPIC_API_KEY=$AYSEL_TEST_ANTHROPIC_API_KEY" > "$file"
  print 'Test key saved in ~/.config/sayt-aysel/.env'
else
  if [[ ! -f "$file" || ! -O "$file" || "$(/usr/bin/stat -f %Lp "$file")" != 600 ]]; then
    print -u2 'Expected an owner-only settings file (mode 600).'
    exit 1
  fi
  # Never source a shell script or inherit settings for live integrations.
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$line" == AYSEL_TEST_ANTHROPIC_API_KEY=* ]]; then
      AYSEL_TEST_ANTHROPIC_API_KEY=${line#*=}
    elif [[ "$line" == OPENAI_API_KEY=sk-* && "$line" != *[[:space:]]* ]]; then
      export OPENAI_API_KEY=${line#*=}
    elif [[ "$line" == ELEVENLABS_API_KEY=?* && "$line" != *[[:space:]]* ]]; then
      export ELEVENLABS_API_KEY=${line#*=}
    elif [[ "$line" == ELEVENLABS_VOICE_ID_AZ=?* && "$line" != *[[:space:]]* ]]; then
      export ELEVENLABS_VOICE_ID_AZ=${line#*=}
    fi
  done < "$file"
  if [[ "${AYSEL_TEST_ANTHROPIC_API_KEY:-}" != sk-ant-* || "$AYSEL_TEST_ANTHROPIC_API_KEY" == *[[:space:]]* ]]; then
    print -u2 'Missing or invalid AYSEL_TEST_ANTHROPIC_API_KEY.'
    exit 1
  fi
fi
if [[ "${1:-}" == --check-speech ]]; then
  unset AYSEL_TEST_ANTHROPIC_API_KEY
  exec /opt/homebrew/opt/node@22/bin/node ./check-speech.mjs
fi
export AYSEL_TEST_ANTHROPIC_API_KEY
exec /opt/homebrew/opt/node@22/bin/node ./kai-preview.mjs "${1:-}"
