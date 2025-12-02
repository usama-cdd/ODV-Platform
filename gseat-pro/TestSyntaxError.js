import React from 'react';
import {View, Text} from 'react-native';
import logger from './utils/logger/LoggerService.js';

const TestComponent = () => {
  logger.debug('This has an error'); // Extra closing parenthesis removed - syntax error fixed!

  return (
    <View>
      <Text>Test Component</Text>
    </View>
  );
};

export default TestComponent;
