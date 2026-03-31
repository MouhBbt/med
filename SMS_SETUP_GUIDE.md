# SMS Setup Guide

## Goal

Use this file in future prompts when you want the assistant to work on SMS sending, appointment reminders, or live modem/API verification.

## Expected SMS behavior

- Send an SMS when a new RDV is created, if SMS is enabled.
- Send a reminder SMS the day before the RDV.
- Normalize Algerian phone numbers before sending.
- Use `0542893268` as the cabinet fallback phone number when cabinet settings are empty.

## What must exist before a live SMS test

- A saved `sms_config` row in the application database.
- A working SMS channel:
  - GSM modem detected on `/dev/ttyUSB*` or `/dev/ttyACM*`, or
  - configured API provider with valid credentials.
- Internet access if the app uses an online SMS API.

## Current troubleshooting checklist

1. Open the app and save the SMS configuration again.
2. Verify the target phone number is stored on the patient.
3. Confirm the reminder scheduler is enabled in the app settings.
4. If using a GSM modem, verify the port exists on the PC.
5. If using an API, verify the token/key and provider URL.
6. Create one RDV for a real patient and confirm the creation SMS is sent.
7. Create one RDV for tomorrow and confirm the reminder job can find it.

## Useful future prompt

```text
Read SMS_SETUP_GUIDE.md and PROMPT_MEMORY.md, inspect the current sms_config and settings in the live app database, verify whether the modem or API is available, and test sending an appointment SMS safely.
```

## Notes

- If live SMS does not send, ask the assistant to report the exact blocker:
  - missing config
  - missing modem
  - invalid API credentials
  - scheduler not running
- Always keep responses with absolute dates when discussing reminders or "tomorrow".
