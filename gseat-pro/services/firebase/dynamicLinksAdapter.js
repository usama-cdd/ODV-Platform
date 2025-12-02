// Dynamic Links adapter to handle deep linking without Firebase
import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

class DynamicLinksAdapter {
  constructor() {
    this.linkListeners = [];
  }

  // Build a dynamic link
  async buildLink(parameters) {
    const { domainUriPrefix, link, android, ios, navigation, social } = parameters;

    // In production, this would create a short link through a URL shortening service
    // For now, we'll create a mock link
    const baseUrl = domainUriPrefix || 'https://gseat.pro/link';
    const queryParams = new URLSearchParams({
      link: link,
      apn: android?.packageName || 'gseat.pro',
      ibi: ios?.bundleId || 'odv.gseat.app',
      ...navigation
    });

    const fullLink = `${baseUrl}?${queryParams.toString()}`;

    // Store the link for later retrieval
    const links = JSON.parse(await AsyncStorage.getItem('dynamic_links') || '[]');
    links.push({
      url: fullLink,
      created: new Date().toISOString(),
      parameters
    });
    await AsyncStorage.setItem('dynamic_links', JSON.stringify(links));

    return fullLink;
  }

  // Build a short dynamic link
  async buildShortLink(parameters, shortLinkType = 'SHORT') {
    const link = await this.buildLink(parameters);
    // In production, this would use a URL shortening service
    // For now, return a mock shortened version
    return `https://gseat.link/${Math.random().toString(36).substring(7)}`;
  }

  // Get initial link
  async getInitialLink() {
    try {
      const url = await Linking.getInitialURL();
      if (url) {
        return {
          url,
          minimumAppVersion: null,
          utmParameters: {}
        };
      }
    } catch (error) {
      console.error('Error getting initial link:', error);
    }
    return null;
  }

  // Listen for dynamic links
  onLink(callback) {
    const listener = (url) => {
      callback({
        url,
        minimumAppVersion: null,
        utmParameters: {}
      });
    };

    this.linkListeners.push({ callback, listener });
    Linking.addEventListener('url', listener);

    return () => {
      Linking.removeEventListener('url', listener);
      this.linkListeners = this.linkListeners.filter(l => l.callback !== callback);
    };
  }

  // Resolve a short link
  async resolveLink(shortLink) {
    // In production, this would resolve through a URL service
    // For now, return the link as-is
    return {
      url: shortLink,
      minimumAppVersion: null,
      utmParameters: {}
    };
  }
}

const dynamicLinksAdapter = new DynamicLinksAdapter();

export default dynamicLinksAdapter;