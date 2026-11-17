import { Room, RoomEvent, Track, DisconnectReason } from 'livekit-client'

// The only static importer of livekit-client. Loaded by dynamic import on "Join call".

const GONE = new Set(['CLIENT_INITIATED', 'DUPLICATE_IDENTITY', 'PARTICIPANT_REMOVED', 'ROOM_DELETED'])

function describe(p) {
  const cam = p.getTrackPublication(Track.Source.Camera)
  return {
    identity: p.identity,
    name: p.name || p.identity,
    local: p.isLocal,
    speaking: p.isSpeaking,
    mic: p.isMicrophoneEnabled,
    cam: p.isCameraEnabled,
    video: cam && !cam.isMuted ? cam.videoTrack || null : null,
  }
}

export function snapshot(room) {
  return [room.localParticipant, ...room.remoteParticipants.values()].map(describe)
}

// onChange(room, event?, info?): event is 'disconnected' when the room closed on its own
// (info.retry says whether a fresh token and a reconnect make sense).
export async function connectCall({ url, token, onChange }) {
  const room = new Room({
    adaptiveStream: true,
    dynacast: true,
    videoCaptureDefaults: { resolution: { width: 640, height: 360, frameRate: 15 } },
    publishDefaults: { simulcast: false, videoEncoding: { maxBitrate: 450_000, maxFramerate: 15 } },
  })
  let left = false
  let up = false // a failed connect() rejects by itself; only a call that was up reports a drop
  const audio = new Set()
  const changed = () => onChange?.(room)
  for (const ev of [
    RoomEvent.ParticipantConnected, RoomEvent.ParticipantDisconnected, RoomEvent.TrackMuted, RoomEvent.TrackUnmuted,
    RoomEvent.TrackPublished, RoomEvent.TrackUnpublished, RoomEvent.LocalTrackPublished, RoomEvent.LocalTrackUnpublished,
    RoomEvent.ActiveSpeakersChanged, RoomEvent.ParticipantNameChanged,
  ]) room.on(ev, changed)
  room.on(RoomEvent.TrackSubscribed, (track) => {
    if (track.kind === Track.Kind.Audio) {
      const el = track.attach()
      audio.add(el)
      document.body.appendChild(el)
    }
    changed()
  })
  room.on(RoomEvent.TrackUnsubscribed, (track) => {
    if (track.kind === Track.Kind.Audio) {
      for (const el of track.detach()) {
        audio.delete(el)
        el.remove()
      }
    }
    changed()
  })
  room.on(RoomEvent.Disconnected, (reason) => {
    for (const el of audio) el.remove()
    audio.clear()
    if (left || !up) return
    const name = DisconnectReason[reason] || 'UNKNOWN'
    onChange?.(room, 'disconnected', { reason: name, retry: !GONE.has(name) })
  })
  await room.connect(url, token) // mic and camera stay off
  up = true
  room.startAudio().catch(() => {})
  changed()
  return {
    room,
    snapshot: () => snapshot(room),
    async setMic(on) {
      await room.localParticipant.setMicrophoneEnabled(!!on)
      changed()
    },
    async setCam(on) {
      await room.localParticipant.setCameraEnabled(!!on)
      changed()
    },
    async leave() {
      left = true
      await room.disconnect(true)
    },
  }
}
