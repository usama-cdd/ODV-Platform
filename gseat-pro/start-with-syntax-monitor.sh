#!/bin/bash
# Start Metro bundler with syntax error monitoring

echo "🚀 Starting Metro bundler with Syntax Error Monitor"
echo "===================================================="
echo ""
echo "This will:"
echo "  1. Start Metro bundler for your React Native app"
echo "  2. Monitor for syntax errors"
echo "  3. Automatically create fix tasks for the SyntaxFixer agent"
echo ""
echo "Make sure the SyntaxFixer agent is running:"
echo "  python ../agents/start_syntax_fixer.py"
echo ""
echo "Starting in 3 seconds..."
sleep 3

# Start Metro and pipe to syntax monitor
npm start 2>&1 | python ../scripts/utilities/syntax_error_monitor.py