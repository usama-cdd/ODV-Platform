import React, {useState, useRef, useCallback} from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Modal,
} from 'react-native';
import {COLORS} from '../../constants/colors';
import {Ionicons} from '../../utils/VectorIcons';

/**
 * ColorPalettePicker - Visual color picker for vehicle colors
 *
 * Features:
 * - 8 most common car colors with visual swatches
 * - Custom color input option
 * - Touch-friendly design for valets
 * - Vegas Gold accent styling
 * - Auto-scrolls to show selected color when AI auto-detects
 *
 * @param {string} value - Currently selected color
 * @param {function} onChange - Callback when color changes
 * @param {object} style - Additional container styles
 * @param {ref} scrollViewRef - Parent ScrollView ref for auto-scrolling to selection
 */

// Common car colors with hex values
const COMMON_CAR_COLORS = [
  {name: 'White', hex: '#FFFFFF', border: true},
  {name: 'Black', hex: '#000000'},
  {name: 'Gray', hex: '#808080'},
  {name: 'Silver', hex: '#C0C0C0'},
  {name: 'Red', hex: '#DC143C'},
  {name: 'Blue', hex: '#1E90FF'},
  {name: 'Green', hex: '#228B22'},
  {name: 'Yellow', hex: '#FFD700'},
];

const ColorPalettePicker = ({value, onChange, style, scrollViewRef}) => {
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customColor, setCustomColor] = useState('');
  const containerRef = useRef(null);

  const handleColorSelect = useCallback((colorName) => {
    onChange(colorName);
    setShowCustomInput(false);

    // 🎯 Auto-scroll parent ScrollView to show selected color
    // When AI auto-detects (e.g., Yellow), scroll to bring it into view
    if (scrollViewRef?.current) {
      setTimeout(() => {
        containerRef.current?.measureInWindow((x, y, width, height) => {
          scrollViewRef.current?.scrollTo({
            y: y - 100, // Offset to show some context above
            animated: true
          });
        });
      }, 50);
    }
  }, [onChange, scrollViewRef]);

  const handleCustomColorSubmit = () => {
    if (customColor.trim()) {
      onChange(customColor.trim());
      setCustomColor('');
      setShowCustomInput(false);
    }
  };

  return (
    <View style={[styles.container, style]} ref={containerRef}>
      <Text style={styles.label}>Vehicle Color</Text>

      {/* Color Swatches Grid */}
      <View style={styles.colorGrid}>
        {COMMON_CAR_COLORS.map((color) => {
          const isSelected = value === color.name;
          return (
            <TouchableOpacity
              key={color.name}
              style={[
                styles.colorButton,
                isSelected && styles.colorButtonSelected,
              ]}
              onPress={() => handleColorSelect(color.name)}
            >
              <View
                style={[
                  styles.colorSwatch,
                  {backgroundColor: color.hex},
                  color.border && styles.colorSwatchBorder,
                  isSelected && styles.colorSwatchSelected,
                ]}
              />
              <Text
                style={[
                  styles.colorName,
                  isSelected && styles.colorNameSelected,
                ]}
              >
                {color.name}
              </Text>
            </TouchableOpacity>
          );
        })}

        {/* Custom Color Button */}
        <TouchableOpacity
          style={[
            styles.colorButton,
            showCustomInput && styles.colorButtonSelected,
          ]}
          onPress={() => setShowCustomInput(true)}
        >
          <View style={[styles.colorSwatch, styles.customColorSwatch]}>
            <Ionicons name="color-palette" size={24} color={COLORS.vegasGold} />
          </View>
          <Text
            style={[
              styles.colorName,
              showCustomInput && styles.colorNameSelected,
            ]}
          >
            Custom
          </Text>
        </TouchableOpacity>
      </View>

      {/* Current Selection Display */}
      {value && !COMMON_CAR_COLORS.find(c => c.name === value) && (
        <View style={styles.customSelectedContainer}>
          <Text style={styles.customSelectedLabel}>Selected:</Text>
          <Text style={styles.customSelectedValue}>{value}</Text>
        </View>
      )}

      {/* Custom Color Input Modal */}
      <Modal
        visible={showCustomInput}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowCustomInput(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowCustomInput(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Enter Custom Color</Text>
            <TextInput
              style={styles.customInput}
              value={customColor}
              onChangeText={setCustomColor}
              placeholder="e.g., Midnight Blue, Burgundy"
              placeholderTextColor={COLORS.textSecondary}
              autoFocus
              autoCapitalize="words"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonCancel]}
                onPress={() => {
                  setShowCustomInput(false);
                  setCustomColor('');
                }}
              >
                <Text style={styles.modalButtonTextCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonSubmit]}
                onPress={handleCustomColorSubmit}
              >
                <Text style={styles.modalButtonText}>Select</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
  },
  label: {
    color: COLORS.textSecondary,
    marginBottom: 10,
    fontSize: 14,
    fontWeight: '500',
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  colorButton: {
    width: '22%',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorButtonSelected: {
    borderColor: COLORS.vegasGold,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    // Glow effect on selected
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  colorSwatch: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginBottom: 6,
    // Multi-layer shadow for depth
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 3},
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 8,
  },
  colorSwatchBorder: {
    borderWidth: 1,
    borderColor: 'rgba(200, 200, 200, 0.6)',
  },
  colorSwatchSelected: {
    borderWidth: 3,
    borderColor: COLORS.vegasGold,
    // Golden glow on selected swatch
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 10,
  },
  customColorSwatch: {
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    borderStyle: 'dashed',
    // Subtle glow for custom option
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  colorName: {
    color: COLORS.textSecondary,
    fontSize: 11,
    textAlign: 'center',
    fontWeight: '500',
  },
  colorNameSelected: {
    color: COLORS.vegasGold,
    fontWeight: 'bold',
  },
  customSelectedContainer: {
    marginTop: 12,
    padding: 10,
    backgroundColor: 'rgba(174, 163, 109, 0.15)',
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: COLORS.vegasGold,
    flexDirection: 'row',
    alignItems: 'center',
    // Elevated with glow
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  customSelectedLabel: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginRight: 8,
  },
  customSelectedValue: {
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)', // Darker for glassmorphism
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: 'rgba(42, 42, 42, 0.98)', // Glassmorphism
    borderRadius: 12,
    padding: 20,
    width: '85%',
    maxWidth: 400,
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
    // Premium shadow with glow
    shadowColor: COLORS.vegasGold,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 15,
  },
  modalTitle: {
    color: COLORS.vegasGold,
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    textAlign: 'center',
    // Title glow
    textShadowColor: COLORS.vegasGold,
    textShadowOffset: {width: 0, height: 0},
    textShadowRadius: 8,
  },
  customInput: {
    backgroundColor: COLORS.darkBg,
    borderRadius: 8,
    padding: 12,
    color: COLORS.textPrimary,
    fontSize: 16,
    borderWidth: 1,
    borderColor: COLORS.vegasGold,
    marginBottom: 15,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  modalButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  modalButtonCancel: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.textSecondary,
  },
  modalButtonSubmit: {
    backgroundColor: COLORS.vegasGold,
  },
  modalButtonText: {
    color: COLORS.darkBg,
    fontWeight: 'bold',
    fontSize: 16,
  },
  modalButtonTextCancel: {
    color: COLORS.textSecondary,
    fontWeight: 'bold',
    fontSize: 16,
  },
});

export default ColorPalettePicker;
