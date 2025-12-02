// screens/swag/SwagShopScreen.jsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  Alert,
  Dimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { supabase } from '../../utils/supabase';
import logger from '../../utils/logger/LoggerService';

const { width: screenWidth } = Dimensions.get('window');
const CARD_WIDTH = (screenWidth - 48) / 2; // 2 columns with padding

const VEGAS_GOLD = '#AEA36D';
const COLORS = {
  darkBg: '#000',
  cardBackground: '#1E2132',
  textPrimary: '#FFFFFF',
  textSecondary: '#888888',
  vegasGold: VEGAS_GOLD,
  success: '#4ADE80',
  warning: '#F59E0B',
  error: '#EF4444',
};

// Mock merchandise data - will be replaced with Supabase data
const mockMerchandise = [
  {
    id: '1',
    name: 'ODV Elite Polo',
    description: 'Professional black polo with Vegas Gold embroidered logo',
    price: 45,
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    image: 'https://via.placeholder.com/200x200/000000/AEA36D?text=ODV+Polo',
    category: 'shirts',
    featured: true,
    xpReward: 50,
  },
  {
    id: '2',
    name: 'ODV Performance T-Shirt',
    description: 'Moisture-wicking athletic tee for those hot parking days',
    price: 28,
    sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
    image: 'https://via.placeholder.com/200x200/000000/AEA36D?text=ODV+Tee',
    category: 'shirts',
    xpReward: 30,
  },
  {
    id: '3',
    name: 'ODV Flex Hat',
    description: 'Flexfit cap with embroidered Vegas Gold logo',
    price: 32,
    sizes: ['S/M', 'L/XL'],
    image: 'https://via.placeholder.com/200x200/000000/AEA36D?text=ODV+Hat',
    category: 'accessories',
    featured: true,
    xpReward: 25,
  },
  {
    id: '4',
    name: 'ODV All-Weather Jacket',
    description: 'Water-resistant jacket for any weather conditions',
    price: 85,
    sizes: ['S', 'M', 'L', 'XL', '2XL'],
    image: 'https://via.placeholder.com/200x200/000000/AEA36D?text=ODV+Jacket',
    category: 'outerwear',
    xpReward: 75,
  },
  {
    id: '5',
    name: 'ODV Beanie',
    description: 'Keep warm in style with Vegas Gold accents',
    price: 22,
    sizes: ['One Size'],
    image: 'https://via.placeholder.com/200x200/000000/AEA36D?text=ODV+Beanie',
    category: 'accessories',
    xpReward: 20,
  },
  {
    id: '6',
    name: 'ODV Cargo Pants',
    description: 'Durable work pants with multiple pockets',
    price: 55,
    sizes: ['28', '30', '32', '34', '36', '38', '40'],
    image: 'https://via.placeholder.com/200x200/000000/AEA36D?text=ODV+Pants',
    category: 'pants',
    xpReward: 40,
  },
];

const categories = [
  { id: 'all', name: 'All', icon: 'view-grid' },
  { id: 'shirts', name: 'Shirts', icon: 'tshirt-crew' },
  { id: 'outerwear', name: 'Outerwear', icon: 'snowflake' },
  { id: 'accessories', name: 'Accessories', icon: 'hat-fedora' },
  { id: 'pants', name: 'Pants', icon: 'human-handsdown' },
];

