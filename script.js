// ---------- CONFIG: your keys ----------
const CLIENT_ID = '726611579593-r41crvjj87dbcethr440hqt4nitegemf.apps.googleusercontent.com';
const API_KEY   = 'AIzaSyDeuTBmNOR4-Z3y1CrF9yYgxICnIYBiMhQ';

// Discovery doc for Calendar API
const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest';

// Scope for creating events (write access)
const SCOPES = 'https://www.googleapis.com/auth/calendar.events';
// ----------------------------------------------------

let tokenClient;
let gapiInited = false;
let gisInited = false;

// Google API script loaded
function gapiLoaded() {
  gapi.load('client', initializeGapiClient);
}

async function initializeGapiClient() {
  try {
    await gapi.client.init({
      apiKey: API_KEY,
      discoveryDocs: [DISCOVERY_DOC],
    });
    gapiInited = true;
    maybeEnableButtons();
  } catch (err) {
    console.error('gapi init error', err);
    alert('Failed to initialize Google API client. See console.');
  }
}

// Google Identity Services script loaded
function gisLoaded() {
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPES,
    callback: (tokenResponse) => {
      if (tokenResponse.error) {
        console.error('Token error', tokenResponse);
        alert('Authorization failed: ' + tokenResponse.error);
        return;
      }
      gapi.client.setToken({ access_token: tokenResponse.access_token });
      document.getElementById('status').innerText = 'Signed in';
      document.getElementById('authorize_button').style.display = 'none';
      document.getElementById('signout_button').style.display = 'inline-block';
    }
  });
  gisInited = true;
  maybeEnableButtons();
}

function maybeEnableButtons() {
  if (gapiInited && gisInited) {
    document.getElementById('authorize_button').style.display = 'inline-block';
  }
}

// Authorize button click
function handleAuthClick() {
  tokenClient.callback = (resp) => {
    if (resp.error) throw (resp);
    document.getElementById('signout_button').style.display = 'inline-block';
    document.getElementById('authorize_button').innerText = 'Refresh';
    document.getElementById('status').innerText = 'Signed in';
  };

  if (gapi.client.getToken() === null) {
    tokenClient.requestAccessToken({ prompt: 'consent' });
  } else {
    tokenClient.requestAccessToken({ prompt: '' });
  }
}

// Sign out button click
function handleSignoutClick() {
  const token = gapi.client.getToken();
  if (token !== null) {
    google.accounts.oauth2.revoke(token.access_token, done => {
      console.log('revoked', done);
    });
    gapi.client.setToken('');
    document.getElementById('status').innerText = 'Signed out';
    document.getElementById('authorize_button').innerText = 'Authorize';
    document.getElementById('signout_button').style.display = 'none';
  }
}

// DOM ready
window.addEventListener('load', () => {
  document.getElementById('taskForm').addEventListener('submit', createEvent);
  document.getElementById('authorize_button').style.display = 'none';
  document.getElementById('signout_button').style.display = 'none';
});

// Create event
async function createEvent(e) {
  e.preventDefault();
  const title = document.getElementById('title').value.trim();
  const date = document.getElementById('date').value;
  const startTime = document.getElementById('startTime').value;
  const endTime = document.getElementById('endTime').value;

  if (!title || !date || !startTime || !endTime) {
    alert('Please fill all fields.');
    return;
  }

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const start = new Date(`${date}T${startTime}`);
  const end = new Date(`${date}T${endTime}`);
  if (isNaN(start) || isNaN(end) || end <= start) {
    alert('Please pick a valid start and end time (end must be later).');
    return;
  }

  const event = {
    summary: title,
    start: { dateTime: start.toISOString(), timeZone: tz },
    end:   { dateTime: end.toISOString(),   timeZone: tz }
  };

  if (gapi.client.getToken() === null) {
    tokenClient.callback = async (resp) => {
      if (resp.error) {
        console.error(resp);
        alert('Auth failed');
        return;
      }
      gapi.client.setToken({ access_token: resp.access_token });
      await insertEvent(event);
    };
    tokenClient.requestAccessToken({ prompt: 'consent' });
  } else {
    await insertEvent(event);
  }
}

async function insertEvent(event) {
  try {
    const resp = await gapi.client.calendar.events.insert({
      calendarId: 'primary',
      resource: event
    });
    const link = resp.result?.htmlLink || '';
    document.getElementById('result').innerHTML = `Event created. <a target="_blank" href="${link}">Open in Google Calendar</a>`;
    document.getElementById('taskForm').reset();
  } catch (err) {
    console.error('insert error', err);
    const msg = err?.result?.error?.message || err.message || JSON.stringify(err);
    alert('Failed to create event: ' + msg);
  }
}
