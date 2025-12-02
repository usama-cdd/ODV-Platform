// screens/swag/SwagAdminScreen.jsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { launchImageLibrary, launchCamera } from 'react-native-image-picker';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const VEGAS_GOLD = '#AEA36D';
const COLORS = {
  darkBg: '#000',
  cardBackground: '#1E2132',
  textPrimary: '#FFFFFF',
  textSecondary: '#888888',
  vegasGold: VEGAS_GOLD,
  success: '#4ADE80',
  error: '#EF4444',
};

const CATEGORIES = [
  { id: 'shirts', name: 'Shirts', icon: 'tshirt-crew' },
  { id: 'outerwear', name: 'Outerwear', icon: 'snowflake' },
  { id: 'accessories', name: 'Accessories', icon: 'hat-fedora' },
  { id: 'pants', name: 'Pants', icon: 'human-handsdown' },
];

const SIZE_OPTIONS = {
  shirts: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
  outerwear: ['S', 'M', 'L', 'XL', '2XL'],
  accessories: ['One Size', 'S/M', 'L/XL'],
  pants: ['28', '30', '32', '34', '36', '38', '40', '42'],
};

export default function SwagAdminScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { editItem, addNew } = route.params || {};

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [name, setName] = useState(editItem?.name || '');
  const [description, setDescription] = useState(editItem?.description || '');
  const [price, setPrice] = useState(editItem?.price?.toString() || '');
  const [xpReward, setXpReward] = useState(editItem?.xpReward?.toString() || '');
  const [category, setCategory] = useState(editItem?.category || 'shirts');
  const [selectedSizes, setSelectedSizes] = useState(editItem?.sizes || []);
  const [inventory, setInventory] = useState(editItem?.inventory?.toString() || '0');
  const [featured, setFeatured] = useState(editItem?.featured || false);
  const [productImage, setProductImage] = useState(editItem?.image || null);
  const [modelImage, setModelImage] = useState(editItem?.modelImage || null);

  const handlePickImage = async (type) => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
      });

      if (result.didCancel) {
        return;
      }

      if (result.errorCode) {
        Alert.alert('Error', result.errorMessage || 'Failed to pick image');
        return;
      }

      if (result.assets && result.assets[0]) {
        if (type === 'product') {
          setProductImage(result.assets[0].uri);
        } else {
          setModelImage(result.assets[0].uri);
        }
      }
    } catch (error) {
      logger.error('Error picking image:', error);
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const handleTakePhoto = async (type) => {
    try {
      const result = await launchCamera({
        mediaType: 'photo',
        quality: 0.8,
        includeBase64: false,
        saveToPhotos: true,
      });

      if (result.didCancel) {
        return;
      }

      if (result.errorCode) {
        Alert.alert('Error', result.errorMessage || 'Failed to take photo');
        return;
      }

      if (result.assets && result.assets[0]) {
        if (type === 'product') {
          setProductImage(result.assets[0].uri);
        } else {
          setModelImage(result.assets[0].uri);
        }
      }
    } catch (error) {
      logger.error('Error taking photo:', error);
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const toggleSize = (size) => {
    if (selectedSizes.includes(size)) {
      setSelectedSizes(selectedSizes.filter(s => s !== size));
    } else {
      setSelectedSizes([...selectedSizes, size]);
    }
  };

  const uploadImageToStorage = async (uri, itemId, type) => {
    try {
      // TODO: Implement Supabase Storage upload
      // For now, return the URI as placeholder
      return uri;
    } catch (error) {
      logger.error('Error uploading image:', error);
      throw error;
    }
  };

  const handleSave = async () => {
    try {
      // Validation
      if (!name.trim()) {
        Alert.alert('Validation Error', 'Please enter a product name');
        return;
      }
      if (!price || isNaN(parseFloat(price))) {
        Alert.alert('Validation Error', 'Please enter a valid price');
        return;
      }
      if (selectedSizes.length === 0) {
        Alert.alert('Validation Error', 'Please select at least one size');
        return;
      }

      setSaving(true);

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();

      // TODO: Upload images to Supabase Storage
      let productImageUrl = productImage;
      let modelImageUrl = modelImage;

      // Prepare data for Supabase
      const productData = {
        name: name.trim(),
        description: description.trim(),
        price: parseFloat(price),
        xp_reward: parseInt(xpReward) || 0,
        category,
        available_sizes: selectedSizes,
        stock_count: parseInt(inventory) || 0,
        featured,
        product_image_url: productImageUrl,
        model_image_url: modelImageUrl,
        is_active: true,
      };

      if (editItem) {
        // Update existing item
        const { error } = await supabase
          .from('swag_catalog')
          .update(productData)
          .eq('id', editItem.id);

        if (error) {
          throw error;
        }

        logger.info('Updated product:', editItem.id);
        Alert.alert('Success', 'Product updated successfully!', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      } else {
        // Create new item
        const { error } = await supabase
          .from('swag_catalog')
          .insert({
            ...productData,
            created_by: user?.id,
          });

        if (error) {
          throw error;
        }

        logger.info('Created new product');
        Alert.alert('Success', 'Product created successfully!', [
          { text: 'OK', onPress: () => navigation.goBack() }
        ]);
      }

    } catch (error) {
      logger.error('Error saving product:', error);
      Alert.alert('Error', `Failed to save product: ${error.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Product',
      'Are you sure you want to delete this product? This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Soft delete - set is_active to false
              const { error } = await supabase
                .from('swag_catalog')
                .update({ is_active: false })
                .eq('id', editItem.id);

              if (error) {
                throw error;
              }

              logger.info('Deleted product:', editItem.id);
              Alert.alert('Success', 'Product deleted successfully!', [
                { text: 'OK', onPress: () => navigation.goBack() }
              ]);
            } catch (error) {
              logger.error('Error deleting product:', error);
              Alert.alert('Error', `Failed to delete product: ${error.message}`);
            }
          }
        }
      ]
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>
            {editItem ? 'Edit Product' : 'Add New Product'}
          </Text>
          <Text style={styles.subtitle}>
            Manage swag inventory and settings
          </Text>
        </View>

        {/* Product Image Upload */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Product Photo</Text>
          <View style={styles.imageUploadContainer}>
            {productImage ? (
              <Image source={{ uri: productImage }} style={styles.uploadedImage} />
            ) : (
              <View style={styles.imagePlaceholder}>
                <MaterialCommunityIcons name="image" size={48} color={COLORS.textSecondary} />
                <Text style={styles.placeholderText}>No image selected</Text>
              </View>
            )}
            <View style={styles.imageButtons}>
              <TouchableOpacity
                style={styles.imageButton}
                onPress={() => handlePickImage('product')}
              >
                <MaterialCommunityIcons name="folder-image" size={20} color={COLORS.vegasGold} />
                <Text style={styles.imageButtonText}>Gallery</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.imageButton}
                onPress={() => handleTakePhoto('product')}
              >
                <MaterialCommunityIcons name="camera" size={20} color={COLORS.vegasGold} />
                <Text style={styles.imageButtonText}>Camera</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Model Photo Upload (for featured items) */}
        {featured && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Valet Model Photo (Featured)</Text>
            <View style={styles.imageUploadContainer}>
              {modelImage ? (
                <Image source={{ uri: modelImage }} style={styles.uploadedImage} />
              ) : (
                <View style={styles.imagePlaceholder}>
                  <MaterialCommunityIcons name="account-star" size={48} color={COLORS.textSecondary} />
                  <Text style={styles.placeholderText}>No model photo</Text>
                </View>
              )}
              <View style={styles.imageButtons}>
                <TouchableOpacity
                  style={styles.imageButton}
                  onPress={() => handlePickImage('model')}
                >
                  <MaterialCommunityIcons name="folder-image" size={20} color={COLORS.vegasGold} />
                  <Text style={styles.imageButtonText}>Gallery</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.imageButton}
                  onPress={() => handleTakePhoto('model')}
                >
                  <MaterialCommunityIcons name="camera" size={20} color={COLORS.vegasGold} />
                  <Text style={styles.imageButtonText}>Camera</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Basic Info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Product Details</Text>

          <TextInput
            style={styles.input}
            placeholder="Product Name"
            placeholderTextColor={COLORS.textSecondary}
            value={name}
            onChangeText={setName}
          />

          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Description"
            placeholderTextColor={COLORS.textSecondary}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />

          <View style={styles.row}>
            <View style={styles.halfInput}>
              <Text style={styles.inputLabel}>Price ($)</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                placeholderTextColor={COLORS.textSecondary}
                value={price}
                onChangeText={setPrice}
                keyboardType="decimal-pad"
              />
            </View>

            <View style={styles.halfInput}>
              <Text style={styles.inputLabel}>XP Reward</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                placeholderTextColor={COLORS.textSecondary}
                value={xpReward}
                onChangeText={setXpReward}
                keyboardType="number-pad"
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={styles.halfInput}>
              <Text style={styles.inputLabel}>Inventory</Text>
              <TextInput
                style={styles.input}
                placeholder="0"
                placeholderTextColor={COLORS.textSecondary}
                value={inventory}
                onChangeText={setInventory}
                keyboardType="number-pad"
              />
            </View>

            <View style={styles.halfInput}>
              <Text style={styles.inputLabel}>Featured</Text>
              <View style={styles.switchContainer}>
                <Switch
                  value={featured}
                  onValueChange={setFeatured}
                  trackColor={{ false: COLORS.textSecondary, true: COLORS.vegasGold }}
                  thumbColor={COLORS.textPrimary}
                />
                <Text style={styles.switchLabel}>{featured ? 'Yes' : 'No'}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Category Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Category</Text>
          <View style={styles.categoryGrid}>
            {CATEGORIES.map(cat => (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.categoryButton,
                  category === cat.id && styles.categoryButtonActive
                ]}
                onPress={() => {
                  setCategory(cat.id);
                  setSelectedSizes([]); // Reset sizes when category changes
                }}
              >
                <MaterialCommunityIcons
                  name={cat.icon}
                  size={32}
                  color={category === cat.id ? COLORS.darkBg : COLORS.vegasGold}
                />
                <Text style={[
                  styles.categoryButtonText,
                  category === cat.id && styles.categoryButtonTextActive
                ]}>
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Size Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Available Sizes</Text>
          <View style={styles.sizeGrid}>
            {SIZE_OPTIONS[category]?.map(size => (
              <TouchableOpacity
                key={size}
                style={[
                  styles.sizeButton,
                  selectedSizes.includes(size) && styles.sizeButtonActive
                ]}
                onPress={() => toggleSize(size)}
              >
                <Text style={[
                  styles.sizeButtonText,
                  selectedSizes.includes(size) && styles.sizeButtonTextActive
                ]}>
                  {size}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.darkBg} />
            ) : (
              <>
                <MaterialCommunityIcons name="check" size={20} color={COLORS.darkBg} />
                <Text style={styles.saveButtonText}>Save Product</Text>
              </>
            )}
          </TouchableOpacity>

          {editItem && (
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={handleDelete}
            >
              <MaterialCommunityIcons name="delete" size={20} color={COLORS.error} />
              <Text style={styles.deleteButtonText}>Delete Product</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginBottom: 12,
    letterSpacing: 1,
  },
  imageUploadContainer: {
    alignItems: 'center',
  },
  uploadedImage: {
    width: 200,
    height: 200,
    borderRadius: 8,
    backgroundColor: COLORS.cardBackground,
  },
  imagePlaceholder: {
    width: 200,
    height: 200,
    borderRadius: 8,
    backgroundColor: COLORS.cardBackground,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.textSecondary,
    borderStyle: 'dashed',
  },
  placeholderText: {
    marginTop: 8,
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  imageButtons: {
    flexDirection: 'row',
    marginTop: 12,
    gap: 12,
  },
  imageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 8,
  },
  imageButtonText: {
    color: COLORS.vegasGold,
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    backgroundColor: COLORS.cardBackground,
    color: COLORS.textPrimary,
    padding: 12,
    borderRadius: 8,
    fontSize: 16,
    marginBottom: 12,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  inputLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 6,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfInput: {
    flex: 1,
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    padding: 8,
    borderRadius: 8,
    gap: 8,
  },
  switchLabel: {
    color: COLORS.textPrimary,
    fontSize: 14,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  categoryButton: {
    width: '48%',
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  categoryButtonActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  categoryButtonText: {
    marginTop: 8,
    fontSize: 14,
    color: COLORS.vegasGold,
    fontWeight: '600',
  },
  categoryButtonTextActive: {
    color: COLORS.darkBg,
  },
  sizeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sizeButton: {
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  sizeButtonActive: {
    backgroundColor: COLORS.vegasGold,
    borderColor: COLORS.vegasGold,
  },
  sizeButtonText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  sizeButtonTextActive: {
    color: COLORS.darkBg,
  },
  actionButtons: {
    gap: 12,
    marginTop: 12,
  },
  saveButton: {
    flexDirection: 'row',
    backgroundColor: COLORS.vegasGold,
    padding: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  saveButtonDisabled: {
    opacity: 0.5,
  },
  saveButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  deleteButton: {
    flexDirection: 'row',
    backgroundColor: 'transparent',
    padding: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    borderWidth: 2,
    borderColor: COLORS.error,
  },
  deleteButtonText: {
    color: COLORS.error,
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
});
