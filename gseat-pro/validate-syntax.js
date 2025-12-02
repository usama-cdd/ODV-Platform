#!/usr/bin/env node

/**
 * Validate JavaScript/JSX Syntax
 * Quick syntax check for VoiceFooterTrayScreen
 */

const fs = require('fs');
const path = require('path');

console.log('🔍 Validating VoiceFooterTrayScreen Syntax');
console.log('=' .repeat(50));

function validateSyntax() {
  const filePath = path.join(__dirname, 'screens/voice/VoiceFooterTrayScreen.jsx');
  
  if (!fs.existsSync(filePath)) {
    console.log('❌ File not found');
    return false;
  }

  try {
    const content = fs.readFileSync(filePath, 'utf8');
    
    // Basic syntax checks
    const checks = [
      {
        name: 'React.memo opening',
        pattern: /React\.memo\(\(\{/,
        required: true
      },
      {
        name: 'React.memo closing',
        pattern: /\}\)\);$/m,
        required: true
      },
      {
        name: 'Component export',
        pattern: /export default VoiceFooterTrayScreen/,
        required: true
      },
      {
        name: 'StyleSheet.create',
        pattern: /StyleSheet\.create\(/,
        required: true
      },
      {
        name: 'Balanced braces',
        test: () => {
          const openBraces = (content.match(/\{/g) || []).length;
          const closeBraces = (content.match(/\}/g) || []).length;
          return openBraces === closeBraces;
        },
        required: true
      },
      {
        name: 'Balanced parentheses',
        test: () => {
          const openParens = (content.match(/\(/g) || []).length;
          const closeParens = (content.match(/\)/g) || []).length;
          return openParens === closeParens;
        },
        required: true
      }
    ];

    console.log('📋 Syntax Validation:');
    let allPassed = true;
    
    checks.forEach(check => {
      let passed = false;
      
      if (check.pattern) {
        passed = check.pattern.test(content);
      } else if (check.test) {
        passed = check.test();
      }
      
      const status = passed ? '✅' : '❌';
      console.log(`   ${status} ${check.name}`);
      
      if (!passed && check.required) {
        allPassed = false;
      }
    });

    // Check for common syntax issues
    const issues = [];
    
    if (content.includes('};')) {
      const componentEnd = content.lastIndexOf('};');
      const memoEnd = content.lastIndexOf('});');
      if (componentEnd > memoEnd) {
        issues.push('Component ends with }; instead of })');
      }
    }

    if (issues.length > 0) {
      console.log('\n⚠️ Potential Issues:');
      issues.forEach(issue => console.log(`   - ${issue}`));
      allPassed = false;
    }

    if (allPassed) {
      console.log('\n✅ All syntax checks passed!');
      console.log('🚀 File should compile without errors');
    } else {
      console.log('\n❌ Syntax issues detected');
      console.log('🔧 Please fix the issues above');
    }

    return allPassed;

  } catch (error) {
    console.log(`❌ Error reading file: ${error.message}`);
    return false;
  }
}

function checkFileStructure() {
  console.log('\n📁 File Structure Check:');
  console.log('-'.repeat(40));

  const filePath = path.join(__dirname, 'screens/voice/VoiceFooterTrayScreen.jsx');
  
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split('\n');
    
    console.log(`📄 Total lines: ${lines.length}`);
    console.log(`📦 File size: ${(content.length / 1024).toFixed(1)}KB`);
    
    // Check for key sections
    const sections = [
      { name: 'Imports', pattern: /^import/ },
      { name: 'Constants', pattern: /^const.*=/ },
      { name: 'Component', pattern: /React\.memo/ },
      { name: 'Styles', pattern: /StyleSheet\.create/ },
      { name: 'Export', pattern: /^export default/ }
    ];

    sections.forEach(section => {
      const found = lines.some(line => section.pattern.test(line.trim()));
      console.log(`${found ? '✅' : '❌'} ${section.name} section`);
    });

  } catch (error) {
    console.log(`❌ Error analyzing structure: ${error.message}`);
  }
}

// Run validation
console.log('Starting syntax validation...\n');

const isValid = validateSyntax();
checkFileStructure();

console.log('\n' + '='.repeat(50));
if (isValid) {
  console.log('✅ VoiceFooterTrayScreen syntax is valid!');
  console.log('🚀 Ready to test the drag functionality');
} else {
  console.log('❌ Syntax errors found - please fix before testing');
}

process.exit(isValid ? 0 : 1);
