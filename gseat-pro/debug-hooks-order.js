#!/usr/bin/env node

/**
 * Debug React Hooks Order Issue
 * Analyzes VoiceFooterTrayScreen and LocationContext for hook order violations
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Debugging React Hooks Order Issue');
console.log('=' .repeat(50));

function analyzeHooksInFile(filePath, description) {
  console.log(`\n📄 Analyzing: ${description}`);
  console.log('-'.repeat(40));
  
  if (!fs.existsSync(path.join(__dirname, filePath))) {
    console.log('❌ File not found');
    return;
  }

  try {
    const content = fs.readFileSync(path.join(__dirname, filePath), 'utf8');
    
    // Find all hook calls
    const hookPatterns = [
      /useState\s*\(/g,
      /useEffect\s*\(/g,
      /useContext\s*\(/g,
      /useRef\s*\(/g,
      /useCallback\s*\(/g,
      /useMemo\s*\(/g,
      /useNavigation\s*\(/g,
      /useLocationContext\s*\(/g,
    ];

    const allHooks = [];
    
    hookPatterns.forEach(pattern => {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const lines = content.substring(0, match.index).split('\n');
        const lineNumber = lines.length;
        const hookName = match[0].replace(/\s*\($/, '');
        allHooks.push({ hook: hookName, line: lineNumber });
      }
    });

    // Sort by line number
    allHooks.sort((a, b) => a.line - b.line);

    console.log('📋 Hook Call Order:');
    allHooks.forEach((hook, index) => {
      console.log(`   ${index + 1}. ${hook.hook} (line ${hook.line})`);
    });

    // Check for potential issues
    const issues = [];
    
    // Look for hooks inside conditions or loops
    const conditionalPatterns = [
      /if\s*\([^)]*\)\s*{[^}]*use\w+/g,
      /for\s*\([^)]*\)\s*{[^}]*use\w+/g,
      /while\s*\([^)]*\)\s*{[^}]*use\w+/g,
    ];

    conditionalPatterns.forEach(pattern => {
      if (pattern.test(content)) {
        issues.push('Potential conditional hook usage detected');
      }
    });

    // Look for early returns before hooks
    const earlyReturnPattern = /return\s+[^;]+;[\s\S]*use\w+/g;
    if (earlyReturnPattern.test(content)) {
      issues.push('Potential early return before hooks');
    }

    if (issues.length > 0) {
      console.log('\n⚠️ Potential Issues:');
      issues.forEach(issue => console.log(`   - ${issue}`));
    } else {
      console.log('\n✅ No obvious hook order issues detected');
    }

  } catch (error) {
    console.log(`❌ Error analyzing file: ${error.message}`);
  }
}

function checkLocationContextSetup() {
  console.log('\n🌍 Location Context Setup:');
  console.log('-'.repeat(40));

  // Check if LocationProvider is in App.js
  const appPath = path.join(__dirname, 'App.js');
  if (fs.existsSync(appPath)) {
    const appContent = fs.readFileSync(appPath, 'utf8');
    const hasLocationProvider = appContent.includes('<LocationProvider>');
    const hasLocationImport = appContent.includes('LocationProvider');
    
    console.log(`${hasLocationImport ? '✅' : '❌'} LocationProvider imported`);
    console.log(`${hasLocationProvider ? '✅' : '❌'} LocationProvider wrapping app`);
  }

  // Check LocationContext structure
  const contextPath = path.join(__dirname, 'contexts/LocationContext.js');
  if (fs.existsSync(contextPath)) {
    const contextContent = fs.readFileSync(contextPath, 'utf8');
    const hasDefaultValue = contextContent.includes('createContext({');
    const hasErrorHandling = contextContent.includes('context === undefined');
    
    console.log(`${hasDefaultValue ? '✅' : '❌'} Context has default values`);
    console.log(`${hasErrorHandling ? '✅' : '❌'} Context has error handling`);
  }
}

function generateFixSuggestions() {
  console.log('\n🔧 Fix Suggestions:');
  console.log('-'.repeat(40));

  console.log('1. ✅ Added default values to LocationContext');
  console.log('2. ✅ Simplified useLocationContext hook');
  console.log('3. ✅ Made VoiceFooterTrayScreen hook usage more defensive');
  
  console.log('\n📱 Next Steps:');
  console.log('1. Restart Metro bundler: npm start --reset-cache');
  console.log('2. Rebuild app: npm run android or npm run ios');
  console.log('3. Test the voice footer tray functionality');
  console.log('4. Check if hooks order error is resolved');
  
  console.log('\n🔍 If error persists, check for:');
  console.log('   • Conditional hook calls in child components');
  console.log('   • Dynamic imports that might affect hook order');
  console.log('   • State updates that cause component re-renders');
  console.log('   • Navigation state changes affecting component lifecycle');
}

// Run analysis
console.log('Starting React Hooks order analysis...\n');

analyzeHooksInFile(
  'screens/voice/VoiceFooterTrayScreen.jsx',
  'VoiceFooterTrayScreen (Main Component)'
);

analyzeHooksInFile(
  'contexts/LocationContext.js',
  'LocationContext (Context Provider)'
);

checkLocationContextSetup();
generateFixSuggestions();

console.log('\n' + '='.repeat(50));
console.log('🔍 Hooks Order Analysis Complete!');
console.log('\n💡 The fixes applied should resolve the hooks order violation.');
console.log('   Restart the app and test the voice footer tray functionality.');
