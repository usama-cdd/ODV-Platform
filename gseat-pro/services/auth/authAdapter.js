// Auth adapter providing Firebase-compatible API backed by Supabase
import { supabase } from '../../utils/supabase.js';

const listeners = new Set();
let subscription = null;

const mapUser = user => {
  if (!user) {
    return null;
  }

  const displayName =
    user.user_metadata?.full_name ||
    user.user_metadata?.display_name ||
    user.user_metadata?.name ||
    user.email ||
    null;
  const photoURL = user.user_metadata?.avatar_url || null;
  const phoneNumber = user.phone || user.user_metadata?.phone || null;

  const firebaseLikeUser = {
    uid: user.id,
    email: user.email,
    emailVerified: !!user.email_confirmed_at,
    displayName,
    photoURL,
    phoneNumber,
    metadata: {
      creationTime: user.created_at,
      lastSignInTime: user.last_sign_in_at || user.created_at,
    },
    providerData: [
      {
        providerId: 'supabase',
        uid: user.id,
        email: user.email,
        displayName,
        photoURL,
        phoneNumber,
      },
    ],
    getIdToken: async () => {
      const {data} = await supabase.auth.getSession();
      return data?.session?.access_token ?? null;
    },
    toJSON: () => ({
      uid: user.id,
      email: user.email,
      displayName,
      photoURL,
      phoneNumber,
    }),
  };

  return firebaseLikeUser;
};

const notifyListeners = authState => {
  listeners.forEach(listener => {
    try {
      listener(authState.currentUser);
    } catch (error) {
      console.warn('authAdapter listener threw', error);
    }
  });
};

const authState = {
  currentUser: null,
  _initialised: false,

  async refreshCurrentUser() {
    try {
      const {data, error} = await supabase.auth.getUser();
      if (error) {
        console.warn('authAdapter refresh failed', error);
      }
      this.currentUser = mapUser(data?.user ?? null);
      notifyListeners(this);
    } catch (error) {
      console.warn('authAdapter refresh threw', error);
    }
  },

  async ensureInitialised() {
    if (this._initialised) {
      return;
    }

    this._initialised = true;

    const {data, error} = await supabase.auth.getUser();
    if (error) {
      // Expected when no user is logged in - not an error condition
      console.debug('[authAdapter] No authenticated user session:', error.message);
    }
    this.currentUser = mapUser(data?.user ?? null);
    notifyListeners(this);

    if (!subscription) {
      const {data: sub} = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT') {
          this.currentUser = null;
        } else {
          this.currentUser = mapUser(session?.user ?? null);
        }
        notifyListeners(this);
      });
      subscription = sub;
    }
  },

  getCurrentUser() {
    return this.currentUser;
  },

  onAuthStateChanged(callback) {
    if (typeof callback !== 'function') {
      return () => undefined;
    }

    // Ensure initialized before adding listener
    this.ensureInitialised().then(() => {
      callback(this.currentUser);
    });

    listeners.add(callback);

    return () => {
      listeners.delete(callback);
    };
  },

  async signInWithIdToken(idToken) {
    await this.ensureInitialised();
    const { data, error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });

    if (error) {
      throw error;
    }

    this.currentUser = mapUser(data?.user ?? null);
    notifyListeners(this);
    return { user: this.currentUser };
  },

  async signOut() {
    await this.ensureInitialised();
    const {error} = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
    this.currentUser = null;
    notifyListeners(this);
  },

  async sendPasswordResetEmail(email, options = {}) {
    await this.ensureInitialised();
    const {error} = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo:
        options?.redirectTo || 'https://app.opendoorvalet.com/reset-password',
    });
    if (error) {
      throw error;
    }
  },
};

// Kick off initialisation eagerly but do not block module load
authState.ensureInitialised().catch(error => {
  console.warn('authAdapter initialisation failed', error);
});

const auth = () => authState;

Object.defineProperty(auth, 'currentUser', {
  get: () => authState.currentUser,
});

auth.getCurrentUser = () => authState.getCurrentUser();
auth.onAuthStateChanged = (...args) => authState.onAuthStateChanged(...args);
auth.signInWithEmailAndPassword = (...args) =>
  authState.signInWithEmailAndPassword(...args);
auth.signInWithIdToken = (...args) => authState.signInWithIdToken(...args);
auth.signOut = () => authState.signOut();
auth.sendPasswordResetEmail = (...args) =>
  authState.sendPasswordResetEmail(...args);
auth.refreshCurrentUser = () => authState.refreshCurrentUser();

authState.auth = auth;

auth.getCurrentUser();

export const db = {
  // Placeholder: legacy code expects firestore-like db object
  // Future work: implement required helpers or migrate to Supabase queries directly
};

export {auth};
export default auth;
