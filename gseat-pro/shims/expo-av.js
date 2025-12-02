const createMockRecording = () => ({
  startAsync: async () => {},
  stopAndUnloadAsync: async () => {},
  getURI: () => null,
});

const createMockSound = () => ({
  playAsync: async () => {},
  stopAsync: async () => {},
  unloadAsync: async () => {},
});

export const Audio = {
  requestPermissionsAsync: async () => ({ status: 'granted' }),
  setAudioModeAsync: async () => {},
  Recording: {
    createAsync: async () => ({ recording: createMockRecording() }),
  },
  Sound: {
    createAsync: async () => ({ sound: createMockSound() }),
  },
  RecordingOptionsPresets: {
    HIGH_QUALITY: {},
  },
};

export default {
  Audio,
};
