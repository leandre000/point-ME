/**
 * Writes the steps for a real phone in Firebase Test Lab: sign in, describe a problem, see the draft, look at the tabs, stop.
 * It posts nothing, and it does not press buttons by itself afterwards. CODE=... node apps/mobile/e2e/lab.mjs > steps.json
 */
const { CODE } = process.env;
if (!/^\d{6}$/.test(CODE ?? '')) throw new Error('CODE must be the six digits of the test accounts.');
const by = (textRegex) => ({ elementDescriptors: [{ textRegex }] });
const box = { elementDescriptors: [{ className: 'android.widget.EditText' }] };
const wait = (text, seconds = 60) => ({ eventType: 'WAIT_FOR_ELEMENT', delayTime: seconds * 1000, ...by(text) });
const tap = (text) => ({ eventType: 'VIEW_CLICKED', ...by(text) });
const type = (replacementText) => ({ eventType: 'VIEW_TEXT_CHANGED', replacementText, ...box });
const shot = (screenshotName) => ({ eventType: 'TAKE_SCREENSHOT', screenshotName });
const actions = [
  wait('English', 120), shot('start'), tap('English'),
  wait('Test site.*', 120), tap('Email me a code'), wait('We email you a 6-digit code.*'), type('client@pointme.test'), tap('Email address'), tap('Send code'),
  wait('.*6-digit code.*'), type(CODE), tap('Enter your code'), tap('Sign in'),
  wait('I need help'), shot('home'), tap('Get help'),
  wait('Describe it in your own words'), type('My kitchen pipe is leaking'), tap('Describe it in your own words'), tap('Continue'),
  wait('Here is what we understood'), shot('draft'), { eventType: 'TERMINATE_CRAWL' },
];
console.log(JSON.stringify([{ id: 1, crawlStage: 'crawl', maxNumberOfRuns: 1, contextDescriptor: { condition: 'app_under_test_shown' }, actions }]));
