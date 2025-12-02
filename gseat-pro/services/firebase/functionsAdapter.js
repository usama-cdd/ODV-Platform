// Functions adapter to migrate from Firebase Functions to Supabase Edge Functions
import { supabase } from '../../src/config/supabase';

const functionsAdapter = () => ({
  httpsCallable: (functionName) => {
    return async (data) => {
      try {
        // Call Supabase Edge Function
        const { data: result, error } = await supabase.functions.invoke(functionName, {
          body: data
        });

        if (error) throw error;

        return { data: result };
      } catch (error) {
        console.error(`Error calling function ${functionName}:`, error);
        throw error;
      }
    };
  }
});

export const getFunctions = () => functionsAdapter();

export const httpsCallable = (functions, functionName) => {
  return functionsAdapter().httpsCallable(functionName);
};

export default functionsAdapter;