import React, {useState, useRef, useCallback} from 'react';
import {
  View,
  Image,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Dimensions,
  PanResponder,
} from 'react-native';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';

const {width: SCREEN_WIDTH, height: SCREEN_HEIGHT} = Dimensions.get('window');

/**
 * ParkingMapOverlay - Interactive parking lot map with pan/zoom
 * Displays custom parking lot diagram over Google Maps
 * Supports multi-level/multi-floor parking structures
 */
const ParkingMapOverlay = ({
  mapUrl,
  config = {},
  visible = true,
  onPinDrop,
  onClose,
}) => {
  const [currentLevel, setCurrentLevel] = useState(config.defaultLevel || 1);
  const pan = useRef(new Animated.ValueXY()).current;
  const scale = useRef(new Animated.Value(config.zoom || 1)).current;

  // Get current map URL based on level (multi-floor support)
  const getCurrentMapUrl = useCallback(() => {
    if (config.levels && config.levels.length > 0) {
      const level = config.levels.find(l => l.floor === currentLevel);
      return level?.mapUrl || mapUrl;
    }
    return mapUrl;
  }, [mapUrl, config.levels, currentLevel]);

  // Pan gesture handler
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pan.setOffset({
          x: pan.x._value,
          y: pan.y._value,
        });
      },
      onPanResponderMove: Animated.event(
        [null, {dx: pan.x, dy: pan.y}],
        {useNativeDriver: false}
      ),
      onPanResponderRelease: () => {
        pan.flattenOffset();
      },
    })
  ).current;

  // Zoom controls
  const handleZoomIn = () => {
    Animated.spring(scale, {
      toValue: Math.min(scale._value + 0.5, 3),
      useNativeDriver: true,
    }).start();
  };

  const handleZoomOut = () => {
    Animated.spring(scale, {
      toValue: Math.max(scale._value - 0.5, 0.5),
      useNativeDriver: true,
    }).start();
  };

  const handleReset = () => {
    Animated.parallel([
      Animated.spring(pan.x, {toValue: 0, useNativeDriver: true}),
      Animated.spring(pan.y, {toValue: 0, useNativeDriver: true}),
      Animated.spring(scale, {toValue: config.zoom || 1, useNativeDriver: true}),
    ]).start();
  };

  // Level switching (for multi-floor parking)
  const handleLevelChange = (floor) => {
    setCurrentLevel(floor);
  };

  if (!visible) return null;

  return (
    <View style={styles.container}>
      {/* Interactive Map Image */}
      <Animated.View
        style={[
          styles.mapContainer,
          {
            transform: [
              {translateX: pan.x},
              {translateY: pan.y},
              {scale: scale},
            ],
          },
        ]}
        {...panResponder.panHandlers}
      >
        <Image
          source={{uri: getCurrentMapUrl()}}
          style={[
            styles.mapImage,
            config.crop && {
              width: config.crop.width,
              height: config.crop.height,
            },
          ]}
          resizeMode="contain"
        />
      </Animated.View>

      {/* Zoom Controls */}
      <View style={styles.zoomControls}>
        <TouchableOpacity style={styles.zoomButton} onPress={handleZoomIn}>
          <Ionicons name="add" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomButton} onPress={handleZoomOut}>
          <Ionicons name="remove" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.zoomButton} onPress={handleReset}>
          <Ionicons name="refresh" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
      </View>

      {/* Level Selector (multi-floor) */}
      {config.levels && config.levels.length > 1 && (
        <View style={styles.levelSelector}>
          {config.levels.map((level) => (
            <TouchableOpacity
              key={level.floor}
              style={[
                styles.levelButton,
                currentLevel === level.floor && styles.levelButtonActive,
              ]}
              onPress={() => handleLevelChange(level.floor)}
            >
              <Ionicons
                name="layers"
                size={16}
                color={
                  currentLevel === level.floor
                    ? COLORS.darkBg
                    : COLORS.vegasGold
                }
              />
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Close Button */}
      <TouchableOpacity style={styles.closeButton} onPress={onClose}>
        <Ionicons name="close-circle" size={32} color={COLORS.text} />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
  },
  mapContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  zoomControls: {
    position: 'absolute',
    right: 20,
    bottom: 150,
    gap: 10,
  },
  zoomButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.inputBg,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  levelSelector: {
    position: 'absolute',
    left: 20,
    bottom: 150,
    gap: 10,
  },
  levelButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.inputBg,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  levelButtonActive: {
    backgroundColor: COLORS.vegasGold,
  },
  closeButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    padding: 5,
  },
});

export default ParkingMapOverlay;
