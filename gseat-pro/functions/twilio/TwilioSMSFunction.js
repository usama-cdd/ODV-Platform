// 📂 Save this file into: /valet-pro/functions/twilio/TwilioSMSFunction.js

const twilio = require('twilio');
const functions = require('firebase-functions');
const logger = functions.logger;

// Lazy initializer to avoid requiring Twilio creds at module load
function getTwilio() {
  const cfg = functions.config().twilio || {};
  const accountSid = cfg.account_sid || process.env.TWILIO_ACCOUNT_SID;
  const authToken = cfg.auth_token || process.env.TWILIO_AUTH_TOKEN;
  const fromPhone = cfg.from_phone || process.env.TWILIO_FROM_PHONE;
  if (!accountSid || !authToken || !fromPhone) {
    throw new Error('Missing Twilio config (twilio.account_sid/auth_token/from_phone)');
  }
  const client = new twilio(accountSid, authToken);
  return { client, fromPhone };
}

/**
 * Cloud Function: sendTicketSMS
 * Sends a valet ticket link to the customer's phone number
 *
 * @param {string} phoneNumber - Customer's phone number
 * @param {string} ticketLink - URL to the digital valet ticket
 * @returns {Promise}
 */
exports.sendTicketSMS = functions.https.onCall(async (data, context) => {
  const {phoneNumber, ticketLink} = data;

  if (!phoneNumber || !ticketLink) {
    throw new functions.https.HttpsError(
      'invalid-argument',
      'Phone number and ticket link are required.',
    );
  }

  try {
    const { client, fromPhone } = getTwilio();
    const message = await client.messages.create({
      body: `🚗 Thank you for using Open Door Valet! Track or request your vehicle here: ${ticketLink}`,
      from: fromPhone,
      to: phoneNumber,
    });

    logger.debug('SMS sent:', message.sid);
    return {success: true, sid: message.sid};
  } catch (error) {
    logger.error('Error sending SMS:', error);
    throw new functions.https.HttpsError(
      'internal',
      'Failed to send SMS ticket link.',
    );
  }
});
