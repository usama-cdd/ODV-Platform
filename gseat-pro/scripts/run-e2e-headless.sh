#!/bin/bash

###############################################################################
# GSEAT Pro E2E Headless Test Runner
# Runs complete assignment lifecycle tests in headless Android emulator
###############################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}===============================================${NC}"
echo -e "${BLUE}   GSEAT Pro E2E Assignment Lifecycle Tests   ${NC}"
echo -e "${BLUE}===============================================${NC}\n"

# Check if emulator is running
check_emulator() {
    echo -e "${YELLOW}Checking for running emulator...${NC}"
    EMULATOR_RUNNING=$(adb devices | grep "emulator" | wc -l)

    if [ "$EMULATOR_RUNNING" -eq 0 ]; then
        echo -e "${YELLOW}No emulator running. Starting Pixel_3a_API_30_x86...${NC}"
        emulator -avd Pixel_3a_API_30_x86 -no-window -no-audio -no-boot-anim &
        EMULATOR_PID=$!

        # Wait for emulator to boot
        echo -e "${YELLOW}Waiting for emulator to boot...${NC}"
        adb wait-for-device

        # Wait for boot to complete
        while [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" != "1" ]; do
            sleep 2
        done

        echo -e "${GREEN}✓ Emulator booted successfully${NC}\n"
    else
        echo -e "${GREEN}✓ Emulator already running${NC}\n"
    fi
}

# Seed test data
seed_test_data() {
    echo -e "${YELLOW}Seeding test data to Supabase...${NC}"

    if [ -f ".env" ]; then
        export $(cat .env | grep -v '^#' | xargs)
    fi

    node e2e/helpers/seedTestData.js seed

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Test data seeded successfully${NC}\n"
    else
        echo -e "${RED}✗ Failed to seed test data${NC}"
        exit 1
    fi
}

# Build Android APK
build_app() {
    echo -e "${YELLOW}Building Android APK for testing...${NC}"
    npm run test:e2e:build:android

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ App built successfully${NC}\n"
    else
        echo -e "${RED}✗ Build failed${NC}"
        exit 1
    fi
}

# Run E2E tests
run_tests() {
    echo -e "${YELLOW}Running E2E tests...${NC}\n"
    npm run test:e2e:test:android

    TEST_EXIT_CODE=$?

    if [ $TEST_EXIT_CODE -eq 0 ]; then
        echo -e "\n${GREEN}===============================================${NC}"
        echo -e "${GREEN}   ✓ ALL TESTS PASSED                        ${NC}"
        echo -e "${GREEN}===============================================${NC}\n"
    else
        echo -e "\n${RED}===============================================${NC}"
        echo -e "${RED}   ✗ TESTS FAILED                            ${NC}"
        echo -e "${RED}===============================================${NC}\n"
    fi

    return $TEST_EXIT_CODE
}

# Cleanup test data
cleanup() {
    echo -e "${YELLOW}Cleaning up test data...${NC}"
    node e2e/helpers/seedTestData.js cleanup

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Test data cleaned up${NC}\n"
    else
        echo -e "${YELLOW}⚠ Warning: Failed to cleanup test data${NC}\n"
    fi
}

# Stop emulator if we started it
stop_emulator() {
    if [ ! -z "$EMULATOR_PID" ]; then
        echo -e "${YELLOW}Stopping emulator...${NC}"
        kill $EMULATOR_PID 2>/dev/null || true
        echo -e "${GREEN}✓ Emulator stopped${NC}\n"
    fi
}

# Trap to ensure cleanup happens
trap cleanup EXIT
trap stop_emulator EXIT

# Main execution flow
main() {
    # Parse arguments
    SKIP_BUILD=false
    SKIP_SEED=false

    while [[ "$#" -gt 0 ]]; do
        case $1 in
            --skip-build) SKIP_BUILD=true ;;
            --skip-seed) SKIP_SEED=false ;;
            --help)
                echo "Usage: $0 [OPTIONS]"
                echo ""
                echo "Options:"
                echo "  --skip-build    Skip building the APK"
                echo "  --skip-seed     Skip seeding test data"
                echo "  --help          Show this help message"
                exit 0
                ;;
            *) echo "Unknown parameter: $1"; exit 1 ;;
        esac
        shift
    done

    # Execute test flow
    check_emulator

    if [ "$SKIP_SEED" = false ]; then
        seed_test_data
    fi

    if [ "$SKIP_BUILD" = false ]; then
        build_app
    fi

    run_tests
    FINAL_EXIT_CODE=$?

    # Generate test report
    echo -e "${BLUE}Test artifacts saved to:${NC}"
    echo -e "  - ${YELLOW}./artifacts/screenshots/${NC}"
    echo -e "  - ${YELLOW}./artifacts/logs/${NC}"

    exit $FINAL_EXIT_CODE
}

# Run main function
main "$@"
