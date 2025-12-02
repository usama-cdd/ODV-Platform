/**
 * Temporary Auth Service for GSeat Pro
 * Minimal implementation to get the app running while we build proper Lots services
 * Note: This is a temporary stub - replace with proper Lots-based service
 */

class TemporaryAuthService {
  constructor() {
    this.currentUser = null;
    this.userData = null;
    this.valetProfile = null;
    this.userRole = 'valet';
  }

  /**
   * Get current authenticated user in the format expected by legacy code
   */
  getCurrentUser() {
    // Return a basic structure for now
    return {
      firebaseUser: {
        uid: 'temp-user-123',
        email: 'temp@odv.com',
        displayName: 'Temp User',
      },
      role: this.userRole,
      userData: this.userData,
      valetProfile: this.valetProfile
    };
  }

  /**
   * Get user role
   */
  getUserRole() {
    return this.userRole;
  }

  /**
   * Sign in with email and password
   */
  async signInWithEmail(email, password) {
    // Temporary stub - always return success for development
    return {
      success: true,
      user: {
        id: 'temp-user-123',
        email: email
      }
    };
  }

  /**
   * Sign in with Google
   */
  async signInWithGoogle() {
    return {
      success: false,
      error: 'Google sign in not implemented in temp service'
    };
  }

  /**
   * Sign out
   */
  async signOut() {
    // Temporary stub
    this.currentUser = null;
    return { success: true };
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated() {
    return true; // For development - always return true
  }
}

// Export singleton instance
const tempAuthService = new TemporaryAuthService();
export { tempAuthService as AuthService };
export default tempAuthService;