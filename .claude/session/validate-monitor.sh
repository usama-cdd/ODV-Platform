#!/bin/bash

# PROOF Validation Monitor - Continuous monitoring without fixing
# Usage: ./validate-monitor.sh

echo "🔍 Starting PROOF Validation Monitor..."
echo "This will run continuously until all bricks are clean or manually stopped."
echo "Press Ctrl+C to stop"
echo ""

# Set working directory
cd /home/fresh4lyph/odv-platform

# Create necessary directories
mkdir -p .claude/session/locks

# Function to check if a brick is locked
check_lock() {
    local brick=$1
    local lock_file=".claude/session/locks/${brick}.lock"
    
    if [ -f "$lock_file" ]; then
        echo "true"
    else
        echo "false"
    fi
}

# Function to get lock owner
get_lock_owner() {
    local brick=$1
    local lock_file=".claude/session/locks/${brick}.lock"
    
    if [ -f "$lock_file" ]; then
        cat "$lock_file" 2>/dev/null || echo "unknown"
    else
        echo ""
    fi
}

# Function to count errors in output
count_errors() {
    local output="$1"
    echo "$output" | grep -i "error" | wc -l
}

# Main validation loop
iteration=0
while true; do
    iteration=$((iteration + 1))
    timestamp=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
    
    echo -e "\033[2J\033[H"  # Clear screen
    echo "🔍 PROOF VALIDATION MONITOR - Iteration $iteration"
    echo "============================================================"
    echo "Time: $timestamp"
    echo ""
    
    # Initialize counters
    total_bricks=0
    clean_bricks=0
    error_bricks=0
    fixing_bricks=0
    
    # Initialize JSON report
    report_start='{
  "timestamp": "'$timestamp'",
  "iteration": '$iteration',
  "bricks": {'
    
    queue_start='{
  "timestamp": "'$timestamp'",
  "queue": ['
    
    # Arrays for different categories
    clean_list=()
    error_list=()
    fixing_list=()
    queue_entries=()
    
    # Process each brick
    first_brick=true
    for brick_dir in bricksOS/*/; do
        # Skip if not a directory or if it's a file
        if [ ! -d "$brick_dir" ]; then
            continue
        fi
        
        brick=$(basename "$brick_dir")
        
        # Skip special directories
        case "$brick" in
            "scripts"|"docs"|"shared"|"utils"|"core")
                continue
                ;;
        esac
        
        total_bricks=$((total_bricks + 1))
        
        # Check if locked
        is_locked=$(check_lock "$brick")
        lock_owner=""
        if [ "$is_locked" = "true" ]; then
            lock_owner=$(get_lock_owner "$brick")
            fixing_bricks=$((fixing_bricks + 1))
            fixing_list+=("$brick (locked by $lock_owner)")
        else
            # Run syntax check
            if [ -f "scripts/find-syntax-errors.js" ]; then
                syntax_output=$(node scripts/find-syntax-errors.js "bricksOS/$brick" 2>&1)
            else
                syntax_output="No syntax checker found"
            fi
            
            error_count=$(count_errors "$syntax_output")
            
            if [ "$error_count" -eq 0 ]; then
                clean_bricks=$((clean_bricks + 1))
                clean_list+=("$brick")
            else
                error_bricks=$((error_bricks + 1))
                error_list+=("$brick ($error_count errors)")
                
                # Add to priority queue
                priority="low"
                if [ "$error_count" -gt 50 ]; then
                    priority="critical"
                elif [ "$error_count" -gt 20 ]; then
                    priority="high"
                elif [ "$error_count" -gt 10 ]; then
                    priority="medium"
                fi
                
                queue_entries+=('    {
      "brick": "'$brick'",
      "errorCount": '$error_count',
      "priority": "'$priority'"
    }')
            fi
        fi
        
        # Add to JSON report
        if [ "$first_brick" = true ]; then
            first_brick=false
        else
            report_start="$report_start,"
        fi
        
        report_start="$report_start
    \"$brick\": {
      \"status\": \"$([ "$is_locked" = "true" ] && echo "fixing" || ([ "$error_count" -eq 0 ] && echo "clean" || echo "errors"))\",
      \"errorCount\": $([ "$is_locked" = "true" ] && echo "0" || echo "$error_count"),
      \"locked\": $([ "$is_locked" = "true" ] && echo "true" || echo "false"),
      \"lockedBy\": $([ "$is_locked" = "true" ] && echo "\"$lock_owner\"" || echo "null")
    }"
    done
    
    # Display summary
    echo "SUMMARY:"
    echo "✅ Clean: $clean_bricks/$total_bricks"
    echo "❌ Errors: $error_bricks/$total_bricks"
    echo "🔧 Fixing: $fixing_bricks/$total_bricks"
    echo ""
    
    # Display brick status
    echo "BRICK STATUS:"
    
    # Show clean bricks
    for brick in "${clean_list[@]}"; do
        echo "✅ $brick"
    done
    
    # Show fixing bricks
    for brick in "${fixing_list[@]}"; do
        echo "🔧 $brick"
    done
    
    # Show error bricks
    for brick in "${error_list[@]}"; do
        echo "❌ $brick"
    done
    
    # Complete JSON report
    report_end="
  },
  \"summary\": {
    \"total\": $total_bricks,
    \"clean\": $clean_bricks,
    \"errors\": $error_bricks,
    \"fixing\": $fixing_bricks
  }
}"
    
    full_report="$report_start$report_end"
    
    # Save proof-matrix.json
    echo "$full_report" > .claude/session/proof-matrix.json
    
    # Create priority queue JSON
    queue_middle=""
    if [ ${#queue_entries[@]} -gt 0 ]; then
        IFS=$','
        queue_middle="${queue_entries[*]}"
        unset IFS
    fi
    
    # Build in-progress list
    in_progress_entries=()
    for brick in "${fixing_list[@]}"; do
        brick_name=$(echo "$brick" | cut -d' ' -f1)
        owner=$(echo "$brick" | sed 's/.*locked by \(.*\))/\1/')
        in_progress_entries+=('    {
      "brick": "'$brick_name'",
      "lockedBy": "'$owner'"
    }')
    done
    
    in_progress_middle=""
    if [ ${#in_progress_entries[@]} -gt 0 ]; then
        IFS=$','
        in_progress_middle="${in_progress_entries[*]}"
        unset IFS
    fi
    
    # Build completed list
    completed_entries=()
    for brick in "${clean_list[@]}"; do
        completed_entries+=("\"$brick\"")
    done
    
    completed_middle=""
    if [ ${#completed_entries[@]} -gt 0 ]; then
        IFS=$','
        completed_middle="${completed_entries[*]}"
        unset IFS
    fi
    
    queue_full="$queue_start
$queue_middle
  ],
  \"inProgress\": [
$in_progress_middle
  ],
  \"completed\": [
    $completed_middle
  ]
}"
    
    # Save proof-queue.json
    echo "$queue_full" > .claude/session/proof-queue.json
    
    # Check if all clean
    if [ "$error_bricks" -eq 0 ] && [ "$fixing_bricks" -eq 0 ]; then
        echo ""
        echo "🎉 ALL BRICKS ARE CLEAN! Validation complete."
        echo "Total bricks processed: $total_bricks"
        break
    fi
    
    # Show next update info
    echo ""
    echo "Next update in 30 seconds... (Ctrl+C to stop)"
    
    # Wait 30 seconds
    sleep 30
done

echo ""
echo "✅ Validation monitoring stopped."