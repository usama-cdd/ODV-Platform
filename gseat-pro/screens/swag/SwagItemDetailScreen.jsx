// screens/swag/SwagItemDetailScreen.jsx
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Dimensions,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const VEGAS_GOLD = '#AEA36D';
const COLORS = {
  darkBg: '#000',
  cardBackground: '#1E2132',
  textPrimary: '#FFFFFF',
  textSecondary: '#888888',
  vegasGold: VEGAS_GOLD,
  success: '#4ADE80',
};

export default function SwagItemDetailScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const { item, onAddToCart } = route.params || {};

  const [selectedSize, setSelectedSize] = useState(null);

  if (!item) {
    return (
      <View style={styles.errorContainer}>
        <MaterialCommunityIcons name="alert-circle" size={64} color={COLORS.vegasGold} />
        <Text style={styles.errorText}>Item not found</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const handleAddToCart = () => {
    if (!selectedSize) {
      Alert.alert('Select Size', 'Please select a size before adding to cart');
      return;
    }

    if (onAddToCart) {
      // Call the passed onAddToCart with the item
      Alert.alert(
        'Add to Cart',
        `Add ${item.name} (${selectedSize}) to your cart?`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add',
            onPress: () => {
              // Create a cart item with selected size
              const cartItem = { ...item, selectedSize, quantity: 1 };
              Alert.alert(
                'Added to Cart!',
                `${item.name} (${selectedSize}) has been added to your cart.\n\nYou'll earn ${item.xpReward} XP with this purchase!`,
                [
                  { text: 'Continue Shopping', onPress: () => navigation.goBack() },
                  { text: 'View Cart', onPress: () => navigation.navigate('SwagCart', { cart: [cartItem] }) }
                ]
              );
            }
          }
        ]
      );
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backIconButton}
          onPress={() => navigation.goBack()}
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.vegasGold} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Product Details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scrollView}>
        {/* Product Image */}
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: item.image }}
            style={styles.productImage}
            resizeMode="cover"
          />
          {item.featured && (
            <View style={styles.featuredBadge}>
              <Text style={styles.featuredText}>FEATURED</Text>
            </View>
          )}
        </View>

        {/* Product Info */}
        <View style={styles.infoContainer}>
          <Text style={styles.productName}>{item.name}</Text>
          <Text style={styles.productDescription}>{item.description}</Text>

          {/* Price and XP */}
          <View style={styles.priceRow}>
            <Text style={styles.price}>${item.price}</Text>
            <View style={styles.xpBadge}>
              <MaterialCommunityIcons name="star" size={16} color={COLORS.vegasGold} />
              <Text style={styles.xpText}>+{item.xpReward} XP</Text>
            </View>
          </View>

          {/* Size Selection */}
          <View style={styles.sizeSection}>
            <Text style={styles.sectionTitle}>Select Size</Text>
            <View style={styles.sizesContainer}>
              {item.sizes?.map((size) => (
                <TouchableOpacity
                  key={size}
                  style={[
                    styles.sizeButton,
                    selectedSize === size && styles.sizeButtonSelected
                  ]}
                  onPress={() => setSelectedSize(size)}
                >
                  <Text style={[
                    styles.sizeText,
                    selectedSize === size && styles.sizeTextSelected
                  ]}>
                    {size}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Stock Info (if available) */}
          {item.inventory !== undefined && (
            <View style={styles.stockInfo}>
              <MaterialCommunityIcons
                name={item.inventory > 0 ? 'check-circle' : 'alert-circle'}
                size={20}
                color={item.inventory > 0 ? COLORS.success : COLORS.vegasGold}
              />
              <Text style={styles.stockText}>
                {item.inventory > 0
                  ? `${item.inventory} in stock`
                  : 'Out of stock'}
              </Text>
            </View>
          )}

          {/* Product Features */}
          <View style={styles.featuresSection}>
            <Text style={styles.sectionTitle}>Features</Text>
            <View style={styles.featureItem}>
              <MaterialCommunityIcons name="check" size={20} color={COLORS.success} />
              <Text style={styles.featureText}>Official ODV merchandise</Text>
            </View>
            <View style={styles.featureItem}>
              <MaterialCommunityIcons name="check" size={20} color={COLORS.success} />
              <Text style={styles.featureText}>Earn XP with purchase</Text>
            </View>
            <View style={styles.featureItem}>
              <MaterialCommunityIcons name="check" size={20} color={COLORS.success} />
              <Text style={styles.featureText}>Premium quality materials</Text>
            </View>
            <View style={styles.featureItem}>
              <MaterialCommunityIcons name="check" size={20} color={COLORS.success} />
              <Text style={styles.featureText}>Vegas Gold branding</Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Bottom Action Bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.addToCartButton}
          onPress={handleAddToCart}
        >
          <MaterialCommunityIcons name="cart-plus" size={24} color={COLORS.darkBg} />
          <Text style={styles.addToCartText}>ADD TO CART</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  errorContainer: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: COLORS.textPrimary,
    marginTop: 16,
    marginBottom: 24,
  },
  backButton: {
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: COLORS.darkBg,
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  backIconButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.vegasGold,
    letterSpacing: 1,
  },
  scrollView: {
    flex: 1,
  },
  imageContainer: {
    width: '100%',
    height: screenHeight * 0.4,
    backgroundColor: COLORS.cardBackground,
    position: 'relative',
  },
  productImage: {
    width: '100%',
    height: '100%',
  },
  featuredBadge: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  featuredText: {
    color: COLORS.darkBg,
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  infoContainer: {
    padding: 20,
  },
  productName: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  productDescription: {
    fontSize: 16,
    color: COLORS.textSecondary,
    lineHeight: 24,
    marginBottom: 20,
  },
  priceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(174, 163, 109, 0.2)',
  },
  price: {
    fontSize: 32,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  xpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  xpText: {
    fontSize: 16,
    color: COLORS.vegasGold,
    marginLeft: 6,
    fontWeight: '700',
  },
  sizeSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 12,
  },
  sizesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  sizeButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: COLORS.textSecondary,
    backgroundColor: 'transparent',
    minWidth: 60,
    alignItems: 'center',
  },
  sizeButtonSelected: {
    borderColor: COLORS.vegasGold,
    backgroundColor: COLORS.vegasGold,
  },
  sizeText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  sizeTextSelected: {
    color: COLORS.darkBg,
  },
  stockInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    padding: 12,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
  },
  stockText: {
    fontSize: 14,
    color: COLORS.textPrimary,
    marginLeft: 8,
    fontWeight: '600',
  },
  featuresSection: {
    marginTop: 8,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  featureText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginLeft: 12,
  },
  bottomBar: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(174, 163, 109, 0.2)',
    backgroundColor: COLORS.cardBackground,
  },
  addToCartButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.vegasGold,
    paddingVertical: 16,
    borderRadius: 12,
  },
  addToCartText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.darkBg,
    marginLeft: 12,
    letterSpacing: 1,
  },
});

