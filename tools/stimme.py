"""Erzeugt die Ansagen der App (audio/stimme.bin und audio/stimme.json).

Nötig nach einer neuen oder umbenannten Übung:
  pip install piper-tts        (dazu ffmpeg und node im PATH)
  python tools/stimme.py PFAD/de_DE-thorsten-high.onnx

Stimme: Thorsten-Voice (CC0), https://github.com/thorstenMueller/Thorsten-Voice
Modell: https://huggingface.co/rhasspy/piper-voices (de/de_DE/thorsten/high)
"""
import json, re, subprocess, sys, wave, io
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FEST = {
    'gleich': 'Gleich geht es los.', 'los': 'Los!', 'pause': 'Pause.', 'tausch': 'Rollen tauschen.',
    'noch10': 'Noch zehn Sekunden.', 'weiter': 'Gleich geht es weiter.', 'naechste': 'Geschafft! Nächste Übung:',
    'fertig': 'Training geschafft. Gut gemacht!',
}
# Aussprache: Abkürzungen ausschreiben, englische Wörter so schreiben, wie man sie spricht
SPRICH = [
    (r'^1 RH – 1 VH$', 'Eine Rückhand, eine Vorhand'), (r'^1-2-3-2-1 \(nur Vorhand\)$', 'Eins, zwei, drei, zwei, eins. Nur Vorhand'),
    (r'^7:0-Vorsprung', 'Sieben zu null Vorsprung'), (r'\(9:10\)', ', neun zu zehn'), (r'ab 7:7', 'ab sieben zu sieben'),
    (r'\+ 3\. Ball', 'und dritter Ball'), (r'\bVH\b', 'Vorhand'), (r'\bRH\b', 'Rückhand'), (r'→', ', dann'),
    (r'Sidestep', 'Seidstepp'), (r'Spin- und Tempo-Topspin', 'langsamen und schnellen Toppspinn'), (r'\bFlip\b', 'Flipp'),
    (r'Kaisertisch', 'Kaiser-Tisch'), (r'Ballwechsel', 'Ball-Wechsel'), (r'Balleimer', 'Ball-Eimer'), (r'Topspin', 'Toppspinn'), (r'topspin', 'toppspinn'),
    (r'[()]', ','), (r' – ', ', '), (r'\s+,', ','), (r',\s*$', ''),
]

def sprich(t):
    for a, b in SPRICH: t = re.sub(a, b, t)
    t = t.strip()
    return t if t[-1] in '?!.' else t + '.'

def texte():
    js = "import('./js/data.js').then(m=>console.log(JSON.stringify(m.D.map(d=>[d.id,d.n]))))"
    drills = json.loads(subprocess.run(['node', '--input-type=module', '-e', js], cwd=ROOT, capture_output=True, encoding='utf8', check=True).stdout)
    out = dict(FEST)
    for i in range(1, 21): out[f'satz{i}'] = f'Satz {i}.'; out[f'serie{i}'] = f'Serie {i}.'
    out.update({'u:' + i: sprich(n) for i, n in drills})
    return out

def mp3(pcm, rate):
    # Stille am Anfang und Ende weg, Lautstärke angleichen
    f = 'silenceremove=start_periods=1:start_silence=0.09:start_threshold=-58dB,areverse,silenceremove=start_periods=1:start_silence=0.09:start_threshold=-58dB,areverse,speechnorm=p=0.9:e=4,apad=pad_dur=0.12'
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(rate), '-ac', '1', '-i', '-', '-af', f, '-ar', '24000', '-b:a', '48k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'], input=pcm, capture_output=True, check=True).stdout

def main(model, ziel=ROOT / 'audio'):
    try: from piper_tts import PiperVoice, SynthesisConfig
    except ImportError: from piper import PiperVoice, SynthesisConfig
    v = PiperVoice.load(model); cfg = SynthesisConfig(length_scale=1.18)
    ziel = Path(ziel); ziel.mkdir(exist_ok=True)
    T = texte(); roh = {}
    for k, t in T.items():
        roh[k] = b''.join(c.audio_int16_bytes for c in v.synthesize(t, cfg))
    with ThreadPoolExecutor(6) as ex: teile = dict(zip(roh, ex.map(lambda p: mp3(p, v.config.sample_rate), roh.values())))
    pos, idx, buf = 0, {}, []
    for k, b in teile.items(): idx[k] = [pos, len(b)]; pos += len(b); buf.append(b)
    (ziel / 'stimme.bin').write_bytes(b''.join(buf))
    (ziel / 'stimme.json').write_text(json.dumps(idx, separators=(',', ':')), encoding='utf8')
    print(len(T), 'Ansagen,', pos // 1024, 'KB')

if __name__ == '__main__':
    main(*sys.argv[1:])
