import { PadId, RIXTON_PADS } from '../types/drum';

export interface MidiDeviceStatus {
  supported: boolean;
  connectedDevices: string[];
}

const MIDI_NOTE_LOOKUP = new Map<number, PadId>();
for (const pad of Object.values(RIXTON_PADS)) {
  for (const note of pad.midiNotes) {
    MIDI_NOTE_LOOKUP.set(note, pad.id);
  }
}

export async function connectWebMidi(
  onHit: (padId: PadId, velocity: number) => void,
  onStatusChange: (status: MidiDeviceStatus) => void,
): Promise<() => void> {
  if (typeof navigator === 'undefined' || !('requestMIDIAccess' in navigator)) {
    onStatusChange({ supported: false, connectedDevices: [] });
    return () => {};
  }

  try {
    const midiAccess = await (
      navigator as Navigator & { requestMIDIAccess: () => Promise<MIDIAccess> }
    ).requestMIDIAccess();

    const bindInputs = () => {
      const names: string[] = [];
      midiAccess.inputs.forEach((input) => {
        if (input.name) names.push(input.name);
        input.onmidimessage = (event: MIDIMessageEvent) => {
          const data = event.data;
          if (!data || data.length < 3) return;
          const status = data[0] & 0xf0;
          const note = data[1];
          const rawVel = data[2];
          if (status === 0x90 && rawVel > 0) {
            const padId = MIDI_NOTE_LOOKUP.get(note);
            if (padId) {
              onHit(padId, Math.max(0.25, rawVel / 127));
            }
          }
        };
      });
      onStatusChange({ supported: true, connectedDevices: names });
    };

    bindInputs();
    midiAccess.onstatechange = () => bindInputs();

    return () => {
      midiAccess.onstatechange = null;
      midiAccess.inputs.forEach((input) => {
        input.onmidimessage = null;
      });
    };
  } catch {
    onStatusChange({ supported: false, connectedDevices: [] });
    return () => {};
  }
}
