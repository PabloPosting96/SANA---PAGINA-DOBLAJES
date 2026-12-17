import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEMOS_DIR = path.resolve(__dirname, '../uploads/demos');

function createMelodicWav(notes, sampleRate = 44100) {
  const noteDuration = 0.55;
  const tailDuration = 0.7;
  const totalDuration = notes.length * noteDuration + tailDuration;
  const numSamples = Math.floor(sampleRate * totalDuration);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  // RIFF/WAV header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20);  // PCM format
  buffer.writeUInt16LE(1, 22);  // Mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28); // Byte rate
  buffer.writeUInt16LE(2, 32);  // Block align
  buffer.writeUInt16LE(16, 34); // Bits per sample
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;

    for (let n = 0; n < notes.length; n++) {
      const start = n * noteDuration;
      if (t >= start) {
        const localT = t - start;
        const env = Math.min(1, localT / 0.025) * Math.exp(-localT * 3.8);
        const freq = notes[n];
        const fundamental = Math.sin(2 * Math.PI * freq * localT);
        const harmonic = 0.32 * Math.sin(2 * Math.PI * freq * 2 * localT);
        const shimmer = 0.12 * Math.sin(2 * Math.PI * freq * 3 * localT);
        sample += env * (fundamental + harmonic + shimmer);
      }
    }

    // Soft limiter
    const clamped = Math.max(-0.85, Math.min(0.85, sample * 0.28));
    buffer.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }

  return buffer;
}

export function ensureDemoAudioFiles(force = false, targetDir = DEMOS_DIR) {
  fs.mkdirSync(targetDir, { recursive: true });

  const tracks = [
    { filename: 'demo-1.wav', notes: [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25] }, // Alegre C major
    { filename: 'demo-2.wav', notes: [440.0, 523.25, 659.25, 587.33, 523.25, 440.0] },  // Dramatico Am
    { filename: 'demo-3.wav', notes: [587.33, 739.99, 880.0, 1174.66, 880.0, 739.99] }, // Videojuego D major
    { filename: 'demo-4.wav', notes: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88] },  // Relajado G major
  ];

  for (const track of tracks) {
    const target = path.join(targetDir, track.filename);
    if (force || !fs.existsSync(target)) {
      fs.writeFileSync(target, createMelodicWav(track.notes));
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  ensureDemoAudioFiles(true);
  console.log(`Generated 4 demo WAV files in ${DEMOS_DIR}`);
}
