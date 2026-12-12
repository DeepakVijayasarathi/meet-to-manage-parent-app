/** Text-to-speech when the native module is in this build; silent otherwise (never crashes a class). */
export function say(text: string) {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Speech = require("expo-speech") as typeof import("expo-speech");
    Speech.stop();
    Speech.speak(text, { rate: 0.82, pitch: 1.08 });
  } catch {
    /* expo-speech not in this native build yet */
  }
}
