import React, {useState, useEffect} from 'react';
import {View, StyleSheet, Animated} from 'react-native';

const VoiceMeter = ({isActive, level = 0}) => {
  const [bars, setBars] = useState([]);
  const maxBars = 10;
  const animatedValues = React.useRef(
    Array.from({length: maxBars}, () => new Animated.Value(0)),
  ).current;

  useEffect(() => {
    if (isActive) {
      // Simulate voice levels with random values
      const interval = setInterval(() => {
        const randomLevel = Math.random() * 0.5 + 0.5; // 0.5 to 1.0
        updateBars(randomLevel);
      }, 100);

      return () => clearInterval(interval);
    } else {
      updateBars(0);
    }
  }, [isActive]);

  useEffect(() => {
    if (!isActive) {
      updateBars(0);
    }
  }, [isActive]);

  const updateBars = level => {
    const activeBars = Math.floor(level * maxBars);

    // Animate each bar
    animatedValues.forEach((anim, index) => {
      Animated.timing(anim, {
        toValue: index < activeBars ? 1 : 0,
        duration: 100,
        useNativeDriver: true,
      }).start();
    });

    setBars(Array.from({length: maxBars}, (_, i) => i < activeBars));
  };

  return (
    <View style={styles.container}>
      {animatedValues.map((anim, index) => (
        <Animated.View
          key={index}
          style={[
            styles.bar,
            {
              height: 4 + index * 2,
              opacity: anim,
              backgroundColor:
                index < maxBars / 2
                  ? '#AEA36D'
                  : index < maxBars * 0.8
                  ? '#FFC107'
                  : '#F44336',
            },
          ]}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    height: 24,
    width: 100,
  },
  bar: {
    width: 4,
    marginHorizontal: 1,
    borderRadius: 1,
  },
});

export default VoiceMeter;
