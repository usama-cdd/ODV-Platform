// services/voice/VoiceCommandEmitter.js
// A simple event emitter for decoupled communication between voice services and UI components.

class VoiceCommandEmitter {
  constructor() {
    this.events = {};
  }

  on(event, listener) {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].push(listener);
  }

  off(event, listener) {
    if (!this.events[event]) return;

    this.events[event] = this.events[event].filter(l => l !== listener);
  }

  emit(event, payload) {
    if (!this.events[event]) return;

    this.events[event].forEach(listener => listener(payload));
  }
}

// Export a singleton instance
const emitter = new VoiceCommandEmitter();
export default emitter;
