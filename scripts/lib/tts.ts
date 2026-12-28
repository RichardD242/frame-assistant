import {spawn} from 'node:child_process';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {UserError} from './episodes';

/**
 * Windows reports word positions as if the 22.05kHz file were 16kHz. Measured
 * against audible word onsets; asking for 16kHz output removes the error but
 * sounds duller.
 */
const MARK_SCALE = 16000 / 22050;

export interface SpokenLine {
  wav: string;
  /** Seconds at which each whitespace-separated word begins. */
  words: (number | null)[];
}

/**
 * Reads lines aloud with the speech engine built into Windows. The script goes
 * through -EncodedCommand, so no execution policy needs changing.
 */
const SPEAK = String.raw`
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Speech
Add-Type -ReferencedAssemblies System.Speech -TypeDefinition @'
using System.Collections.Generic; using System.Speech.Synthesis; using System.Threading;
public static class Speaker {
  public static string Say(string voice, int rate, string text, string file) {
    var marks = new List<string>();
    using (var synth = new SpeechSynthesizer()) using (var done = new ManualResetEvent(false)) {
      if (voice.Length > 0) synth.SelectVoice(voice);
      synth.Rate = rate;
      synth.SetOutputToWaveFile(file, new System.Speech.AudioFormat.SpeechAudioFormatInfo(22050, System.Speech.AudioFormat.AudioBitsPerSample.Sixteen, System.Speech.AudioFormat.AudioChannel.Mono));
      synth.SpeakProgress += (s, e) => { lock (marks) marks.Add(e.CharacterPosition + ":" + (long)e.AudioPosition.TotalMilliseconds); };
      System.Exception error = null;
      synth.SpeakCompleted += (s, e) => { error = e.Error; done.Set(); };
      synth.SpeakAsync(text);
      done.WaitOne();
      synth.SetOutputToNull();
      if (error != null) throw error;
    }
    lock (marks) return string.Join(",", marks);
  }
  public static string Voices() {
    var names = new List<string>();
    using (var synth = new SpeechSynthesizer()) foreach (var v in synth.GetInstalledVoices()) if (v.Enabled) names.Add(v.VoiceInfo.Name);
    return string.Join("|", names);
  }
}
'@
$job = Get-Content -Raw -Encoding UTF8 $env:FA_JOB | ConvertFrom-Json
$voices = [Speaker]::Voices().Split('|')
if ($job.voice -and $voices -notcontains $job.voice) { [Console]::Error.WriteLine('NOVOICE ' + ($voices -join ', ')); exit 3 }
foreach ($line in $job.lines) { [Console]::Out.WriteLine('MARKS ' + [Speaker]::Say([string]$job.voice, [int]$job.rate, $line.text, $line.file)) }
`;

/** Speaks each text into its own WAV file inside `directory`. */
export async function speak(texts: string[], directory: string, voice = '', rate = 0): Promise<SpokenLine[]> {
  if (process.platform !== 'win32') {
    throw new UserError('System narration uses the Windows speech engine. On this system, record the lines and use narration {source: "file"}, or {source: "none"} for captions only.');
  }
  const job = await mkdtemp(join(tmpdir(), 'frame-assistant-'));
  const files = texts.map((_, i) => join(directory, `line-${i}.wav`));
  try {
    const jobFile = join(job, 'job.json');
    await writeFile(jobFile, JSON.stringify({voice, rate, lines: texts.map((text, i) => ({text, file: files[i]}))}));
    const output = await runPowerShell(jobFile, voice);
    const marks = output.split(/\r?\n/).filter(l => l.startsWith('MARKS '));
    if (marks.length !== texts.length) throw new UserError(`The speech engine returned ${marks.length} of ${texts.length} lines.`);
    return texts.map((text, i) => ({wav: files[i], words: wordStarts(text, marks[i].slice(6))}));
  } finally {
    await rm(job, {recursive: true, force: true});
  }
}

export function wordStarts(text: string, marks: string): (number | null)[] {
  const reported = marks.split(',').filter(Boolean).map(m => m.split(':').map(Number));
  return [...text.matchAll(/\S+/g)].map(({0: word, index}) => {
    const mark = reported.find(([position]) => position >= index && position < index + word.length);
    return mark ? (mark[1] / 1000) * MARK_SCALE : null;
  });
}

function runPowerShell(jobFile: string, voice: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(SPEAK, 'utf16le').toString('base64')], {
      env: {...process.env, FA_JOB: jobFile},
      windowsHide: true,
    });
    let out = '';
    let err = '';
    child.stdout.on('data', d => (out += d));
    child.stderr.on('data', d => (err += d));
    child.on('error', reject);
    child.on('close', code => {
      const missing = err.match(/NOVOICE (.*)/);
      if (missing) reject(new UserError(`Voice "${voice}" is not installed. Installed voices: ${missing[1].trim()}`));
      else if (code) reject(new UserError(`Windows speech failed (exit ${code}): ${err.slice(0, 600)}`));
      else resolve(out);
    });
  });
}
