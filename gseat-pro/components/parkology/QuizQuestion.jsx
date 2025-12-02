import React, {useState} from 'react';
import {View, Text, TouchableOpacity, StyleSheet} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {Ionicons} from '../../utils/VectorIcons';
import {COLORS} from '../../constants/colors';

const QuizQuestion = ({questionData, onAnswerSelect, style}) => {
  const [selectedOption, setSelectedOption] = useState(null);

  if (!questionData) {
    return null;
  }

  const handleOptionPress = (option, index) => {
    setSelectedOption(index);
    onAnswerSelect && onAnswerSelect(option);
  };

  return (
    <View style={[styles.container, style]}>
      <LinearGradient
        colors={['rgba(174, 163, 109, 0.1)', 'rgba(174, 163, 109, 0.05)']}
        style={styles.gradient}>
        <Text style={styles.question}>
          {questionData.question || 'Sample Question'}
        </Text>

        <View style={styles.optionsContainer}>
          {questionData.options?.map((option, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.optionButton,
                selectedOption === index && styles.selectedOption,
              ]}
              onPress={() => handleOptionPress(option, index)}
              activeOpacity={0.8}>
              <View style={styles.optionContent}>
                <View style={[
                  styles.optionIndicator,
                  selectedOption === index && styles.selectedIndicator,
                ]}>
                  {selectedOption === index && (
                    <Ionicons name="checkmark" size={16} color={COLORS.darkBg} />
                  )}
                </View>
                <Text style={[
                  styles.optionText,
                  selectedOption === index && styles.selectedOptionText,
                ]}>
                  {option}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </LinearGradient>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  gradient: {
    borderRadius: 12,
    padding: 16,
    backgroundColor: COLORS.cardBackground,
  },
  question: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 16,
    lineHeight: 24,
  },
  optionsContainer: {
    gap: 12,
  },
  optionButton: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.3)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 12,
  },
  selectedOption: {
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.2)',
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  optionIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: 'rgba(174, 163, 109, 0.5)',
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectedIndicator: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  optionText: {
    fontSize: 16,
    color: COLORS.textPrimary,
    flex: 1,
  },
  selectedOptionText: {
    color: COLORS.vegasGold,
    fontWeight: '600',
  },
});

export default QuizQuestion;
