// Plays the other person through the API while Maestro drives the phone. STEP says what they do next.
function call(token, method, path, body) {
  var headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = 'Bearer ' + token;
  var r = http.request(API_URL + '/v1' + path, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error(STEP + ': ' + method + ' ' + path + ' answered ' + r.status);
  return r.body ? json(r.body) : null;
}
function signIn(email) {
  call(null, 'POST', '/auth/otp', { email: email });
  return call(null, 'POST', '/auth/verify', { email: email, code: CODE }).accessToken;
}
function pay(token) {
  if (!call(token, 'GET', '/me').needsPlan) return;
  call(token, 'POST', '/billing/payments/' + call(token, 'POST', '/billing/checkout', { plan: 'weekly' }).id + '/confirm', {});
}
function wait(seconds) { var end = Date.now() + seconds * 1000; while (Date.now() < end) { /* waits */ } }
var place = { lat: -1.9366, lng: 30.1301 };
var KITCHEN = 'My kitchen pipe is leaking';
var TAP = 'Bathroom tap is broken';
var AGAIN = 'Fit a new kitchen tap';
var VOICE = 'Plumbing: voice note';
var steps = {
  prepare: function () { pay(signIn('worker@pointme.test')); output.rival = signIn('worker2@pointme.test'); pay(output.rival); },
  rivalOffers: function () {
    var jobs = call(output.rival, 'GET', '/jobs/nearby?lat=' + place.lat + '&lng=' + place.lng + '&radiusKm=5');
    var job = jobs.filter(function (j) { return j.title === KITCHEN; })[0];
    output.job = job.id;
    call(output.rival, 'POST', '/jobs/' + job.id + '/offers', { price: 7000, materials: 2000, etaMinutes: 30, message: 'I have the parts' });
  },
  rivalReplies: function () {
    var got = call(output.rival, 'GET', '/jobs/' + output.job + '/messages');
    if (!got.some(function (m) { return m.body.indexOf('Are you coming') === 0; })) throw new Error('The message did not arrive');
    call(output.rival, 'POST', '/jobs/' + output.job + '/messages', { body: 'On my way now' });
  },
  rivalDone: function () { call(output.rival, 'POST', '/jobs/' + output.job + '/done', {}); },
  // The worker who was asked by name must see it, with the day the client chose.
  rivalWasAsked: function () {
    var job = call(output.rival, 'GET', '/jobs/nearby?lat=' + place.lat + '&lng=' + place.lng + '&radiusKm=5')[0];
    if (!job || job.title !== AGAIN || !job.askedForMe || !job.startsAt) throw new Error('The worker was not asked first');
  },
  clientPosts: function () {
    output.client = signIn('client@pointme.test');
    // A new account has no number yet, and posting needs one.
    if (!call(output.client, 'GET', '/me').contactPhone) call(output.client, 'PATCH', '/me', { contactPhone: '0780000002' });
    // A run that was cut off leaves its job behind.
    call(output.client, 'GET', '/jobs/mine').forEach(function (j) {
      if (j.role === 'client' && [KITCHEN, TAP, AGAIN, VOICE].indexOf(j.title) >= 0 && (j.status === 'open' || j.status === 'matched')) call(output.client, 'POST', '/jobs/' + j.id + '/cancel', {});
    });
    output.job = call(output.client, 'POST', '/jobs', { category: 'plumbing', title: TAP, suggestedPrice: 6000, urgency: 'today', area: 'Kimironko', requestKey: 'e0000000-0000-4000-8000-' + String(Date.now()).slice(-12), lat: place.lat, lng: place.lng }).id;
  },
  // The recording made on the phone reached the server, and a worker nearby can load it.
  rivalHears: function () {
    var token = signIn('worker2@pointme.test');
    var job = call(token, 'GET', '/jobs/nearby?lat=' + place.lat + '&lng=' + place.lng + '&radiusKm=5').filter(function (j) { return j.title === VOICE; })[0];
    if (!job || !job.voice || job.voice.type !== 'm4a' || job.voice.seconds < 1) throw new Error('No voice note on the job');
    var r = http.request(API_URL + '/v1/jobs/' + job.id + '/voice', { method: 'GET', headers: { authorization: 'Bearer ' + token } });
    if (!r.ok || r.body.length < 500) throw new Error('The voice note did not load: ' + r.status);
  },
  clientAccepts: function () { call(output.client, 'POST', '/jobs/' + output.job + '/offers/' + call(output.client, 'GET', '/jobs/' + output.job).offers[0].id + '/accept', {}); },
  // Someone without an account asks for help, so staff have something to answer on the phone.
  visitorAsks: function () { call(null, 'POST', '/support', { topic: 'other', message: 'Phone journey, a question for staff', email: 'worker2@pointme.test', locale: 'en', requestKey: '00000000-0000-4000-8000-' + String(Date.now()).slice(-12) }); },
  staffAnswers: function () {
    output.staff = signIn('staff@pointme.test');
    var ticket = call(output.staff, 'GET', '/admin/support?status=new').filter(function (x) { return x.email === 'client@pointme.test'; })[0];
    if (!ticket) throw new Error('The request did not arrive');
    call(output.staff, 'POST', '/admin/support/' + ticket.id + '/reply', { body: 'This is a test answer.' });
    call(output.staff, 'POST', '/admin/support/' + ticket.id + '/status', { status: 'solved', reason: 'Phone journey' });
  },
  // One code a minute for each address, and the phone has just used one for this client.
  matchedJob: function () {
    while (Date.now() < output.signedInAt + 65000) { /* waits */ }
    steps.clientPosts();
    var worker = signIn('worker2@pointme.test');
    output.rival = worker;
    pay(worker);
    call(worker, 'POST', '/jobs/' + output.job + '/offers', { price: 6000, etaMinutes: 30 });
    steps.clientAccepts();
  },
  staffResolves: function () {
    var report = call(output.staff, 'GET', '/admin/reports').filter(function (x) { return x.jobId === output.job; })[0];
    if (!report) throw new Error('The report did not arrive');
    call(output.staff, 'POST', '/admin/reports/' + report.id + '/resolve', { note: 'Phone journey, test accounts', outcome: 'cancelled' });
  },
  rivalWrites: function () {
    call(output.rival, 'POST', '/jobs/' + output.job + '/messages', { body: 'Words for the chat only' });
    wait(6); // The app hears about it and sets the alert.
  },
  alertShown: function () { wait(32); },
  // See scripts/phone-keys.mjs. The lock screen must really be there, or the test proves nothing.
  phoneSleeps: function () { if (!http.get('http://127.0.0.1:4555/sleep').ok) throw new Error('The phone did not go to sleep'); },
  phoneWakes: function () { if (!http.get('http://127.0.0.1:4555/wake').ok) throw new Error('The lock screen is not showing'); },
  clientDone: function () { call(output.client, 'POST', '/jobs/' + output.job + '/done', {}); }
};
steps[STEP]();
