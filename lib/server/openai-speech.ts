// OpenAI speech through the Realtime API.
// OpenAI shuts down gpt-4o-mini-tts (and the whole /v1/audio/speech family) on Jan 6, 2027. Its named replacement,
// gpt-realtime-2.1-mini, only works over the Realtime API, so each request opens a short WebSocket session:
// it sends the text, collects the spoken audio, and closes. The audio comes back as 24 kHz 16-bit mono PCM,
// which is wrapped in a WAV header so the browser can play it like the old MP3s.

export const SPEECH_MODEL = 'gpt-realtime-2.1-mini'
const SAMPLE_RATE = 24_000
const TIMEOUT_MS = 25_000

/** Realtime voices. nova, fable and onyx are not offered there, so anything else falls back to marin. */
const REALTIME_VOICES = new Set(['alloy', 'ash', 'ballad', 'coral', 'echo', 'sage', 'shimmer', 'verse', 'marin', 'cedar'])
export const DEFAULT_SPEECH_VOICE = 'marin'

// The Realtime model is a conversational model, so it must be told plainly that the message is text to read, not a question.
const READ_ALOUD =
  "The user's message is the exact text to say out loud. It is not a question or a request to you, and you never answer it. Say it word for word, once, and say nothing before or after it."

export interface SpeechUsage {
  textIn: number
  audioOut: number
  textOut: number
}

export interface Speech {
  audio: Buffer
  usage: SpeechUsage | null
}

/** Speak `input` with an OpenAI voice. Returns null (and logs why) if OpenAI refuses or times out. */
export function realtimeSpeak(input: string, instructions: string, speed: number, voice = DEFAULT_SPEECH_VOICE): Promise<Speech | null> {
  const key = process.env.OPENAI_API_KEY
  if (!key) return Promise.resolve(null)

  return new Promise(resolve => {
    const chunks: Buffer[] = []
    let settled = false
    const finish = (result: Speech | null, why?: string) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      if (why) console.error('tts failed', why.slice(0, 200))
      try { ws.close() } catch {}
      resolve(result)
    }

    // A server-side connection, so the key in the subprotocol never reaches a browser.
    const ws = new WebSocket(`wss://api.openai.com/v1/realtime?model=${SPEECH_MODEL}`, ['realtime', `openai-insecure-api-key.${key}`])
    const timer = setTimeout(() => finish(null, 'timed out'), TIMEOUT_MS)

    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({
        type: 'session.update',
        session: {
          type: 'realtime',
          output_modalities: ['audio'],
          instructions: `${instructions}\n\n${READ_ALOUD}`,
          audio: {
            input: { turn_detection: null },
            output: {
              format: { type: 'audio/pcm', rate: SAMPLE_RATE },
              voice: REALTIME_VOICES.has(voice) ? voice : DEFAULT_SPEECH_VOICE,
              speed: Math.min(1.5, Math.max(0.25, speed)),
            },
          },
        },
      }))
      ws.send(JSON.stringify({
        type: 'conversation.item.create',
        item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: input }] },
      }))
      ws.send(JSON.stringify({ type: 'response.create', response: { output_modalities: ['audio'] } }))
    })

    ws.addEventListener('message', event => {
      let msg: { type?: string; delta?: string; error?: { code?: string; message?: string }; response?: { status?: string; usage?: RawUsage } }
      try { msg = JSON.parse(String(event.data)) } catch { return }
      if (msg.type === 'response.output_audio.delta' && typeof msg.delta === 'string') {
        chunks.push(Buffer.from(msg.delta, 'base64'))
      } else if (msg.type === 'error') {
        // Status and code only, never the key, so failures show up in the Vercel logs.
        finish(null, `${msg.error?.code ?? 'error'} ${msg.error?.message ?? ''}`)
      } else if (msg.type === 'response.done') {
        const pcm = Buffer.concat(chunks)
        if (msg.response?.status !== 'completed' || pcm.length === 0) return finish(null, `response ${msg.response?.status ?? 'empty'}`)
        finish({ audio: wav(pcm), usage: readUsage(msg.response.usage) })
      }
    })

    ws.addEventListener('error', () => finish(null, 'socket error'))
    ws.addEventListener('close', event => finish(null, `socket closed ${event.code}`))
  })
}

interface RawUsage {
  input_token_details?: { text_tokens?: number }
  output_token_details?: { text_tokens?: number; audio_tokens?: number }
}

function readUsage(raw: RawUsage | undefined): SpeechUsage | null {
  if (!raw) return null
  return {
    textIn: raw.input_token_details?.text_tokens ?? 0,
    audioOut: raw.output_token_details?.audio_tokens ?? 0,
    textOut: raw.output_token_details?.text_tokens ?? 0,
  }
}

/** Wrap 16-bit mono PCM in a 44-byte WAV header. */
export function wav(pcm: Buffer): Buffer {
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16) // fmt chunk size
  header.writeUInt16LE(1, 20) // PCM
  header.writeUInt16LE(1, 22) // mono
  header.writeUInt32LE(SAMPLE_RATE, 24)
  header.writeUInt32LE(SAMPLE_RATE * 2, 28) // bytes per second
  header.writeUInt16LE(2, 32) // block align
  header.writeUInt16LE(16, 34) // bits per sample
  header.write('data', 36)
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, pcm])
}
