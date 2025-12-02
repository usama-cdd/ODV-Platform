// /services/voice/voiceBrainService.js

import {parseVoiceCommand} from '../../services/voice/voiceParserService';
import {
  fetchUserAssignments,
  fetchUserPayouts,
  fetchSOPs,
  send1099Email,
} from '../../services/voice/firestoreVoiceService';
import {searchKnowledgeBase} from '../../services/voice/knowledgeService';

export const handleVoiceCommand = async transcription => {
  const {intent} = parseVoiceCommand(transcription);

  switch (intent) {
    case 'view_schedule':
      const assignments = await fetchUserAssignments();
      if (assignments.length > 0) {
        return `Your next shift is at ${assignments[0].locationName} starting at ${assignments[0].startTime}.`;
      } else {
        return 'You have no upcoming shifts scheduled.';
      }

    case 'view_payout':
      const payout = await fetchUserPayouts();
      return `Your current balance is $${payout.balance || 0}.`;

    case 'request_1099':
      await send1099Email();
      return 'Your 1099 form has been emailed to you.';

    case 'general_info':
      const match = await searchKnowledgeBase(transcription);
      if (match) {
        return `${match.type.toUpperCase()} - ${match.title}: ${match.content}`;
      } else {
        return "I couldn't find any matching policies, processes, or procedures. Please check the handbook.";
      }

    case 'unknown':
    default:
      return "Sorry, I couldn't understand. Please try asking again about your schedule, payout, or policies.";
  }
};