export default function SwagShopScreen() {
  const navigation = useNavigation();
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [merchandise, setMerchandise] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [cart, setCart] = useState([]);
  const [userBalance, setUserBalance] = useState(0);
  const [isSwagBoss, setIsSwagBoss] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        Alert.alert('Error', 'Please log in to access the swag shop');
        navigation.goBack();
        return;
      }

      // Get user's wallet balance
      const { data: walletData } = await supabase
        .from('wallet_transactions')
        .select('amount')
        .eq('valet_id', user.id)
        .eq('status', 'completed');

      const balance = walletData?.reduce((sum, tx) => sum + (tx.amount || 0), 0) || 0;
      setUserBalance(balance);

      // Check if user has swag-boss badge
      const { data: badgeData } = await supabase
        .from('badge_definitions')
        .select('id')
        .eq('badge_type', 'swag-boss')
        .eq('is_active', true)
        .single();

      if (badgeData) {
        // Check if user has this badge assigned
        const { data: userBadges } = await supabase
          .from('valet_badges')
          .select('badge_id')
          .eq('valet_id', user.id)
          .eq('badge_id', badgeData.id);

        setIsSwagBoss(userBadges && userBadges.length > 0);
      }

      // Get swag catalog from Supabase
      const { data: catalogData, error: catalogError } = await supabase
        .from('swag_catalog')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (catalogError) {
        logger.error('Error fetching swag catalog:', catalogError);
        // Fall back to mock data if database fails
        setMerchandise(mockMerchandise);
      } else {
        // Transform database records to match UI format
        const transformedCatalog = catalogData.map(item => ({
          id: item.id,
          name: item.name,
          description: item.description || '',
          price: parseFloat(item.price) || 0,
          sizes: item.available_sizes || [],
          image: item.product_image_url || 'https://via.placeholder.com/200x200/000000/AEA36D?text=ODV',
          modelImage: item.model_image_url,
          category: item.category,
          featured: item.featured || false,
          xpReward: item.xp_reward || 0,
          inventory: item.stock_count || 0,
        }));

        setMerchandise(transformedCatalog.length > 0 ? transformedCatalog : mockMerchandise);
      }

      // Load cart from AsyncStorage or Supabase
      // TODO: Implement cart persistence

    } catch (error) {
      logger.error('Error loading swag shop data:', error);
      Alert.alert('Error', 'Failed to load merchandise');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleAddToCart = (item) => {
    Alert.alert(
      'Select Size',
      'Choose your size:',
      item.sizes.map(size => ({
        text: size,
        onPress: () => {
          const cartItem = { ...item, selectedSize: size, quantity: 1 };
          setCart([...cart, cartItem]);
          Alert.alert(
            'Added to Cart!',
            `${item.name} (${size}) has been added to your cart.\n\nYou'll earn ${item.xpReward} XP with this purchase!`,
            [{ text: 'Continue Shopping' }, { text: 'View Cart', onPress: () => navigation.navigate('SwagCart', { cart }) }]
          );
        }
      })),
      { cancelable: true }
    );
  };

  const handleItemPress = (item) => {
    navigation.navigate('SwagItemDetail', {
      item,
      onAddToCart: handleAddToCart,
    });
  };

  const filteredMerchandise = selectedCategory === 'all'
    ? merchandise
    : merchandise.filter(item => item.category === selectedCategory);

  const featuredItems = merchandise.filter(item => item.featured);

  const renderMerchandiseItem = (item) => (
    <TouchableOpacity
      key={item.id}
      style={styles.itemCard}
      onPress={() => handleItemPress(item)}
    >
      {item.featured && (
        <View style={styles.featuredBadge}>
          <Text style={styles.featuredText}>FEATURED</Text>
        </View>
      )}

      {isSwagBoss && (
        <TouchableOpacity
          style={styles.editBadge}
          onPress={() => navigation.navigate('SwagAdmin', { editItem: item })}
        >
          <MaterialCommunityIcons name="pencil" size={14} color={COLORS.darkBg} />
        </TouchableOpacity>
      )}

      <Image source={{ uri: item.image }} style={styles.itemImage} />

      <View style={styles.xpBadge}>
        <MaterialCommunityIcons name="star" size={10} color={COLORS.vegasGold} />
        <Text style={styles.xpText}>+{item.xpReward}</Text>
      </View>

      {isSwagBoss && (
        <View style={styles.inventoryBadge}>
          <Text style={styles.inventoryText}>Stock: {item.inventory || 0}</Text>
        </View>
      )}

      <View style={styles.itemInfo}>
        <Text style={styles.itemName} numberOfLines={2}>{item.name}</Text>
        <Text style={styles.itemDescription} numberOfLines={2}>{item.description}</Text>

        <View style={styles.itemFooter}>
          <Text style={styles.itemPrice}>${item.price}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.buyButton}
        onPress={() => handleAddToCart(item)}
      >
        <Text style={styles.buyButtonText}>BUY</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.vegasGold} />
        <Text style={styles.loadingText}>Loading ODV merchandise...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          {/* Left Spacer */}
          <View style={{ width: 112 }} />

          {/* Center: Logo */}
          <View style={styles.headerCenter}>
            <Image
              source={require('../../assets/images/odv-logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          {/* Right: Balance/Cart stacked + Icons */}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            {/* Balance and Cart Total stacked */}
            <View style={styles.balanceCartStack}>
              <View style={styles.balanceContainer}>
                <MaterialCommunityIcons name="wallet" size={14} color={COLORS.vegasGold} />
                <Text style={styles.balanceText}>${userBalance.toFixed(2)}</Text>
              </View>

              {cart.length > 0 && (
                <View style={styles.cartTotalContainer}>
                  <Text style={styles.cartTotalAmount}>
                    ${cart.reduce((sum, item) => sum + item.price, 0).toFixed(2)}
                  </Text>
                </View>
              )}
            </View>

            {/* Icons */}
            {isSwagBoss && (
              <TouchableOpacity
                style={styles.adminButton}
                onPress={() => navigation.navigate('SwagAdmin')}
              >
                <MaterialCommunityIcons name="cog" size={22} color={COLORS.vegasGold} />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={styles.cartButton}
              onPress={() => navigation.navigate('SwagCart', { cart })}
            >
              <MaterialCommunityIcons name="cart" size={22} color={COLORS.vegasGold} />
              {cart.length > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{cart.length}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Featured Items Scrolling Banner */}
      {featuredItems.length > 0 && (
        <View style={styles.featuredBanner}>
          <Text style={styles.featuredBannerTitle}>✨ FEATURED</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.featuredScroll}
            contentContainerStyle={styles.featuredScrollContent}
          >
            {featuredItems.map(item => (
              <TouchableOpacity
                key={item.id}
                style={styles.featuredCard}
                onPress={() => handleItemPress(item)}
              >
                <Image source={{ uri: item.image }} style={styles.featuredImage} />
                <View style={styles.featuredInfo}>
                  <Text style={styles.featuredName} numberOfLines={1}>{item.name}</Text>
                  <Text style={styles.featuredPrice}>${item.price}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Categories */}
      <ScrollView 
        horizontal 
        showsHorizontalScrollIndicator={false}
        style={styles.categoriesContainer}
        contentContainerStyle={styles.categoriesContent}
      >
        {categories.map(category => (
          <TouchableOpacity
            key={category.id}
            style={[
              styles.categoryButton,
              selectedCategory === category.id && styles.categoryButtonActive
            ]}
            onPress={() => setSelectedCategory(category.id)}
          >
            <MaterialCommunityIcons
              name={category.icon}
              size={24}
              color={selectedCategory === category.id ? COLORS.darkBg : COLORS.vegasGold}
            />
            <Text style={[
              styles.categoryText,
              selectedCategory === category.id && styles.categoryTextActive
            ]}>
              {category.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Merchandise Grid */}
      <ScrollView
        style={styles.merchandiseContainer}
        contentContainerStyle={styles.merchandiseContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.vegasGold}
          />
        }
      >
        <View style={styles.itemsGrid}>
          {filteredMerchandise.map(renderMerchandiseItem)}
        </View>

        {/* Promo Banner */}
        <View style={styles.promoBanner}>
          <MaterialCommunityIcons name="sale" size={32} color={COLORS.vegasGold} />
          <View style={styles.promoContent}>
            <Text style={styles.promoTitle}>Earn XP with Every Purchase!</Text>
            <Text style={styles.promoText}>
              Show your ODV pride and level up at the same time
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Floating Add Button for Swag Boss */}
      {isSwagBoss && (
        <TouchableOpacity
          style={styles.floatingAddButton}
          onPress={() => navigation.navigate('SwagAdmin', { addNew: true })}
        >
          <MaterialCommunityIcons name="plus" size={28} color={COLORS.darkBg} />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.darkBg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 12,
  },
  header: {
    padding: 10,
    paddingTop: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logo: {
    width: 112,
    height: 49, // Maintains 660:288 aspect ratio
    marginBottom: 4,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'Rokkitt-Regular',
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
    letterSpacing: 3,
  },
  balanceCartStack: {
    gap: 4,
  },
  balanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  balanceText: {
    color: COLORS.textPrimary,
    marginLeft: 4,
    fontSize: 11,
    fontWeight: '600',
  },
  cartTotalContainer: {
    backgroundColor: COLORS.cardBackground,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    alignItems: 'center',
  },
  cartTotalAmount: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.vegasGold,
  },
  adminButton: {
    padding: 4,
  },
  cartButton: {
    position: 'relative',
    padding: 8,
  },
  cartBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: COLORS.vegasGold,
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cartBadgeText: {
    color: COLORS.darkBg,
    fontSize: 10,
    fontWeight: 'bold',
  },
  featuredBanner: {
    backgroundColor: COLORS.cardBackground,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  featuredBannerTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.vegasGold,
    letterSpacing: 1.5,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  featuredScroll: {
    maxHeight: 140,
  },
  featuredScrollContent: {
    paddingHorizontal: 16,
    gap: 12,
  },
  featuredCard: {
    width: 110,
    backgroundColor: '#000',
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.vegasGold,
  },
  featuredImage: {
    width: '100%',
    height: 80,
  },
  featuredInfo: {
    padding: 8,
    alignItems: 'center',
  },
  featuredName: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 4,
  },
  featuredPrice: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  categoriesContainer: {
    maxHeight: 80,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(174, 163, 109, 0.2)',
  },
  categoriesContent: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  categoryButton: {
    alignItems: 'center',
    marginRight: 20,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  categoryButtonActive: {
    backgroundColor: COLORS.vegasGold,
  },
  categoryText: {
    color: COLORS.vegasGold,
    fontSize: 12,
    marginTop: 4,
  },
  categoryTextActive: {
    color: COLORS.darkBg,
    fontWeight: '600',
  },
  merchandiseContainer: {
    flex: 1,
  },
  merchandiseContent: {
    padding: 16,
  },
  itemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  itemCard: {
    width: CARD_WIDTH,
    backgroundColor: COLORS.cardBackground,
    borderRadius: 8,
    marginBottom: 16,
    marginTop: 24, // Space for popped-out image
    overflow: 'visible', // Allow image to extend above card
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  featuredBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    zIndex: 1,
  },
  featuredText: {
    color: COLORS.darkBg,
    fontSize: 10,
    fontWeight: 'bold',
  },
  editBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: COLORS.vegasGold,
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  inventoryBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    zIndex: 1,
  },
  inventoryText: {
    fontSize: 9,
    color: COLORS.vegasGold,
    fontWeight: '700',
  },
  itemImage: {
    width: '100%',
    height: CARD_WIDTH,
    backgroundColor: '#000',
    borderRadius: 8,
    marginTop: -32, // Pop image up above card
    borderWidth: 2,
    borderColor: COLORS.cardBackground,
  },
  itemInfo: {
    padding: 12,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  itemDescription: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemPrice: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.vegasGold,
  },
  xpBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    zIndex: 1,
  },
  xpText: {
    fontSize: 10,
    color: COLORS.vegasGold,
    marginLeft: 2,
    fontWeight: '700',
  },
  buyButton: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    backgroundColor: COLORS.vegasGold,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buyButtonText: {
    fontFamily: 'Rokkitt-Regular',
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.darkBg,
    letterSpacing: 2,
  },
  promoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBackground,
    padding: 16,
    borderRadius: 8,
    marginTop: 16,
  },
  promoContent: {
    flex: 1,
    marginLeft: 12,
  },
  promoTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.vegasGold,
    marginBottom: 4,
  },
  promoText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  floatingAddButton: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.vegasGold,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: COLORS.vegasGold,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
});